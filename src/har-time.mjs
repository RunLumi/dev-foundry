const ISO_TIMESTAMP = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|([+-])(\d{2}):(\d{2}))$/i;

/** Strictly parse a HAR 1.2 / RFC 3339 timestamp to UTC epoch ms, rejecting rolled-over dates. */
export function parseHarTimestamp(raw) {
  if (typeof raw !== 'string' || raw.length > 60) return null;
  const m = ISO_TIMESTAMP.exec(raw);
  if (!m) return null;
  const year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
  const hour = Number(m[4]), minute = Number(m[5]), second = Number(m[6]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) return null;
  const fracMs = m[7] ? Number(m[7].slice(0, 3).padEnd(3, '0')) : 0;
  let offsetMs = 0;
  if (m[9]) {
    const offH = Number(m[10]), offM = Number(m[11]);
    if (offH > 23 || offM > 59) return null;
    offsetMs = (m[9] === '+' ? 1 : -1) * (offH * 60 + offM) * 60000;
  }
  const d = new Date(0);
  d.setUTCFullYear(year, month - 1, day);
  d.setUTCHours(hour, minute, second, fracMs);
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return d.getTime() - offsetMs;
}
