import { IMPORT_MAX_BYTES } from '@/lib/import-batches';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { QuestionSchema } from '@/lib/schemas/question';
import { parseCSV, convertCsvRowToQuestionRecord } from '@/lib/csv-importer';
import { logAuditEvent, logBulkAuditEvents, AuditLogEntry } from '@/lib/audit';

import { normalizeQuestionRecord, importId, integrityErrors } from '@/lib/question-import';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Verify Admin authentication
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, full_name, role, is_active')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'admin' || !profile.is_active) {
      return NextResponse.json({ error: 'Forbidden. Admin role required.' }, { status: 403 });
    }

    const body = await request.json();
    const {
      content,
      format, // 'csv' | 'jsonl' | 'json'
      mode = 'validate_preview', // 'validate_preview' | 'commit'
      commonMapping, // { exam_id, class_id, subject_id, term_id, unit_id, lesson_id, chapter_id }
      mappingStrategy = 'fill_missing_with_common', // 'use_json_metadata' | 'fill_missing_with_common' | 'override_with_common'
    } = body;

    if (!['validate_preview', 'commit'].includes(mode) || !['csv','json','jsonl'].includes(format)) {
      return NextResponse.json({error: 'Invalid import mode or format'}, {status: 400});
    }
    if (!content || typeof content !== 'string') {
      return NextResponse.json({ error: 'File content must be provided as text' }, { status: 400 });
    }

    if (new TextEncoder().encode(content).length > IMPORT_MAX_BYTES) return NextResponse.json({error:'Import batch is too large. Split JSON/JSONL in the import page or use smaller CSV files.'}, {status:413});
    const rawRecords: Array<{ raw: any; lineIndex: number }> = [];

    if (format === 'csv') {
      const { rows } = parseCSV(content);
      rows.forEach((row, idx) => {
        const converted = convertCsvRowToQuestionRecord(row, idx + 1);
        rawRecords.push({ raw: converted, lineIndex: idx + 1 });
      });
    } else if (format === 'jsonl') {
      const lines = content.split(/\r?\n/);
      lines.forEach((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('/*')) {
          return;
        }

        try {
          const parsed = JSON.parse(trimmed);
          rawRecords.push({ raw: parsed, lineIndex: idx + 1 });
        } catch (jsonErr: any) {
          rawRecords.push({
            raw: { __parseError: `JSON syntax error on line ${idx + 1}: ${jsonErr.message}` },
            lineIndex: idx + 1,
          });
        }
      });
    } else {
      // JSON format (array or single object)
      try {
        const parsed = JSON.parse(content);
        const list = Array.isArray(parsed) ? parsed : [parsed];
        list.forEach((item, idx) => {
          rawRecords.push({ raw: item, lineIndex: idx + 1 });
        });
      } catch (jsonErr: any) {
        return NextResponse.json({ error: `Invalid JSON file syntax: ${jsonErr.message}` }, { status: 400 });
      }
    }

    if (rawRecords.length > 1000) return NextResponse.json({error:'Maximum 1,000 records per request. Split this file into smaller batches.'}, {status:413});
    if (rawRecords.length === 0) {
      return NextResponse.json({ error: 'No valid records found in the uploaded file' }, { status: 400 });
    }

    const validSyllabusNodeIds = new Set<string>();
    for (let offset = 0; ; ) {
      const {data, error} = await supabase.from('syllabus_nodes').select('id')
        .eq('is_active', true).order('id').range(offset, offset + 499);
      if (error) throw error;
      if (!data.length) break;
      for (const node of data) validSyllabusNodeIds.add(node.id);
      offset += data.length;
    }
    const { data: dbExams, error: examError } = await supabase
      .from('exams').select('id').eq('is_active', true);
    if (examError) throw examError;
    const availableExamIds = dbExams.map(e => e.id);

    const counts = new Map<string, number>();
    for (const item of rawRecords) {
      try {
        if (!item.raw || typeof item.raw !== 'object' || Array.isArray(item.raw))
          throw new Error('Expected a question object');
        if (item.raw.__parseError) continue;
        const id = importId(item.raw);
        item.raw.id = id;
        counts.set(id, (counts.get(id) ?? 0) + 1);
      } catch (err) {
        item.raw = {__parseError: String(err)};
      }
    }
    const ids = [...counts.keys()];
    const existingDbIdSet = new Set<string>();
    for (let i = 0; i < ids.length; i += 200) {
      const results = await Promise.all(Array.from({length: Math.ceil(Math.min(200, ids.length-i)/50)}, (_,j) => supabase.from('questions').select('id').in('id', ids.slice(i+j*50, i+(j+1)*50))));
      for (const {data,error} of results) { if (error) throw error; for (const row of data || []) existingDbIdSet.add(row.id); }
    }

    const validQuestions: any[] = [];
    const invalidRecords: Array<{
      lineIndex: number;
      id?: string;
      errors: string[];
      raw: any;
    }> = [];


    let duplicateInFileCount = 0;
    let existingInDbCount = 0;
    let missingTamilCount = 0;
    let missingEnglishCount = 0;
    let missingAnswerCount = 0;
    let invalidSyllabusCount = 0;

    const now = new Date().toISOString();
    const adminName = profile.full_name || 'Admin';

    for (const item of rawRecords) {
      if (item.raw.__parseError) {
        invalidRecords.push({
          lineIndex: item.lineIndex,
          errors: [item.raw.__parseError],
          raw: item.raw,
        });
        continue;
      }

      // Normalize record with syllabus mapping strategy and dynamic exam list
      const recordId = item.raw.id;
      let normalized;
      try {
        normalized = normalizeQuestionRecord(item.raw, commonMapping, mappingStrategy, availableExamIds);
      } catch (err) {
        invalidRecords.push({...item, id: recordId, errors: [String(err)]});
        continue;
      }
      const errors: string[] = [];
      if ((counts.get(recordId) ?? 0) > 1) {
        errors.push('Repeated ID in this file. Assign unique IDs to each variant.');
        duplicateInFileCount++;
      }
      if (existingDbIdSet.has(recordId)) {
        existingInDbCount++;
        errors.push('ID already exists. Edit the original separately or assign a new variant ID.');
      }

      // 2. Bilingual content check
      if (!normalized.texts?.ta?.question) {
        errors.push('Missing Tamil question text (texts.ta.question is required)');
        missingTamilCount++;
      }
      if (!normalized.texts?.en?.question) {
        missingEnglishCount++; // warning/statistic, English is optional in bilingual schema
      }

      // 3. Answer check
      if (
        !normalized.answer?.correct_option_id &&
        !normalized.answer?.correct_key &&
        !Object.keys(normalized.answer?.match_pairs ?? {}).length &&
        !normalized.answer?.ordered_sequence?.length &&
        normalized.answer?.numeric_target === undefined
      ) {
        errors.push('Missing correct answer or key (answer.correct_option_id is required)');
        missingAnswerCount++;
      }

      // 4. Validate syllabus nodes against database
      if (normalized.syllabus?.unit_id && !validSyllabusNodeIds.has(normalized.syllabus.unit_id)) {
        errors.push(`Unit ID '${normalized.syllabus.unit_id}' does not exist in syllabus_nodes`);
        invalidSyllabusCount++;
      }
      if (normalized.syllabus?.lesson_id && !validSyllabusNodeIds.has(normalized.syllabus.lesson_id)) {
        errors.push(`Lesson ID '${normalized.syllabus.lesson_id}' does not exist in syllabus_nodes`);
        invalidSyllabusCount++;
      }
      if (normalized.syllabus?.chapter_id && !validSyllabusNodeIds.has(normalized.syllabus.chapter_id)) {
        errors.push(`Chapter ID '${normalized.syllabus.chapter_id}' does not exist in syllabus_nodes`);
        invalidSyllabusCount++;
      }

      // CRITICAL STATUS RULE:
      // Every successfully imported question MUST be created with:
      // workflow.status = "draft"
      // workflow.verification_status = "pending"
      // No imported question may become Published / Active automatically.
      normalized.workflow = {
        status: 'draft',
        verification_status: 'pending',
        verified_by: null,
        verified_at: null,
        rejection_reason: null,
        verification_comments: [],
        history: [
          {
            from_status: '',
            to_status: 'draft',
            action: 'import',
            by_id: user.id,
            by_name: adminName,
            reason: `Imported via ${format.toUpperCase()} batch`,
            timestamp: now,
          },
        ],
      };

      normalized.schema_version = '1.0.0';
      normalized.version = 1;
      normalized.is_archived = false;
      normalized.deleted_at = null;
      normalized.deleted_by = null;
      normalized.deletion_reason = null;

      // Zod Validation
      const result = QuestionSchema.safeParse({
        ...normalized,
        created_by: user.id,
        created_at: now,
        updated_at: now,
      });

      if (result.success) errors.push(...integrityErrors(result.data));
      if (!result.success) {
        const zodErrors = result.error.issues.map(
          (issue) => `${issue.path.join('.')}: ${issue.message}`
        );
        errors.push(...zodErrors);
      }

      if (errors.length > 0) {
        invalidRecords.push({
          lineIndex: item.lineIndex,
          id: recordId,
          errors,
          raw: item.raw,
        });
      } else if (result.success) {
        validQuestions.push(result.data);
      }
    }

    // If PREVIEW MODE: return validation breakdown without writing to database
    if (mode === 'validate_preview') {
      return NextResponse.json({
        success: true,
        mode: 'validate_preview',
        summary: {
          totalRecords: rawRecords.length,
          validCount: validQuestions.length,
          invalidCount: invalidRecords.length,
          duplicateInFileCount,
          existingInDbCount,
          missingTamilCount,
          missingEnglishCount,
          missingAnswerCount,
          invalidSyllabusCount,
        },
        previewSample: validQuestions.slice(0, 5),
        invalidRecords: invalidRecords.slice(0, 50),
      });
    }

    // COMMIT MODE: Write valid questions in batches into Supabase
    let importedCount = 0;
    const batchId = `BATCH-${Date.now().toString(36).toUpperCase()}`;

    if (validQuestions.length > 0) {
      // One INSERT is atomic, including when another admin commits after preview.
      const {error} = await supabase.from('questions').insert(validQuestions);
      if (error) {
        if (error.code === '23505') return NextResponse.json(
          {error: 'Question ID conflict. Nothing was inserted. Refresh the preview.'}, {status: 409});
        throw error;
      }

      importedCount = validQuestions.length;

      // Log Bulk Audit Events for every successfully imported question
      const auditEntries: AuditLogEntry[] = validQuestions.map((q) => ({
        userId: user.id,
        action: 'question_import',
        entityType: 'question',
        entityId: q.id,
        details: {
          batch_id: batchId,
          format,
          status: 'draft',
          subject_id: q.syllabus?.subject_id,
          unit_id: q.syllabus?.unit_id,
          lesson_id: q.syllabus?.lesson_id,
        },
      }));

      await logBulkAuditEvents(supabase, auditEntries);

      // Log master batch audit record
      await logAuditEvent(supabase, {
        userId: user.id,
        action: 'import_batch_complete',
        entityType: 'import_batch',
        entityId: batchId,
        details: {
          totalProcessed: rawRecords.length,
          importedCount,
          failedCount: invalidRecords.length,
          format,
          mappingStrategy,
          commonMapping,
        },
      });
    }

    return NextResponse.json({
      success: true,
      mode: 'commit',
      batchId,
      summary: {
        totalProcessed: rawRecords.length,
        importedCount,
        failedCount: invalidRecords.length,
        duplicateInFileCount,
        existingInDbCount,
        missingTamilCount,
        missingEnglishCount,
        missingAnswerCount,
        invalidSyllabusCount,
      },
      message: `Successfully imported ${importedCount} question(s) into Draft / Pending Review.${
        invalidRecords.length > 0 ? ` (${invalidRecords.length} records rejected due to validation errors)` : ''
      }`,
      invalidRecords,
    });
  } catch (err: any) {
    console.error('Import processing error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
