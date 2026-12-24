// Reads a Swagger 2.0 document as an OpenAPI 3 one, so both can be compared by the same rules.
// Only what the comparison looks at is translated. Schemas keep their place under #/definitions.
const own = (x, k) => x !== null && typeof x === 'object' && Object.hasOwn(x, k);
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const list = x => Array.isArray(x) && x.length > 0 && x.every(m => typeof m === 'string');
const pick = (x, keys) => Object.fromEntries(keys.filter(k => own(x, k)).map(k => [k, x[k]]));
const without = (x, keys) => Object.fromEntries(Object.entries(x).filter(([k]) => !keys.includes(k)));

const MAX_MEDIA = 50;
/** Holds the response media types of an operation whose responses have no schema. */
export const NO_SCHEMA_MEDIA = 'media types without a schema';
/** Stands for the media types of a body or a form when the document does not state them. */
export const UNSTATED = new Set(['body', 'form']);
export const isSwagger = doc => record(doc) && !own(doc, 'openapi') && /^2(\.0)?$/.test(String(doc.swagger ?? ''));

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];
const FORM_MEDIA = ['application/x-www-form-urlencoded', 'multipart/form-data'];
const SCHEMA_KEYS = ['type', 'format', 'items', 'default', 'enum', 'maximum', 'exclusiveMaximum', 'minimum', 'exclusiveMinimum', 'maxLength', 'minLength', 'pattern', 'maxItems', 'minItems', 'uniqueItems', 'multipleOf', 'x-nullable'];
const STYLES = {multi: {style: 'form', explode: true}, ssv: {style: 'spaceDelimited', explode: false}, pipes: {style: 'pipeDelimited', explode: false}, tsv: {style: 'tabDelimited', explode: false}};
const FLOWS = {accessCode: 'authorizationCode', application: 'clientCredentials'};

/** The target of a local reference; throws when there is none. */
export function lookup(root, ref) {
  let target = root;
  for (const key of decodeURIComponent(ref.slice(2)).split('/').map(x => x.replace(/~1/g, '/').replace(/~0/g, '~'))) {
    if (!own(target, key)) throw Error('Unresolved reference: ' + ref);
    target = target[key];
  }
  return target;
}
// References that lead nowhere, outside the file or in a circle stay as they are; the comparison reports them.
function follow(root, value) {
  let target = value;
  for (let steps = 0; record(target) && typeof target.$ref === 'string'; steps++) {
    if (steps > 24 || !target.$ref.startsWith('#/')) return value;
    try { target = lookup(root, target.$ref); } catch { return value; }
  }
  return target;
}

const file = schema => record(schema) && schema.type === 'file' ? {...schema, type: 'string', format: 'binary'} : schema;
const schemaOf = x => file(pick(x, SCHEMA_KEYS));
function serialization(x) {
  if (x.type !== 'array') return {};
  return STYLES[x.collectionFormat] || {style: x.in === 'query' || x.in === 'formData' ? 'form' : 'simple', explode: false};
}
const parameter = p => record(p) && typeof p.in === 'string' && !p.$ref ? {...pick(p, ['in', 'name', 'required', 'description', 'allowEmptyValue']), ...serialization(p), schema: schemaOf(p)} : p;
const header = h => record(h) ? {...pick(h, ['description']), ...(h.type === 'array' && serialization({...h, in: 'header'})), schema: schemaOf(h)} : h;

function formBody(fields, consumes) {
  const stated = list(consumes) ? consumes : null, forms = stated?.filter(m => FORM_MEDIA.includes(m.split(';')[0].trim().toLowerCase()));
  const written = f => ({...serialization(f), ...(f.allowEmptyValue === true && {allowEmptyValue: true})});
  const special = fields.filter(f => f.type === 'array' || f.allowEmptyValue === true), needed = fields.filter(f => f.required === true).map(f => f.name);
  const media = {
    schema: {type: 'object', properties: Object.fromEntries(fields.map(f => [f.name, schemaOf(f)])), ...(needed.length && {required: needed})},
    ...(special.length && {encoding: Object.fromEntries(special.map(f => [f.name, written(f)]))}),
  };
  return {...(needed.length && {required: true}), content: content(forms?.length ? forms : stated, media, 'form')};
}
// All media types share one object: the resolver and the comparison then read it once.
function content(types, media, unstated) {
  if (list(types) && types.length > MAX_MEDIA) throw Error('More than ' + MAX_MEDIA + ' media types in one consumes or produces list');
  return Object.fromEntries((list(types) ? types : [unstated]).map(m => [m, media]));
}

function requestBody(parameters, consumes) {
  const unread = parameters.find(p => record(p) && typeof p.$ref === 'string');
  const body = parameters.findLast(p => record(p) && p.in === 'body');
  if (body) return {...(body.required === true && {required: true}), content: content(consumes, {schema: file(body.schema ?? {})}, 'body')};
  const fields = [...new Map(parameters.filter(p => record(p) && p.in === 'formData' && typeof p.name === 'string').map(p => [p.name, p])).values()];
  const form = fields.length ? formBody(fields, consumes) : null;
  // A parameter outside this file may be the body or a form field.
  return unread ? {...form, $ref: unread.$ref} : form;
}

