// Direction-aware schema comparison. A request breaks callers when the server accepts less than before;
// a response breaks callers when it may contain more, or guarantee less, than before.
const own = (x, k) => x !== null && typeof x === 'object' && Object.hasOwn(x, k);
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
function canonical(x) {
  if (Array.isArray(x)) return x.map(canonical);
  return record(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, canonical(x[k])])) : x;
}
export const key = x => JSON.stringify(canonical(x));
export const equal = (a, b) => key(a) === key(b);

// These can repeat, relax or cancel a rule next to them, so nothing beside or below them is called certain.
export const PARTIAL = Symbol('keywords beside a reference were left out');
const COMPOSITION = [PARTIAL, 'allOf', 'anyOf', 'oneOf', 'not', 'if', 'then', 'else', 'const', 'dependentRequired', 'dependentSchemas', 'prefixItems', 'patternProperties', 'unevaluatedProperties', 'unevaluatedItems', '$ref', '$dynamicRef'];
const ANNOTATIONS = ['description', 'summary', 'example', 'examples', 'title', 'externalDocs'];
const BOUNDS = {
  minimum: ['number', 1, 'exclusiveMinimum'], maximum: ['number', -1, 'exclusiveMaximum'],
  minLength: ['string', 1], maxLength: ['string', -1],
  minItems: ['array', 1], maxItems: ['array', -1],
  minProperties: ['object', 1], maxProperties: ['object', -1],
};
const required = schema => new Set(Array.isArray(schema.required) ? schema.required : []);
const list = values => values.slice(0, 5).map(x => { const s = JSON.stringify(x) ?? String(x); return s.length > 40 ? s.slice(0, 40) + '…' : s; }).join(', ') + (values.length > 5 ? ' and ' + (values.length - 5) + ' more' : '');

function typeSet(schema, version) {
  const types = Array.isArray(schema.type) ? schema.type : [schema.type];
  if (!types.length || types.some(t => typeof t !== 'string')) return null;
  const set = new Set(types);
  if (/^(2|3\.0)/.test(version) && schema.nullable === true) set.add('null');
  if (!Array.isArray(schema.enum)) return set;
  // An enum allows only the types of its own values.
  const listed = new Set(schema.enum.map(kind).map(t => t === 'integer' && !set.has(t) && set.has('number') ? 'integer' : has(set, t) ? t : null));
  listed.delete(null);
  return listed.size ? listed : null;
}
const kind = x => x === null ? 'null' : Array.isArray(x) ? 'array' : Number.isInteger(x) ? 'integer' : typeof x;
const has = (set, type) => set.has(type) || type === 'integer' && set.has('number');
const covers = (wide, narrow) => [...narrow].every(t => has(wide, t));

// Returns false when the two schemas share no type, so their details cannot be compared.
function compareTypes(a, b, where, say, side, text) {
  const wider = covers(b, a), narrower = covers(a, b);
  if (wider && narrower) return true;
  const label = 'Schema type changed: ' + where + ' (' + [...a].join(' or ') + ' → ' + [...b].join(' or ') + ')';
  // Parameters and form fields travel as text: a number still arrives in a string field, and one value can be a list of one.
  const asText = text && side === 'request' && (b.has('string') || b.has('array')) && [...a].every(t => has(b, t) || b.has('string') && t !== 'object' && t !== 'null' || b.has('array') && t === 'string');
  if (side === 'request' ? wider : narrower) say('compatible', label);
  else say(asText ? 'review' : 'breaking', label);
  return [...a].some(t => has(b, t)) || [...b].some(t => has(a, t));
}

function compareEnums(before, after, where, say, side, ignoreNull) {
  const values = s => Array.isArray(s.enum) ? s.enum.filter(x => !(ignoreNull && x === null)) : null;
  const a = values(before), b = values(after);
  if (!a && !b) { if (!equal(before.enum, after.enum)) say('review', 'Enum changed: ' + where); return; }
  // Another rule may already have ruled the value out.
  const from = side === 'request' ? before : after, settled = !own(from, 'pattern') && from.type !== 'boolean' && !Object.keys(BOUNDS).some(k => own(from, k));
  const breaks = settled ? 'breaking' : 'review', narrow = side === 'request' ? breaks : 'compatible', widen = side === 'request' ? 'compatible' : breaks;
  if (!a) return say(narrow, 'Values now limited to an enum: ' + where + ' (' + list(b) + ')');
  if (!b) return say(widen, 'Values no longer limited to an enum: ' + where);
  const old = new Set(a.map(key)), next = new Set(b.map(key));
  const removed = a.filter(x => !next.has(key(x))), added = b.filter(x => !old.has(key(x)));
  if (removed.length) say(narrow, 'Enum value removed: ' + where + ' (' + list(removed) + ')');
  if (added.length) say(widen, 'Enum value added: ' + where + ' (' + list(added) + ')');
}

