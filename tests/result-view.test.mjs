import test from 'node:test';
import assert from 'node:assert/strict';
import { serializeResult, previewText, resultNotices, tableSections, tableCSV, MAX_RESULT_CHARS } from '../src/result-view.mjs';

test('result serialization preserves valid data and rejects unsupported or oversized results', () => {
  const value = { x: [1, null, false], text: 'a\n"b' };
  assert.deepEqual(JSON.parse(serializeResult(value)), value);
  for (const x of [null, [], undefined, 42]) assert.throws(() => serializeResult(x));
  assert.throws(() => serializeResult({ text: 'x'.repeat(MAX_RESULT_CHARS) }), /limit/);
});
test('display truncation is explicit and does not mutate the original', () => {
  const value = 'a'.repeat(1000);
  assert.match(previewText(value, 10), /^aaaaaaaaaa… \[truncated/);
  assert.equal(value.length, 1000);
  assert.equal(previewText(null), 'Unknown / not available');
  assert.equal(previewText(false), 'false');
});
test('warnings and uncertainty are visible and bounded', () => {
  const groups = resultNotices({ warnings: ['Missing bytes', null], caveats: 'Not causal', unresolved: Array(30).fill('Unresolved reference'), beforeWarnings: [], afterWarnings: ['Incomplete duration'] });
  assert.deepEqual(groups.map(x => x.key), ['warnings', 'caveats', 'unresolved', 'afterWarnings']);
  assert.equal(groups[2].count, 30);
  assert.equal(groups[2].items.length, 20);
});
test('columns include fields from later rows, and unrelated arrays are not tables', () => {
  const x = tableSections({ changes: [{ a: 1 }, { b: 2 }], warnings: ['a'], nested: [[1, 2]], empty: [] });
  assert.equal(x.length, 1);
  assert.deepEqual(x[0].columns, ['a', 'b']);
});
test('CSV quotes commas, quotes and multiline values; preserves numeric negatives', () => {
  assert.equal(tableCSV([{ a: 'a,b', b: 'x"y', c: 'x\ny', d: -2, e: null }], ['a', 'b', 'c', 'd', 'e']), '"a","b","c","d","e"\r\n"a,b","x""y","x\ny","-2",\r\n');
});
test('CSV protects formulas in headers and cells, including leading whitespace', () => {
  const rows = [{ '=header': '=1+1', b: '  +SUM(A1)', c: '@A1', d: '-text', e: '\tbad', f: '\uFEFF=1' }];
  const csv = tableCSV(rows, Object.keys(rows[0]));
  for (const x of ["'=header", "'=1+1", "'  +SUM(A1)", "'@A1", "'-text", "'\tbad", "'\uFEFF=1"]) assert.ok(csv.includes(x), x);
  assert.equal(rows[0]['=header'], '=1+1');
});
test('CSV does not read inherited properties and bounds exports', () => {
  assert.equal(tableCSV([{}], ['constructor', '__proto__']), '"constructor","__proto__"\r\n,\r\n');
  assert.throws(() => tableCSV(Array(50001).fill({ x: 1 }), ['x']), /limits/);
  assert.throws(() => tableCSV([{ x: 'a'.repeat(8_000_000) }], ['x']), /limit/);
});
