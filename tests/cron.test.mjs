import test from 'node:test';
import assert from 'node:assert/strict';
import {explainCron, commonSchedules} from '../src/cron.mjs';
import {cronGuide} from '../scripts/cron-guide.mjs';

const run = (expression, start = '2026-12-14T00:00:00Z', count = 3) => explainCron({expression, start, count});
const says = expression => run(expression).meaning;
const times = (...args) => run(...args).occurrences.map(x => x.utc.slice(0, 16));

test('cron meanings match hand-written readings', () => {
  for (const [expression, meaning] of [
    ['* * * * *', 'Every minute.'],
    ['*/5 * * * *', 'Every 5 minutes.'],
    ['2-59/5 * * * *', 'Every 5 minutes, starting at minute 2.'],
    ['0 * * * *', 'Every hour, on the hour.'],
    ['7 * * * *', 'Every hour, at minute 7.'],
    ['*/7 * * * *', 'Every hour, at minutes 0, 7, 14, 21, 28, 35, 42, 49 and 56.'],
    ['0 */2 * * *', 'Every 2 hours: from 00:00 to 22:00.'],
    ['0 */6 * * *', 'Every 6 hours: at 00:00, 06:00, 12:00 and 18:00.'],
    ['30 9-17 * * *', 'Every hour from 09:30 to 17:30.'],
    ['0 9 * * *', 'At 09:00 every day.'],
    ['0 9,17 * * 1-5', 'At 09:00 and 17:00, Monday to Friday.'],
    ['*/15 9-17 * * 1-5', 'Every 15 minutes from 09:00 to 17:45, Monday to Friday.'],
    ['*/15 9,13 * * *', 'Every 15 minutes, during the hours 09 and 13.'],
    ['* 5 * * *', 'Every minute from 05:00 to 05:59.'],
    ['0,30 9 * * *', 'At 09:00 and 09:30 every day.'],
    ['5,40 1,2,3,9 * * *', 'At minutes 5 and 40 of the hours 01 to 03 and 09.'],
    ['0 0 1,15 * *', 'At 00:00, on days 1 and 15 of the month.'],
    ['0 0 1 */3 *', 'At 00:00, on day 1 of the month, in January, April, July and October.'],
    ['0 0 13 * 5', 'At 00:00, on day 13 of the month, and also on Friday.'],
    ['0 0 * * 6,0', 'At 00:00, on Saturday and Sunday.'],
    ['0 0 * * 5-7', 'At 00:00, Friday to Sunday.'],
    ['0 0 * 6 *', 'At 00:00 every day in June.'],
    ['0 9 */1 * 1', 'At 09:00, on Monday.'],
    ['0 9 1-31 * 1', 'At 09:00 every day.']
  ]) assert.equal(says(expression), meaning, expression);
});

test('names and shortcuts read like numbers', () => {
  assert.equal(run('0 9 * jan,JUL mon-fri').meaning, run('0 9 * 1,7 1-5').meaning);
  assert.equal(run('@weekly').expression, '0 0 * * 0');
  assert.equal(says('@hourly'), 'Every hour, on the hour.');
});

test('next runs: strictly after the start, across years, leap days and either day field', () => {
  assert.deepEqual(times('0 9 * * *', '2026-12-31T09:00:00Z', 2), ['2027-01-01T09:00', '2027-01-02T09:00']);
  assert.deepEqual(times('0 0 29 2 *', '2026-12-14T00:00:00Z', 2), ['2028-02-29T00:00', '2032-02-29T00:00']);
  assert.deepEqual(times('0 0 29 2 *', '2096-03-01T00:00:00Z', 1), ['2104-02-29T00:00']);
  assert.deepEqual(times('0 0 13 * 5', '2026-12-10T00:00:00Z', 3), ['2026-12-11T00:00', '2026-12-13T00:00', '2026-12-18T00:00']);
  assert.deepEqual(times('0 9 */1 * 1', '2026-12-14T00:00:00Z', 2), ['2026-12-14T09:00', '2026-12-21T09:00']);
  assert.equal(run('0 9 * * *').occurrences[0].day, 'Mon');
});

