// Shared browser result limits and lossless export helpers. No DOM or dependencies.
export const MAX_RESULT_CHARS = 8_000_000;
const MAX_CSV_CHARS = 8_000_000;
const MAX_CELL_CHARS = 600;
const own = (obj, key) => Object.hasOwn(obj, key);
const isRecord = x => x !== null && typeof x === 'object' && !Array.isArray(x);

export function serializeResult(result) {
  if (!isRecord(result)) throw Error('Tool returned an invalid result');
  const json = JSON.stringify(result);
  if (typeof json !== 'string' || json.length > MAX_RESULT_CHARS) throw Error('Result exceeds the 8 million character limit; reduce input size');
  return json;
}

export function previewText(value, limit = MAX_CELL_CHARS) {
  if (value === undefined) return '';
  if (value === null) return 'Unknown / not available';
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return text.length > limit ? text.slice(0, limit) + '… [truncated; export for full value]' : text;
}

export function resultNotices(result) {
  const groups = [];
  for (const key of ['warnings', 'caveats', 'unresolved', 'beforeWarnings', 'afterWarnings']) {
    if (!own(result, key)) continue;
    const value = result[key];
    const items = (Array.isArray(value) ? value : [value]).filter(x => typeof x === 'string' && x.trim());
    if (items.length) groups.push({ key, count: items.length, items: items.slice(0, 20).map(x => previewText(x, 1000)) });
  }
  return groups;
}

export function tableSections(result) {
  const tables = [];
  for (const [key, rows] of Object.entries(result)) {
    if (!Array.isArray(rows) || !rows.length || !rows.every(isRecord)) continue;
    const columns = [...new Set(rows.flatMap(row => Object.keys(row)))];
    if (columns.length) tables.push({ key, rows, columns });
  }
  return tables;
}

export function csvCell(value) {
  // CSV is for spreadsheets, not an exact interchange format. Neutralize formulas.
  if (value === undefined || value === null) return '';
  let text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (typeof value !== 'number' && typeof value !== 'bigint' && /^[\s\u0000-\u001f\u007f\uFEFF]*[=+\-@]/u.test(text)) text = "'" + text;
  else if (/^[\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function tableCSV(rows, columns) {
  if (!Array.isArray(rows) || rows.length > 50000 || !rows.every(isRecord) || !Array.isArray(columns) || !columns.length || columns.length > 250 || columns.some(k => typeof k !== 'string')) throw Error('Table exceeds CSV export limits; use JSON export');
  const lines = [columns.map(csvCell).join(',')];
  let length = lines[0].length;
  if (length > MAX_CSV_CHARS) throw Error('CSV exceeds export limit; use JSON export');
  for (const row of rows) {
    const line = columns.map(k => csvCell(own(row, k) ? row[k] : undefined)).join(',');
    length += line.length + 2;
    if (length > MAX_CSV_CHARS) throw Error('CSV exceeds export limit; use JSON export');
    lines.push(line);
  }
  return lines.join('\r\n') + '\r\n';
}
