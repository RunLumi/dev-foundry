import test from 'node:test';
import assert from 'node:assert/strict';
import {compareOpenAPI} from '../src/openapi.mjs';
import {compareSpecFiles} from '../src/openapi-input.mjs';
import {exampleBefore, exampleAfter} from '../src/openapi-example.mjs';
import {openapiGuide, rules, exampleFindings} from '../scripts/openapi-guide.mjs';

const json = schema => ({'application/json': {schema}});
const api = (operation, path = '/a', version = '3.0.3') => ({openapi: version, paths: {[path]: {post: {responses: {200: {description: 'OK'}}, ...operation}}}});
const side = {
  request: (content, version) => api({requestBody: {content}}, '/a', version),
  response: (content, version) => api({responses: {200: {description: 'OK', content}}}, '/a', version),
};
const compare = (where, before, after, versions = []) => compareOpenAPI({before: side[where](json(before), versions[0]), after: side[where](json(after), versions[1])});
const severities = result => result.changes.map(c => c.severity);
const both = (before, after, request, response, versions) => {
  assert.deepEqual(severities(compare('request', before, after, versions)), request, 'request');
  assert.deepEqual(severities(compare('response', before, after, versions)), response, 'response');
};
const object = (properties, required = [], extra = {}) => ({type: 'object', properties, required, ...extra});
const text = {type: 'string'}, whole = {type: 'integer'};

// Expected results are the ones printed on the page; these fixtures are written by hand.
const fixtures = {
  'New required property': [object({a: text}), object({a: text, b: text}, ['b'])],
  'New optional property': [object({a: text}), object({a: text, b: text})],
  'Optional property becomes required': [object({a: text}), object({a: text}, ['a'])],
  'Required property becomes optional': [object({a: text}, ['a']), object({a: text})],
  'Required property removed': [object({a: text, b: text}, ['b']), object({a: text})],
  'Optional property removed': [object({a: text, b: text}), object({a: text})],
  'Type changed, such as string to integer': [text, whole],
  'Type widened from integer to number': [whole, {type: 'number'}],
  'Value may now be null': [text, {type: 'string', nullable: true}],
  'Enum value removed': [{type: 'string', enum: ['a', 'b']}, {type: 'string', enum: ['a']}],
  'Enum value added': [{type: 'string', enum: ['a']}, {type: 'string', enum: ['a', 'b']}],
  'Maximum length lowered': [{type: 'string', maxLength: 10}, {type: 'string', maxLength: 5}],
};
for (const [name, request, response] of rules) test('rule on the page: ' + name, () => {
  assert.ok(fixtures[name], 'fixture');
  both(...fixtures[name], [request], [response]);
});

test('changes inside arrays and maps are found', () => {
  both({type: 'array', items: object({a: text})}, {type: 'array', items: object({a: whole})}, ['breaking'], ['breaking']);
  both({type: 'object', additionalProperties: text}, {type: 'object', additionalProperties: whole}, ['breaking'], ['breaking']);
});
test('composition, readOnly and writeOnly are never called certain', () => {
  const all = {allOf: [object({b: text}, ['b'])]};
  both(object({b: text}, [], all), object({b: text}, ['b'], all), ['review'], ['review']);
  both(object({a: object({b: text})}, [], all), object({a: object({b: whole})}, [], all), ['review'], ['review']);
  assert.deepEqual(severities(compare('request', object({}), object({id: {type: 'string', readOnly: true}}, ['id']))), ['review']);
  assert.deepEqual(severities(compare('request', object({}), object({n: {type: 'string', default: 'x'}}, ['n']))), ['review']);
  assert.deepEqual(severities(compare('response', object({p: {type: 'string', writeOnly: true}}, ['p']), object({}))), ['review']);
});
test('the same nullable type in 3.0 and 3.1 is not a change', () => {
  both({type: 'string', nullable: true}, {type: ['string', 'null']}, [], [], ['3.0.3', '3.1.0']);
  both(text, {type: ['string']}, [], [], ['3.1.0', '3.1.0']);
  both({type: 'string', enum: ['a']}, {type: 'string', nullable: true, enum: ['a']}, [], []);
});
test('limits', () => {
  both(whole, {type: 'integer', minimum: 1}, ['breaking'], ['compatible']);
  both({type: 'integer', minimum: 1}, whole, ['compatible'], ['review']);
  both({type: 'integer', maximum: 5}, {type: 'integer', maximum: 9}, ['compatible'], ['review']);
  both(text, {type: 'string', minLength: 0}, [], []);
  both({type: 'integer', minimum: 5, exclusiveMinimum: true}, {type: 'integer', minimum: 6, exclusiveMinimum: true}, ['review'], ['review']);
  both(whole, {type: 'integer', maxLength: 5}, ['review'], ['review']);
  both(text, {type: 'string', enum: ['a']}, ['breaking'], ['compatible']);
});
test('closed objects', () => {
  const closed = {additionalProperties: false};
  both(object({a: text, b: text}, [], closed), object({a: text}, [], closed), ['breaking'], ['review']);
  both(object({a: text}, [], closed), object({a: text, b: text}, [], closed), ['addition'], ['review']);
});

