export type ImportFormat = 'csv' | 'json' | 'jsonl';
export const IMPORT_MAX_BYTES = 1_500_000;
export const IMPORT_BATCH_ROWS = 250;
const bytes = (value: string) => new TextEncoder().encode(value).length;

export type PlannedImportBatch = { content: string; format: ImportFormat; records: number | null; start: number; end: number };

/**
 * Small files keep their original parser behavior. Large JSON/JSONL files
 * are split only after checking explicit, stable IDs across the whole file.
 * No uploads or DB writes occur here; each batch is separately previewed.
 */
export function planImportBatches(content: string, format: ImportFormat,
  maxRows = IMPORT_BATCH_ROWS, maxBytes = IMPORT_MAX_BYTES): PlannedImportBatch[] {
  if (!content.trim()) throw new Error('The file is empty.');
  if (format === 'csv') {
    if (bytes(content) > maxBytes) throw new Error('Large CSV files must be exported as JSONL with stable IDs, or split in your spreadsheet before importing.');
    return [{content, format, records: null, start: 1, end: 1}];
  }
  let rows: unknown[];
  try {
    if (format === 'jsonl') {
      rows = content.split(/\r?\n/).filter(line => {
        const t = line.trim(); return t && !t.startsWith('//') && !t.startsWith('#') && !t.startsWith('/*');
      }).map(line => JSON.parse(line));
    } else {
      const parsed = JSON.parse(content);
      rows = Array.isArray(parsed) ? parsed : [parsed];
    }
  } catch {
    // Small imports still use the server's detailed line-level error report.
    if (bytes(content) <= maxBytes) return [{content, format, records: null, start: 1, end: 1}];
    throw new Error('Large file contains invalid JSON. Correct its syntax before splitting.');
  }
  if (rows.length <= maxRows && bytes(content) <= maxBytes)
    return [{content, format, records: rows.length, start: 1, end: rows.length}];
  if (!rows.length) throw new Error('No question records found.');
  const seen = new Set<string>(), lines: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const id = row && typeof row === 'object' && !Array.isArray(row) ? (row as {id?: unknown}).id : undefined;
    if (typeof id !== 'string' || !id.trim()) throw new Error(`Record ${i+1} needs an explicit question ID before a large file can be split.`);
    if (seen.has(id.trim())) throw new Error(`Duplicate question ID "${id.trim()}" found across the file. Correct duplicates before splitting.`);
    seen.add(id.trim());
    const line = JSON.stringify(row);
    if (bytes(line) > maxBytes) throw new Error(`Question "${id}" exceeds the import payload limit.`);
    lines.push(line);
  }
  const batches: PlannedImportBatch[] = [];
  let chunk: string[] = [], chunkBytes = 0, start = 1;
  function flush() {
    if (!chunk.length) return;
    batches.push({content:chunk.join('\n'), format:'jsonl', records:chunk.length,start,end:start+chunk.length-1});
    start += chunk.length; chunk = []; chunkBytes = 0;
  }
  for (const line of lines) {
    const size = bytes(line);
    if (chunk.length && (chunk.length >= maxRows || chunkBytes + 1 + size > maxBytes)) flush();
    chunkBytes += (chunk.length ? 1 : 0) + size;
    chunk.push(line);
  }
  flush();
  return batches;
}
