// Five-field cron: parse, say in English, list the next runs. No DOM or dependencies.
const DAY = 86400000;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MACROS = { '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *' };
const FIELDS = [
  { name: 'minute', min: 0, max: 59 },
  { name: 'hour', min: 0, max: 23 },
  { name: 'day of month', min: 1, max: 31 },
  { name: 'month', min: 1, max: 12, names: MONTHS },
  { name: 'day of week', min: 0, max: 6, alias: 7, names: DAYS }
];
// A leap day can be eight years away (2096 to 2104), so look a little further than that.
const SEARCH_DAYS = 3000;

function integer(value, min, max) {
  const n = typeof value === 'number' ? value : typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isInteger(n) || n < min || n > max) throw Error('Expected a number from ' + min + ' to ' + max);
  return n;
}

function parseUtcStart(start) {
  if (start.length > 40) throw Error('Invalid date');
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?Z$/.exec(start);
  if (!match) {
    if (/Z$/.test(start)) throw Error('Invalid date');
    throw Error('Use "now" or a UTC timestamp ending Z, such as 2026-12-14T08:00:00Z');
  }
  const [y, mo, d, h, mi, s] = match.slice(1, 7).map(Number);
  const ms = Number((match[7] ?? '0').padEnd(3, '0'));
  const from = Date.UTC(y, mo - 1, d, h, mi, s, ms);
  const check = new Date(from);
  if (
    check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d ||
    check.getUTCHours() !== h || check.getUTCMinutes() !== mi || check.getUTCSeconds() !== s
  ) throw Error('Invalid date');
  return from;
}

function toNumbers(text, { names }) {
  if (!names) return text;
  return text.replace(/[a-z]+/gi, word => {
    const at = names.findIndex(n => n.slice(0, 3).toLowerCase() === word.toLowerCase());
    if (at < 0) throw Error('Unknown name "' + previewItem(word) + '". Use three letters, such as MON or JAN');
    return String(names === MONTHS ? at + 1 : at);
  });
}