function response(root, raw, produces) {
  const value = follow(root, raw);
  if (!record(value) || value.$ref) return value;
  return {
    ...pick(value, ['description']),
    ...(record(value.headers) && {headers: Object.fromEntries(Object.entries(value.headers).map(([k, h]) => [k, header(h)]))}),
    ...(own(value, 'schema') && {content: content(produces, {schema: file(value.schema)}, 'body')}),
  };
}

// Parts that the specification does not allow, and that are therefore read only in part.
function check(op, all, consumes, produces, where, issues) {
  const bodies = all.filter(p => record(p) && p.in === 'body').length, forms = all.some(p => record(p) && p.in === 'formData');
  if (bodies > 1 || bodies && forms) issues.add('More than one request body: ' + where);
  for (const [name, types] of [['consumes', consumes], ['produces', produces]]) if (types !== undefined && !(Array.isArray(types) && types.every(m => typeof m === 'string'))) issues.add('Invalid ' + name + ' list: ' + where);
  for (const p of all) if (record(p) && p.collectionFormat !== undefined && p.collectionFormat !== 'csv' && !Object.hasOwn(STYLES, p.collectionFormat)) issues.add('Unknown collectionFormat: ' + where);
}

function operation(root, item, op, where, issues) {
  if (!record(op)) return op;
  const consumes = op.consumes ?? root.consumes, produces = op.produces ?? root.produces;
  const lists = [item.parameters, op.parameters], all = lists.filter(Array.isArray).flat().map(p => follow(root, p));
  // A body in the operation replaces the one of its path.
  const inPath = Array.isArray(item.parameters) ? item.parameters.length : 0, ownBody = all.slice(inPath).some(p => record(p) && p.in === 'body');
  check(op, ownBody ? all.filter((p, i) => i >= inPath || !record(p) || p.in !== 'body') : all, consumes, produces, where, issues);
  const body = requestBody(all, consumes), invalid = lists.find(p => p !== undefined && !Array.isArray(p));
  const responses = record(op.responses) ? Object.fromEntries(Object.entries(op.responses).filter(([k]) => !k.startsWith('x-')).map(([k, r]) => [k, response(root, r, produces)])) : op.responses;
  const silent = record(responses) && !Object.values(responses).some(r => own(r, 'content'));
  return {
    ...without(op, ['consumes', 'produces', 'schemes', 'parameters', 'responses', 'requestBody', 'servers']),
    parameters: invalid === undefined ? all.filter(p => !(record(p) && (p.in === 'body' || p.in === 'formData' && typeof p.name === 'string'))).map(parameter) : invalid,
    ...(body && {requestBody: body}), responses,
    ...(silent && {[NO_SCHEMA_MEDIA]: list(produces) ? [...produces].sort() : []}),
    ...(op.schemes !== undefined && {servers: servers(root, op.schemes)}),
  };
}

function pathItem(root, item, path, issues) {
  if (!record(item)) return item;
  return Object.fromEntries(Object.entries(item).filter(([k]) => k !== 'parameters').map(([k, v]) => [k, METHODS.includes(k) ? operation(root, item, v, k + ' ' + path, issues) : v]));
}

function servers(root, schemes) {
  const host = typeof root.host === 'string' ? root.host : '', base = typeof root.basePath === 'string' ? root.basePath.replace(/\/+$/, '') : '';
  if (!host && !list(schemes)) return base ? [{url: base}] : undefined;
  // Without a host, the address is the one that serves the file.
  return (list(schemes) ? schemes : ['']).map(s => ({url: (s && s + ':') + '//' + (host || '{host}') + base}));
}

function securityScheme(s) {
  if (!record(s)) return s;
  if (s.type === 'basic') return {...s, type: 'http', scheme: 'basic'};
  if (s.type !== 'oauth2' || typeof s.flow !== 'string') return s;
  const flow = ['authorizationUrl', 'tokenUrl', 'scopes'];
  return {...without(s, ['flow', ...flow]), flows: {[FLOWS[s.flow] || s.flow]: pick(s, flow)}};
}

/** issues: a Set that collects what could not be read. */
export function fromSwagger(root, issues) {
  const address = servers(root, root.schemes), schemes = root.securityDefinitions;
  return {
    ...without(root, ['swagger', 'servers', 'components']),
    openapi: '2.0',
    paths: Object.fromEntries(Object.entries(root.paths).map(([path, item]) => [path, pathItem(root, item, path, issues)])),
    ...(address && {servers: address}),
    ...(record(schemes) && {components: {securitySchemes: Object.fromEntries(Object.entries(schemes).map(([k, s]) => [k, securityScheme(s)]))}}),
  };
}