test('"now" starts at the present minute', () => {
  const [first] = explainCron({expression: '* * * * *', start: 'now', count: 1}).occurrences;
  const wait = Date.parse(first.utc) - Date.now();
  assert.ok(wait > -1000 && wait <= 60000, String(wait));
});

test('warnings name the usual mistakes and stay away from plain schedules', () => {
  for (const [, expression] of commonSchedules) assert.deepEqual(run(expression).warnings, [], expression);
  const warns = (expression, pattern) => assert.match(run(expression).warnings.join('\n'), pattern, expression);
  warns('* 5 * * *', /60 times in each matching hour/);
  warns('*/7 * * * *', /gap after 56 is only 4/);
  warns('*/45 * * * *', /gap after 45 is only 15/);
  warns('0 */5 * * *', /gap after 20 is only 4/);
  warns('0 0 */2 * *', /starts again on day 1/);
  warns('0 0 13 * 5', /when either one matches/);
  warns('5/15 * * * *', /refused by Linux cron/);
  warns('0 0 31 2 *', /No run found/);
  // cronie: both must match (odd day that is a Monday); robfig/cron in Kubernetes: either.
  warns('0 9 */2 * 1', /Linux cron \(cronie\) needs both.*2026-12-21T09:00/);
});

test('warnings are left out where they would be false', () => {
  const quiet = expression => assert.deepEqual(run(expression).warnings, [], expression);
  for (const x of ['*/7 9 * * *', '*/7 */2 * * *', '0 */5 * * 1', '0 */5 1,15 * *', '0 0 */31 * *', '0 0 1-31 * *', '0 0 * * 0']) quiet(x);
  assert.match(run('*/7 0,23 * * *').warnings.join(), /only 4/);
  assert.match(run('0 */5 * * 6,0').warnings.join(), /only 4/);
});

test('Sunday as 7 and ranges that end on Sunday work, with a word about Kubernetes', () => {
  for (const x of ['0 0 * * 7', '0 0 * * 5-7', '0 0 * * FRI-SUN', '0 0 * * MON-SUN']) assert.match(run(x).warnings.join(), /Kubernetes takes 0 to 6/, x);
  assert.equal(says('0 0 * * FRI-SUN'), 'At 00:00, Friday to Sunday.');
  assert.equal(says('0 0 * * MON-SUN'), 'At 00:00 every day.');
  assert.deepEqual(run('0 0 * * */7').warnings, []);
});

test('a star inside a list is read as in Kubernetes, and the Linux reading is named', () => {
  const result = run('0 0 5,* * 1');
  assert.equal(result.meaning, 'At 00:00, on Monday.');
  assert.match(result.warnings.join(), /both day fields.*Linux cron \(cronie\) needs only one.*2026-12-15T00:00/);
});

test('errors say what to change', () => {
  const fails = (expression, pattern) => assert.throws(() => run(expression), pattern, expression);
  fails('0 0 9 * * *', /found 6\. Quartz and Spring/);
  fails('0 0 L * *', /not standard five-field cron/);
  fails('0 0 * * 5L', /not standard five-field cron/);
  fails('0 0 * * MON#1', /not standard five-field cron/);
  fails('0 0 ? * MON', /not standard five-field cron/);
  fails('0 0 * * FOO', /Unknown name "FOO"/);
  fails('60 * * * *', /minute takes 0 to 59/);
  fails('0 9-5 * * *', /hour takes 0 to 23/);
  fails('0 0 0 * *', /day of month takes 1 to 31/);
  fails('1, * * * *', /Unsupported cron syntax/);
  fails('@reboot', /once when cron starts/);
  fails('@toString', /Unknown shortcut/);
  fails('', /Expected 5 fields/);
  fails('* * * */feb *', /Invalid step/);
  assert.throws(() => run('0 0 * * ' + 'x'.repeat(1e6)), e => e.message.length < 200);
  assert.throws(() => run('0 0 * * *', '+275760-09-13T00:00:00Z'), /Invalid date/);
  for (const badDate of [
    '2026-02-30T00:00:00Z',
    '2025-02-29T00:00:00Z',
    '2026-04-31T00:00:00Z',
    '2026-13-01T00:00:00Z',
    '2026-12-14T24:00:00Z',
    '2026-12-14T00:60:00Z',
    '0050-01-01T00:00:00Z',
    'Dec 14, 2026Z',
    '2026-12-14T00:00:00.1234Z',
    'x'.repeat(50) + 'Z',
  ]) {
    assert.throws(() => run('0 0 * * *', badDate), /Invalid date/, badDate);
  }
  assert.throws(() => run('0 0 * * *', '2026-12-14T00:00:00'), /UTC timestamp ending Z/);
  assert.deepEqual(times('* * * * *', '2028-02-29T23:59:00Z', 1), ['2028-03-01T00:00']);
  assert.deepEqual(times('* * * * *', '2026-12-14T08:00:00.5Z', 1), ['2026-12-14T08:01']);
  for (const badCount of [true, ' 3 ', '3.0', '0x3', '1e1', '', null, [3], 0, 31]) {
    assert.throws(() => run('0 0 * * *', '2026-12-14T00:00:00Z', badCount), /Expected a number from 1 to 30/, String(badCount));
  }
  assert.equal(run('0 0 * * *', '2026-12-14T00:00:00Z', '2').occurrences.length, 2);
});