function parseField(text, spec) {
  const { name, min, max, alias = max } = spec, values = new Set();
  if (/[#?]|(^|[\d,-])(L|W|LW)\b/i.test(text)) throw Error('L, W, # and ? are extensions of Quartz, AWS and others, not standard five-field cron (' + name + ' field)');
  let openStep = false, pastMax = false;
  for (const item of text.split(',')) {
    const [rangeText, stepText, ...extra] = item.split('/'), range = toNumbers(rangeText, spec);
    if (extra.length || (stepText !== undefined && !/^\d+$/.test(stepText))) throw Error('Invalid step in the ' + name + ' field');
    const step = stepText === undefined ? 1 : integer(stepText, 1, max - min + 1);
    let lo, hi;
    if (range === '*') [lo, hi] = [min, max];
    else if (/^\d+-\d+$/.test(range)) {
      [lo, hi] = range.split('-').map(Number);
      if (alias > max && hi === 0 && lo > 0) hi = alias; // FRI-SUN, as in cronie
    }
    else if (/^\d+$/.test(range)) {
      lo = hi = Number(range);
      if (stepText !== undefined) { openStep = true; if (lo === alias && alias > max) { lo = min; pastMax = true; } hi = max; }
    } else throw Error('Unsupported cron syntax in the ' + name + ' field: "' + previewItem(item) + '"');
    if (lo < min || hi > alias || lo > hi) throw Error('Cron field out of range: ' + name + ' takes ' + min + ' to ' + alias);
    if (hi > max || lo > max) pastMax = true;
    for (let i = lo; i <= hi; i += step) values.add(i > max ? min : i);
  }
  return { text, openStep, pastMax, any: text.split(',').some(x => x === '*' || x === '*/1'), star: text.startsWith('*'), all: values.size === max - min + 1, values: [...values].sort((a, b) => a - b) };
}
const previewItem = item => item.length > 30 ? item.slice(0, 30) + '…' : item;

export function parseCron(expression) {
  let text = String(expression ?? '').trim();
  if (text.startsWith('@')) {
    const key = text.toLowerCase();
    if (key === '@reboot') throw Error('@reboot runs once when cron starts, so it has no run times');
    if (!Object.hasOwn(MACROS, key)) throw Error('Unknown shortcut. Use @hourly, @daily, @weekly, @monthly or @yearly');
    text = MACROS[key];
  }
  const parts = text.split(/\s+/);
  if (parts.length === 6 || parts.length === 7) throw Error('Expected 5 fields, found ' + parts.length + '. Quartz and Spring put seconds first and AWS puts a year last; remove that field. Leave out the command as well');
  if (parts.length !== 5) throw Error('Expected 5 fields: minute, hour, day of month, month, day of week');
  const [minute, hour, dom, month, dow] = parts.map((p, i) => parseField(p, FIELDS[i]));
  return { expression: parts.join(' '), minute, hour, dom, month, dow };
}

const pad = n => String(n).padStart(2, '0');
const list = items => items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items.at(-1);
const isRun = v => v.every((x, i) => !i || x === v[i - 1] + 1);
// Gap between values when it is the same all the way round, midnight or the full hour included.
function evenGap(values, size) {
  const gap = size / values.length;
  return values.length > 1 && Number.isInteger(gap) && values.every((x, i) => !i || x - values[i - 1] === gap) ? gap : 0;
}
// 1,2,3,7 reads as "1 to 3 and 7".
function ranges(values, name) {
  const out = [];
  for (let i = 0; i < values.length;) {
    let end = i;
    while (values[end + 1] === values[end] + 1) end++;
    if (end - i >= 2) out.push(name(values[i]) + ' to ' + name(values[end]));
    else for (let j = i; j <= end; j++) out.push(name(values[j]));
    i = end + 1;
  }
  return list(out);
}

function timeText(m, h) {
  const at = (hh, mm) => pad(hh) + ':' + pad(mm), gap = evenGap(m, 60), hourGap = evenGap(h, 24);
  const window = ' from ' + at(h[0], m[0]) + ' to ' + at(h.at(-1), m.at(-1));
  if (m.length === 1) {
    const clock = h.map(x => at(x, m[0]));
    if (h.length === 24) return { text: 'Every hour, ' + (m[0] ? 'at minute ' + m[0] : 'on the hour') };
    if (hourGap) return { text: 'Every ' + hourGap + ' hours: ' + (h.length <= 6 ? 'at ' + list(clock) : window.trim()) };
    if (h.length > 2 && isRun(h)) return { text: 'Every hour' + window };
    return { text: 'At ' + list(clock), once: true };
  }
  const clock = () => ({ text: 'At ' + list(h.flatMap(x => m.map(y => at(x, y)))), once: true });
  if (h.length * m.length <= 2) return clock();
  const minutes = m.length === 60 ? 'Every minute' : gap ? 'Every ' + gap + ' minutes' : '';
  if (minutes) {
    const offset = m[0] ? ', starting at minute ' + m[0] : '';
    if (h.length === 24) return { text: minutes + offset };
    if (isRun(h)) return { text: minutes + window };
    return { text: minutes + offset + ', during the hours ' + ranges(h, pad) };
  }
  if (h.length * m.length <= 6) return clock();
  const which = 'at minutes ' + ranges(m, String);
  if (h.length === 24) return { text: 'Every hour, ' + which };
  return { text: which[0].toUpperCase() + which.slice(1) + ' of the hours ' + ranges(h, pad) };
}

function dowText(values) {
  const week = values.map(x => x || 7).sort((a, b) => a - b), name = x => DAYS[x % 7];
  return values.length > 2 && isRun(week) ? name(week[0]) + ' to ' + name(week.at(-1)) : 'on ' + ranges(week, name);
}

export function describeCron({ minute, hour, dom, month, dow }) {
  const time = timeText(minute.values, hour.values);
  const domPart = 'on day' + (dom.values.length > 1 ? 's ' : ' ') + ranges(dom.values, String) + ' of the month';
  let day = '';
  if (dom.any || dow.any) day = !dow.all ? dowText(dow.values) : !dom.all ? domPart : '';
  else if (!dom.all && !dow.all) day = domPart + ', and also ' + dowText(dow.values);
  const inMonth = month.all ? '' : 'in ' + ranges(month.values, x => MONTHS[x - 1]);
  if (!day && time.once) return time.text + ' every day' + (inMonth && ' ' + inMonth);
  return [time.text, day, inMonth].filter(Boolean).join(', ');
}

// robfig/cron (Kubernetes) looks for a plain * anywhere in either day field, cronie for a leading *.
const needsBoth = ({ dom, dow }) => dom.any || dow.any;
const needsBothOnLinux = ({ dom, dow }) => dom.star || dow.star;

function nextRuns(cron, after, count, both = needsBoth(cron)) {
  const has = Object.fromEntries(['minute', 'hour', 'dom', 'month', 'dow'].map(k => [k, new Set(cron[k].values)]));
  const runs = [];
  const firstDay = Math.floor(after / DAY) * DAY;
  for (let i = 0; i < SEARCH_DAYS && runs.length < count; i++) {
    const day = new Date(firstDay + i * DAY);
    const inDom = has.dom.has(day.getUTCDate()), inDow = has.dow.has(day.getUTCDay());
    if (!has.month.has(day.getUTCMonth() + 1) || !(both ? inDom && inDow : inDom || inDow)) continue;
    for (const h of cron.hour.values) for (const m of cron.minute.values) {
      const t = day.getTime() + (h * 60 + m) * 60000;
      if (t > after && runs.length < count) runs.push(t);
    }
  }
  return runs;
}

const stepOf = field => /^\*\/(\d+)$/.exec(field.text)?.[1];

// Does a match on one value ever lead straight into a match on the next, round the end included?
const touches = (values, size) => values.some(x => values.includes((x + 1) % size));

function cronWarnings(cron, after) {
  const { minute, hour, dom, dow } = cron, out = [];
  const daysTouch = (dom.all || touches(dom.values, 32)) && (dow.all || touches(dow.values, 7));
  const hoursTouch = hour.values.some(h => hour.values.includes(h + 1)) || (daysTouch && touches(hour.values, 24));
  if (minute.all && !hour.all) out.push('The minute field matches every minute, so this runs 60 times in each matching hour. To run once an hour, put one number there, such as 0.');
  for (const [field, size, unit, whole, touching] of [[minute, 60, 'minutes', 'hour', hoursTouch], [hour, 24, 'hours', 'day', daysTouch]]) {
    const step = Number(stepOf(field)), last = field.values.at(-1);
    if (step > 1 && size % step && touching) out.push(field.text + ' is not an even ' + step + ' ' + unit + ': the count starts again each ' + whole + ', so the gap after ' + last + ' is only ' + (size - last) + '.');
  }
  if (Number(stepOf(dom)) > 1 && dom.values.length > 1) out.push(dom.text + ' in the day of month field starts again on day 1 of each month, so the last gap of a month can be shorter.');
  const both = needsBoth(cron);
  if (both !== needsBothOnLinux(cron) && !(dom.all && dow.all)) {
    const [linux] = nextRuns(cron, after, 1, !both);
    out.push('Schedulers disagree here. The times below follow Kubernetes, where ' + (both ? 'a run must match both day fields' : 'a match on either day field is enough') + '. Linux cron (cronie) needs ' + (both ? 'only one of them' : 'both to match') + (linux === undefined ? '.' : ': its next run is ' + new Date(linux).toISOString() + '.'));
  } else if (!both && !dom.all && !dow.all) out.push('Both day fields are set, so this runs when either one matches, not only when both do.');
  if (dow.pastMax) out.push('Kubernetes takes 0 to 6 for the day of week, with Sunday as 0, and refuses 7 or a range that ends on Sunday. A list such as 5,6,0 works everywhere.');
  if ([minute, hour, dom, cron.month, dow].some(f => f.openStep)) out.push('A step after a single number, such as 5/15, is refused by Linux cron (cronie). Write the range instead, such as 5-59/15.');
  return out;
}

export function explainCron(input) {
  const cron = parseCron(input.expression), start = String(input.start ?? '').trim();
  const now = !start || start.toLowerCase() === 'now';
  const from = now ? Date.now() : parseUtcStart(start);
  if (!Number.isFinite(from) || !Number.isFinite(new Date(from + (SEARCH_DAYS + 1) * DAY).getTime())) throw Error('Invalid date');
  const count = integer(input.count, 1, 30), after = Math.floor(from / 60000) * 60000;
  const occurrences = nextRuns(cron, after, count).map(t => ({ utc: new Date(t).toISOString(), day: DAYS[new Date(t).getUTCDay()].slice(0, 3) }));
  const warnings = cronWarnings(cron, after);
  if (!occurrences.length) warnings.unshift('No run found in the next ' + SEARCH_DAYS + ' days. Check that the day exists in that month.');
  return { meaning: describeCron(cron) + '.', expression: cron.expression, warnings, occurrences, searchLimit: SEARCH_DAYS + ' days', complete: occurrences.length === count };
}

// Shown on the tool page. The names are checked against what the parser reads (tests/cron.test.mjs).
export const commonSchedules = [
  ['Every minute', '* * * * *'],
  ['Every 5 minutes', '*/5 * * * *'],
  ['Every 5 minutes, starting at minute 2', '2-59/5 * * * *'],
  ['Every 10 minutes', '*/10 * * * *'],
  ['Every 15 minutes', '*/15 * * * *'],
  ['Every 30 minutes', '*/30 * * * *'],
  ['Every hour, on the hour', '0 * * * *'],
  ['Every 2 hours', '0 */2 * * *'],
  ['Every 4 hours', '0 */4 * * *'],
  ['Every 6 hours', '0 */6 * * *'],
  ['Every 12 hours', '0 */12 * * *'],
  ['Every day at midnight', '0 0 * * *'],
  ['Every day at 09:00 and 17:00', '0 9,17 * * *'],
  ['Every weekday at 09:00', '0 9 * * 1-5'],
  ['Every 15 minutes in working hours, Monday to Friday', '*/15 9-16 * * 1-5'],
  ['Every Monday at 09:00', '0 9 * * 1'],
  ['On the first day of each month', '0 0 1 * *'],
  ['Every three months', '0 0 1 */3 *'],
  ['Once a year, on 1 January', '0 0 1 1 *']
];