function compareBounds(before, after, where, say, side, types) {
  for (const [name, [type, sign, exclusive]] of Object.entries(BOUNDS)) {
    if (equal(before[name], after[name])) continue;
    const label = 'Limit changed: ' + where + '/' + name + ' (' + (before[name] ?? 'none') + ' → ' + (after[name] ?? 'none') + ')';
    const none = sign < 0 ? Infinity : type === 'number' ? -Infinity : 0;
    const a = before[name] ?? none, b = after[name] ?? none;
    if (typeof a !== 'number' || typeof b !== 'number' || exclusive && (own(before, exclusive) || own(after, exclusive)) || !types || !has(types, type) && !(type === 'number' && types.has('integer'))) { say('review', label); continue; }
    if (a === b) continue;
    const tighter = (b - a) * sign > 0;
    const settled = !own(before, 'enum') && !own(before, 'pattern');
    if (side === 'request') say(!tighter ? 'compatible' : settled ? 'breaking' : 'review', label);
    else say(tighter ? 'compatible' : 'review', label);
  }
}

function compareProperties(before, after, where, say, side) {
  const old = required(before), next = required(after), a = record(before.properties) ? before.properties : {}, b = record(after.properties) ? after.properties : {};
  const hidden = p => record(p) && p[side === 'request' ? 'readOnly' : 'writeOnly'] === true;
  const shared = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b), ...old, ...next])) {
    const at = where + '/' + k, was = own(a, k), is = own(b, k);
    if (was && is) shared.push(k);
    if (was && !is) {
      const breaks = side === 'request' ? after.additionalProperties === false : old.has(k) && !next.has(k);
      say(breaks && !hidden(a[k]) ? 'breaking' : 'review', 'Property removed: ' + at);
      if (side === 'response' || !next.has(k)) continue;
    }
    if (next.has(k) && !old.has(k) && (side === 'request' || was || !is)) {
      const optional = hidden(b[k]) || record(b[k]) && own(b[k], 'default');
      say(side === 'response' ? 'compatible' : optional ? 'review' : 'breaking', 'Property newly required: ' + at);
    } else if (!was && is) {
      say(b[k] === false || record(before.additionalProperties) && !equal(before.additionalProperties, b[k]) || side === 'response' && before.additionalProperties === false ? 'review' : 'addition', 'Property added: ' + at);
    } else if (old.has(k) && !next.has(k)) {
      say(side === 'request' ? 'compatible' : hidden(a[k]) ? 'review' : 'breaking', 'Property no longer required: ' + at);
    }
  }
  return shared;
}

/** context: {side: 'request'|'response', versions: [before, after], text: values travel as text} */
export function compareSchemas(before, after, where, emit, context, depth = 0, certain = true) {
  if (equal(before, after)) return;
  if (depth > 10 || !record(before) || !record(after) || before.$ref || after.$ref) return emit('review', 'Schema changed: ' + where);
  const { side, versions, text } = context, ignored = side === 'request' ? 'readOnly' : 'writeOnly';
  const sure = certain && ![before, after].some(s => s[ignored] === true || COMPOSITION.some(k => own(s, k)));
  const say = (severity, reason) => emit(sure ? severity : 'review', reason);
  const a = typeSet(before, versions[0]), b = typeSet(after, versions[1]), known = Boolean(a && b);
  if (known) { if (!compareTypes(a, b, where, say, side, text)) return; }
  else if (!equal(before.type, after.type)) say('review', 'Schema type changed: ' + where);
  compareEnums(before, after, where, say, side, known);
  // Rules for a type matter only if the values that may cause trouble can have that type.
  const from = known ? side === 'request' ? a : b : null, applies = type => !from || has(from, type);
  compareBounds(before, after, where, say, side, from);
  const go = (x, y, at, type) => compareSchemas(x, y, at, emit, context, depth + 1, sure && applies(type));
  const sayObject = (severity, reason) => say(applies('object') ? severity : 'review', reason);
  for (const k of compareProperties(before, after, where, sayObject, side)) go(before.properties[k], after.properties[k], where + '/' + k, 'object');
  const nested = ['items', 'additionalProperties'].filter(k => record(before[k]) && record(after[k]));
  for (const k of nested) go(before[k], after[k], where + '/' + (k === 'items' ? 'items' : 'any property'), k === 'items' ? 'array' : 'object');
  const done = new Set(['properties', 'required', 'type', 'enum', ...Object.keys(BOUNDS), ...ANNOTATIONS, ...nested, ...(known ? ['nullable'] : [])]);
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) if (!done.has(k) && !equal(before[k], after[k])) emit('review', 'Schema constraint changed: ' + where + '/' + k);
}