const parameter = (schema, extra = {}) => api({parameters: [{in: 'query', name: 'q', schema, ...extra}]});
test('a number parameter that becomes text needs a review, the reverse breaks', () => {
  assert.deepEqual(severities(compareOpenAPI({before: parameter(whole), after: parameter(text)})), ['review']);
  assert.deepEqual(severities(compareOpenAPI({before: parameter(text), after: parameter(whole)})), ['breaking']);
  assert.deepEqual(severities(compareOpenAPI({before: parameter(text), after: parameter({type: 'array', items: text})})), ['review']);
  assert.deepEqual(severities(compareOpenAPI({before: parameter(text, {required: true}), after: parameter(text)})), ['compatible']);
});
test('a renamed path parameter is not a removed operation', () => {
  const at = name => api({parameters: [{in: 'path', name, required: true, schema: text}]}, '/users/{' + name + '}');
  const result = compareOpenAPI({before: at('id'), after: at('userId')});
  assert.deepEqual(result.changes, [{operation: 'post /users/{id}', severity: 'review', reason: 'Path parameter renamed: id → userId'}]);
});
test('two paths that differ only by parameter name need a review', () => {
  const two = {openapi: '3.0.3', paths: {...api({}, '/a/{x}').paths, ...api({}, '/a/{y}').paths}};
  assert.deepEqual(compareOpenAPI({before: two, after: api({}, '/a/{x}')}).changes, [{operation: 'post /a/{y}', severity: 'review', reason: 'Operation could not be matched in the new document'}]);
});
test('a removed media type breaks requests and successful responses', () => {
  const two = {...json(text), 'text/csv': {schema: text}};
  for (const where of ['request', 'response']) assert.deepEqual(severities(compareOpenAPI({before: side[where](two), after: side[where](json(text))})), ['breaking']);
  const error = content => api({responses: {200: {description: 'OK'}, 404: {description: 'x', content}}});
  assert.deepEqual(severities(compareOpenAPI({before: error(two), after: error(json(text))})), ['review']);
});
test('a property added to a typed map needs a review unless the type is the same', () => {
  const map = {type: 'object', additionalProperties: text};
  both(map, {...map, properties: {x: whole}}, ['review'], ['review']);
  both(map, {...map, properties: {x: text}}, ['addition'], ['addition']);
});
test('rules for a type that old requests never had do not break them', () => {
  assert.equal(compare('request', text, {type: ['string', 'array'], maxItems: 1}, ['3.1.0', '3.1.0']).breaking, 0);
  assert.equal(compare('request', text, {type: ['string', 'object'], required: ['z']}, ['3.1.0', '3.1.0']).breaking, 0);
  both({type: ['string', 'integer'], enum: ['a']}, {type: 'string', enum: ['a']}, [], [], ['3.1.0', '3.1.0']);
  both({type: 'number', enum: [1, 2]}, {type: 'integer', enum: [1, 2]}, [], []);
});
test('limits that an enum or a pattern may already imply need a review', () => {
  for (const extra of [{enum: ['a']}, {pattern: '^a{0,3}$'}]) assert.deepEqual(severities(compare('request', {type: 'string', ...extra}, {type: 'string', ...extra, maxLength: 5})), ['review']);
  assert.deepEqual(severities(compare('request', {type: 'integer', minimum: 1, maximum: 2}, {type: 'integer', minimum: 1, maximum: 2, enum: [1, 2]})), ['review']);
});
test('keywords beside a reference keep the result uncertain', () => {
  const at = schema => ({...side.request(json(schema), '3.1.0'), components: {schemas: {B: object({b: text})}}});
  assert.deepEqual(severities(compareOpenAPI({before: at({$ref: '#/components/schemas/B', required: ['b']}), after: at(object({b: text}, ['b']))})), ['review']);
});
test('a new fixed path that an old path with a parameter matches needs a review', () => {
  const before = api({}, '/u/{id}'), add = path => ({openapi: '3.0.3', paths: {...before.paths, ...api({}, path).paths}});
  assert.deepEqual(severities(compareOpenAPI({before, after: add('/u/me')})), ['review']);
  assert.deepEqual(severities(compareOpenAPI({before, after: add('/v/me')})), ['addition']);
  assert.deepEqual(severities(compareOpenAPI({before, after: add('/u/{id}/x')})), ['addition']);
});
test('ignored header parameters never break', () => {
  const header = name => api({parameters: [{in: 'header', name, required: true, schema: text}]});
  assert.deepEqual(severities(compareOpenAPI({before: api({}), after: header('Authorization')})), ['review']);
  assert.deepEqual(severities(compareOpenAPI({before: api({}), after: header('X-Key')})), ['breaking']);
});
test('an empty media type does not stop the comparison', () => {
  assert.equal(compareOpenAPI({before: side.response({'a/b': null}), after: side.response({'a/b': {}})}).breaking, 0);
});
test('response statuses', () => {
  const status = (...codes) => api({responses: Object.fromEntries(codes.map(c => [c, {description: 'x'}]))});
  const gone = (before, after) => severities(compareOpenAPI({before: status(...before), after: status(...after)}));
  assert.deepEqual(gone(['200', '204'], ['200']), ['breaking']);
  assert.deepEqual(gone(['200', '404'], ['200']), ['review']);
  assert.deepEqual(gone(['200', 'default'], ['default']), ['review']);
  assert.equal(severities(compareOpenAPI({before: status('2XX'), after: status('200')})).includes('breaking'), false);
});
test('a media type that a range or parameter still covers needs a review only', () => {
  const swap = (from, to) => compareOpenAPI({before: side.request({[from]: {schema: text}}), after: side.request({[to]: {schema: text}})});
  assert.equal(swap('application/json', 'application/*').breaking, 0);
  assert.equal(swap('application/json; charset=utf-8', 'application/json').breaking, 0);
  assert.equal(swap('application/json', 'text/*').breaking, 1);
  assert.deepEqual(severities(compareOpenAPI({before: side.request({'application/*': {schema: text}}), after: side.request({'application/*': {schema: text}, 'application/json': {schema: whole}})})), ['review']);
});
test('parts behind an external reference are never called breaking', () => {
  const ref = {$ref: 'https://example.com/x.yaml'}, full = {content: json(text)};
  const pairs = [
    [api({requestBody: full}), api({requestBody: ref})],
    [api({requestBody: {...full, required: true}}), api({requestBody: ref})],
    [api({responses: {200: full}}), api({responses: {200: ref}})],
    [api({}), {openapi: '3.0.3', paths: {'/a': ref}}],
  ];
  for (const [a, b] of pairs) for (const [before, after] of [[a, b], [b, a]]) {
    const result = compareOpenAPI({before, after});
    assert.equal(result.breaking, 0);
    assert.equal(result.verdict, 'manual review required');
    assert.ok(result.changes.length && result.changes.every(c => c.severity === 'review'));
  }
});
test('a required parameter is not called new when an old parameter could not be read', () => {
  const result = compareOpenAPI({before: api({parameters: [{$ref: 'https://example.com/q.yaml'}]}), after: parameter(text, {required: true})});
  assert.deepEqual(severities(result), ['review']);
});
test('breaking changes come first', () => {
  const result = compare('request', object({a: text, b: text, c: text}), object({c: whole, d: text}));
  assert.deepEqual(severities(result), ['breaking', 'review', 'review', 'addition']);
});
test('the page states what the example really gives', async () => {
  const result = await compareSpecFiles({before: exampleBefore, after: exampleAfter});
  assert.deepEqual(result.changes.map(c => [c.operation, c.severity, c.reason]), [
    ['get /orders', 'breaking', 'Enum value removed: parameter/query:status ("shipped")'],
    ['get /orders', 'breaking', 'Schema type changed: response/200/application/json/items/total (integer → string)'],
    ['post /orders', 'breaking', 'Property newly required: request/application/json/currency'],
    ['delete /orders/{id}', 'breaking', 'Operation removed'],
    ['get /orders', 'addition', 'Optional parameter added: query:limit'],
    ['get /orders', 'addition', 'Property added: response/200/application/json/items/trackingUrl'],
  ]);
  assert.equal(exampleFindings().length, 6);
  const html = openapiGuide(String);
  assert.match(html, /four breaking changes and two safe ones/);
  for (const [name] of rules) assert.ok(html.includes('<td>' + name + '</td>'), name);
});
test('a part that is nested too deeply to read is never called breaking', () => {
  const levels = 14, name = i => '#/components/schemas/L' + i;
  const schemas = Object.fromEntries(Array.from({length: levels}, (_, i) => ['L' + i, i === levels - 1 ? {type: 'string', enum: ['a', 'b']} : object({next: {$ref: name(i + 1)}}, ['next'])]));
  const at = path => ({openapi: '3.0.3', paths: {'/a': {post: {responses: {200: path}}}}, components: {schemas, responses: {R: {description: 'x', content: json({$ref: name(0)})}}}});
  const inline = at({description: 'x', content: json({$ref: name(0)})}), shared = at({$ref: '#/components/responses/R'}), wrapped = structuredClone(inline);
  wrapped.components.schemas.L0 = schemas.L1;
  for (const [before, after] of [[inline, shared], [shared, inline], [inline, wrapped], [wrapped, inline]]) assert.equal(compareOpenAPI({before, after}).changes.filter(c => /enum/i.test(c.reason)).length, 0);
  assert.ok(compareOpenAPI({before: inline, after: inline}).unresolved.includes('Reference depth exceeded'));
  let deep = text; for (let i = 0; i < 1000; i++) deep = {not: deep};
  assert.ok(compare('request', deep, deep).unresolved.includes('Nesting depth exceeded'));
});
test('many different media types are compared quickly', () => {
  const content = Object.fromEntries(Array.from({length: 13000}, (_, i) => ['a/' + i, {schema: {maxLength: i}}])), start = performance.now();
  assert.equal(compareOpenAPI({before: side.response(content), after: side.response(content)}).changes.length, 0);
  assert.ok(performance.now() - start < 5000);
});
test('many server addresses stay bounded and are reported', () => {
  const at = () => ({openapi: '3.0.3', servers: Array.from({length: 20000}, (_, i) => ({url: '/v' + i})), paths: Object.fromEntries(Array.from({length: 5000}, (_, i) => ['/a' + i, {get: {responses: {200: {}}}}]))});
  assert.match(compareOpenAPI({before: at(), after: at()}).unresolved.join(), /base paths/);
});
test('unknown operation fields of OpenAPI 3 still need a review', () => {
  assert.deepEqual(severities(compareOpenAPI({before: api({}), after: api({produces: ['a/b']})})), ['review']);
});
