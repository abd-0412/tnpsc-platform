const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
require('dotenv').config({ path: path.join(__dirname, '..', '.env.local') });

async function seedGsFolder() {
  const gsDir = path.join(__dirname, '..', 'Question Bank', 'Social_Science');
  if (!fs.existsSync(gsDir)) {
    console.error('Missing folder:', gsDir);
    process.exit(1);
  }

  const files = fs.readdirSync(gsDir).filter((f) => f.endsWith('.jsonl')).sort();
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  });

  try {
    await client.connect();
    let totalUpserted = 0;

    for (const file of files) {
      const fullPath = path.join(gsDir, file);
      const lines = fs.readFileSync(fullPath, 'utf-8').split(/\r?\n/).filter((l) => l.trim().startsWith('{'));
      let fileCount = 0;

      for (const line of lines) {
        const q = JSON.parse(line);
        const workflow = {
          status: 'published',
          verified_by: null,
          verified_at: new Date().toISOString(),
          verification_comments: [],
        };
        const settings = q.question_settings || { marks: 1.5, negative_marks: 0.0 };

        await client.query(
          `INSERT INTO public.questions (
            id, schema_version, kind, level, difficulty,
            exam_mappings, syllabus, texts, question_data, answer,
            question_settings, source, previous_year, media, tags,
            language_status, workflow, is_archived
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6::jsonb, $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb,
            $11::jsonb, $12::jsonb, $13::jsonb, $14::jsonb, $15::text[],
            'bilingual', $16::jsonb, false
          )
          ON CONFLICT (id) DO UPDATE SET
            kind = EXCLUDED.kind,
            level = EXCLUDED.level,
            difficulty = EXCLUDED.difficulty,
            exam_mappings = EXCLUDED.exam_mappings,
            syllabus = EXCLUDED.syllabus,
            texts = EXCLUDED.texts,
            question_data = EXCLUDED.question_data,
            answer = EXCLUDED.answer,
            question_settings = EXCLUDED.question_settings,
            source = EXCLUDED.source,
            previous_year = EXCLUDED.previous_year,
            tags = EXCLUDED.tags,
            language_status = 'bilingual',
            workflow = EXCLUDED.workflow,
            is_archived = false,
            updated_at = now()`,
          [
            q.id,
            q.schema_version || '1.0.0',
            q.kind,
            q.level || 'prelims',
            q.difficulty || 'medium',
            JSON.stringify(q.exam_mappings || ['group_4', 'group_2', 'group_2a', 'group_1']),
            JSON.stringify(q.syllabus || {}),
            JSON.stringify(q.texts || {}),
            JSON.stringify(q.question_data || {}),
            JSON.stringify(q.answer || {}),
            JSON.stringify(settings),
            JSON.stringify(q.source || {}),
            JSON.stringify(q.previous_year || {}),
            JSON.stringify(q.media || []),
            q.tags || [],
            JSON.stringify(workflow),
          ]
        );
        fileCount++;
        totalUpserted++;
      }

      console.log(`Seeded ${fileCount} questions from ${file}`);
    }

    console.log(`\nDONE! Total GS questions upserted & published: ${totalUpserted}`);
  } finally {
    await client.end();
  }
}

seedGsFolder().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