// An independent, deliberately slow reading: test every minute against every field.
test('random expressions agree with a minute-by-minute check', () => {
  let seed = 7;
  const pick = n => (seed = (seed * 48271) % 2147483647) % n;
  const field = (min, max) => {
    const a = min + pick(max - min + 1), b = a + pick(max - a + 1), step = 1 + pick(max - min);
    return ['*', '*', String(a), a + '-' + b, '*/' + step, a + '-' + b + '/' + step, a + ',' + b][pick(7)];
  };
  const matches = (text, value, min, max) => text.split(',').some(item => {
    const [range, step = '1'] = item.split('/'), [lo, hi = lo] = range === '*' ? [min, max] : range.split('-').map(Number);
    return value >= lo && value <= hi && (value - lo) % Number(step) === 0;
  });
  const start = Date.parse('2027-02-24T21:37:00Z');
  for (let i = 0; i < 300; i++) {
    const f = [field(0, 59), field(0, 23), field(1, 31), field(1, 12), field(0, 6)], expected = [], end = start + 9 * 86400000;
    for (let t = start + 60000; t < end && expected.length < 30; t += 60000) {
      const d = new Date(t), free = x => x === '*' || x === '*/1';
      const dom = matches(f[2], d.getUTCDate(), 1, 31), dow = matches(f[4], d.getUTCDay(), 0, 6);
      if (matches(f[0], d.getUTCMinutes(), 0, 59) && matches(f[1], d.getUTCHours(), 0, 23) && matches(f[3], d.getUTCMonth() + 1, 1, 12) && (free(f[2]) || free(f[4]) ? dom && dow : dom || dow)) expected.push(d.toISOString());
    }
    const actual = run(f.join(' '), '2027-02-24T21:37:00Z', 30).occurrences.map(x => x.utc).filter(x => Date.parse(x) < end);
    assert.deepEqual(actual, expected, f.join(' '));
  }
});

test('the page lists every common schedule, and each name fits its runs', () => {
  const html = cronGuide(String);
  for (const [name, expression] of commonSchedules) assert.ok(html.includes('data-cron="' + expression + '"') && html.includes('<td>' + name + '</td>'), name);
  const expected = {'Every weekday at 09:00': ['2026-12-14T09:00', '2026-12-15T09:00', '2026-12-16T09:00'], 'Every three months': ['2027-01-01T00:00', '2027-04-01T00:00', '2027-07-01T00:00'], 'Every 5 minutes, starting at minute 2': ['2026-12-14T00:02', '2026-12-14T00:07', '2026-12-14T00:12'], 'Every 12 hours': ['2026-12-14T12:00', '2026-12-15T00:00', '2026-12-15T12:00'], 'Once a year, on 1 January': ['2027-01-01T00:00', '2028-01-01T00:00', '2029-01-01T00:00']};
  for (const [name, runs] of Object.entries(expected)) assert.deepEqual(times(commonSchedules.find(x => x[0] === name)[1]), runs, name);
});
