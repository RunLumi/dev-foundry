import test from 'node:test';
import assert from 'node:assert/strict';
import {compareSpecFiles} from '../src/openapi-input.mjs';
import {compareOpenAPI} from '../src/openapi.mjs';

const swagger = (operation, root = {}, path = '/a') => ({swagger: '2.0', paths: {[path]: {post: {responses: {200: {description: 'OK'}}, ...operation}}}, ...root});
const v3 = (operation, root = {}, path = '/a') => ({openapi: '3.0.3', paths: {[path]: {post: {responses: {200: {description: 'OK'}}, ...operation}}}, ...root});
const run = (before, after) => compareOpenAPI({before, after});
const found = result => result.changes.map(c => c.severity + ' | ' + c.reason);
const same = (before, after) => { const r = run(before, after); assert.deepEqual(found(r), []); return r; };
const text = {type: 'string'}, whole = {type: 'integer'};
const json = ['application/json'];
const body = (schema, extra = {}) => ({parameters: [{in: 'body', name: 'b', schema, ...extra}]});
const object = (properties, required) => ({type: 'object', properties, ...(required && {required})});

const yaml = `swagger: "2.0"
host: api.example.com
basePath: /v1
schemes: [https]
consumes: [application/json]
produces: [application/json]
paths:
  /pets:
    get:
      parameters:
        - {name: status, in: query, type: string, enum: [new, sold]}
      responses:
        "200":
          description: Pets
          schema:
            type: array
            items: {$ref: "#/definitions/Pet"}
    post:
      parameters:
        - in: body
          name: pet
          required: true
          schema: {$ref: "#/definitions/Pet"}
      responses:
        "201": {description: Created}
definitions:
  Pet:
    type: object
    required: [name]
    properties:
      name: {type: string}
      age: {type: integer}
`;
test('two Swagger 2.0 files in YAML', async () => {
  const after = yaml.replace('enum: [new, sold]', 'enum: [new]').replace('required: [name]', 'required: [name, age]');
  const result = await compareSpecFiles({before: yaml, after});
  assert.deepEqual(found(result), [
    'breaking | Enum value removed: parameter/query:status ("sold")',
    'breaking | Property newly required: request/application/json/age',
    'compatible | Property newly required: response/200/application/json/items/age',
  ]);
  assert.deepEqual(result.unresolved, []);
  assert.equal((await compareSpecFiles({before: yaml, after: yaml})).verdict, 'no covered breaking changes detected');
});
test('a version written as a YAML number is read', async () => {
  assert.equal((await compareSpecFiles({before: yaml.replace('"2.0"', '2.0'), after: yaml})).changes.length, 0);
});
test('other versions are refused', () => {
  for (const version of ['1.2', '2.1', '']) assert.throws(() => run({swagger: version, paths: {}}, swagger({})), /Swagger 2\.0 or OpenAPI 3/);
  assert.throws(() => run({swagger: '2.0'}, swagger({})), /paths/);
});

test('a faithful move from Swagger 2.0 to OpenAPI 3 has no changes', () => {
  const before = {
    swagger: '2.0', host: 'api.example.com', basePath: '/v1', schemes: ['https'], consumes: json, produces: json,
    securityDefinitions: {
      login: {type: 'basic'}, key: {type: 'apiKey', in: 'header', name: 'X-Key'},
      app: {type: 'oauth2', flow: 'accessCode', authorizationUrl: 'https://e.com/a', tokenUrl: 'https://e.com/t', scopes: {read: 'Read'}},
    },
    security: [{key: []}],
    parameters: {Item: {in: 'body', name: 'item', required: true, schema: {$ref: '#/definitions/Item'}}},
    responses: {Item: {description: 'One', schema: {$ref: '#/definitions/Item'}, headers: {'X-Left': {type: 'integer', description: 'Calls left'}}}},
    definitions: {Item: object({id: text, note: {type: 'string', 'x-nullable': true}}, ['id'])},
    paths: {'/items/{id}': {
      parameters: [{in: 'path', name: 'id', required: true, type: 'string'}],
      get: {parameters: [{in: 'query', name: 'tag', type: 'array', items: text, collectionFormat: 'multi'}, {in: 'query', name: 'ids', type: 'array', items: whole}], responses: {200: {$ref: '#/responses/Item'}}},
      put: {parameters: [{$ref: '#/parameters/Item'}], responses: {200: {$ref: '#/responses/Item'}}},
      post: {consumes: ['multipart/form-data'], parameters: [{in: 'formData', name: 'file', type: 'file', required: true}, {in: 'formData', name: 'title', type: 'string', maxLength: 9}], responses: {204: {description: 'Done'}}},
    }},
  };
  const id = {in: 'path', name: 'id', required: true, schema: text}, item = {'application/json': {schema: {$ref: '#/components/schemas/Item'}}};
  const one = {$ref: '#/components/responses/Item'};
  const after = {
    openapi: '3.0.3', servers: [{url: 'https://api.example.com/v1'}], security: [{key: []}],
    components: {
      securitySchemes: {
        login: {type: 'http', scheme: 'basic'}, key: {type: 'apiKey', in: 'header', name: 'X-Key'},
        app: {type: 'oauth2', flows: {authorizationCode: {authorizationUrl: 'https://e.com/a', tokenUrl: 'https://e.com/t', scopes: {read: 'Read'}}}},
      },
      responses: {Item: {description: 'One', content: item, headers: {'X-Left': {description: 'Calls left', schema: whole}}}},
      schemas: {Item: object({id: text, note: {type: 'string', nullable: true}}, ['id'])},
    },
    paths: {'/items/{id}': {
      parameters: [id],
      get: {parameters: [{in: 'query', name: 'tag', style: 'form', explode: true, schema: {type: 'array', items: text}}, {in: 'query', name: 'ids', explode: false, schema: {type: 'array', items: whole}}], responses: {200: one}},
      put: {requestBody: {required: true, content: item}, responses: {200: one}},
      post: {requestBody: {required: true, content: {'multipart/form-data': {schema: object({file: {type: 'string', format: 'binary'}, title: {type: 'string', maxLength: 9}}, ['file'])}}}, responses: {204: {description: 'Done'}}},
    }},
  };
  const result = same(before, after);
  assert.equal(result.checkedOperations, 3);
  assert.deepEqual(result.unresolved, ['Specification version changed: Swagger 2.0 → OpenAPI 3.0.3']);
  same(after, before);
});

test('collection formats', () => {
  const list = extra => swagger({parameters: [{in: 'query', name: 'q', type: 'array', items: text, ...extra}]});
  same(list({}), list({collectionFormat: 'csv'}));
  for (const format of ['multi', 'ssv', 'tsv', 'pipes']) assert.deepEqual(found(run(list({}), list({collectionFormat: format}))), ['review | Parameter serialization changed: query:q'], format);
  assert.deepEqual(found(run(list({}), v3({parameters: [{in: 'query', name: 'q', schema: {type: 'array', items: text}}]}))), ['review | Parameter serialization changed: query:q']);
});
test('form fields', () => {
  const form = (...fields) => swagger({parameters: fields.map(f => ({in: 'formData', type: 'string', ...f}))});
  assert.deepEqual(found(run(form({name: 'a'}), form({name: 'a'}, {name: 'b'}))), ['addition | Property added: request/form/b']);
  assert.deepEqual(found(run(form({name: 'a', required: true}), form({name: 'a', required: true}, {name: 'b', required: true}))), ['breaking | Property newly required: request/form/b']);
  // Form values travel as text.
  assert.deepEqual(found(run(form({name: 'a', type: 'integer'}), form({name: 'a'}))), ['review | Schema type changed: request/form/a (integer → string)']);
  const tags = collectionFormat => form({name: 'a', type: 'array', items: text, collectionFormat});
  assert.deepEqual(found(run(tags('csv'), tags('multi'))), ['review | Request encoding changed: form']);
});
test('operation media types replace the ones of the document', () => {
  const at = (consumes, root) => swagger({...body(object({a: text})), ...(consumes && {consumes})}, root && {consumes: root});
  same(at(json), at(undefined, json));
  same(at(json, ['text/csv']), at(json));
  assert.deepEqual(found(run(at(['application/json', 'text/csv']), at(json))), ['breaking | Accepted request media type removed: text/csv']);
});
test('media types that only one file states need a review', () => {
  const at = (consumes, schema) => swagger({...body(schema), ...(consumes && {consumes})});
  assert.deepEqual(found(run(at(undefined, text), at(json, text))), ['review | Request media types are stated in one document only']);
  assert.deepEqual(found(run(at(json, text), at(undefined, whole))), ['breaking | Schema type changed: request/application/json (string → integer)', 'review | Request media types are stated in one document only']);
  const answer = (produces, schema) => swagger({responses: {200: {description: 'x', schema}}, ...(produces && {produces})});
  assert.deepEqual(found(run(answer(undefined, text), answer(json, text))), ['review | Response media types are stated in one document only: 200']);
  assert.deepEqual(found(run(answer(undefined, text), answer(undefined, whole))), ['breaking | Schema type changed: response/200/body (string → integer)']);
});
test('the same change in several media types is listed once', () => {
  const many = {produces: ['application/json', 'text/json', 'application/xml']};
  const at = schema => swagger({responses: {200: {description: 'x', schema}}, ...many});
  assert.deepEqual(found(run(at(text), at(whole))), ['breaking | Schema type changed: response/200/application/json and 2 more (string → integer)']);
});
test('response media types matter even without a schema', () => {
  assert.deepEqual(found(run(swagger({produces: json}), swagger({produces: ['text/csv']}))), ['review | Response media types changed on an operation without response schemas']);
});
test('response media types that are no longer stated need a review', () => {
  assert.equal(run(swagger({produces: json}), swagger({})).review, 1);
});
test('schemes count without a host', () => {
  assert.deepEqual(found(run(swagger({}, {schemes: ['http', 'https']}), swagger({}, {schemes: ['https']}))), ['review | Root servers changed']);
  assert.deepEqual(found(run(swagger({schemes: ['http']}), swagger({schemes: ['https']}))), ['review | Server configuration changed']);
});
test('a form field that may no longer be empty needs a review', () => {
  const at = allowEmptyValue => swagger({parameters: [{in: 'formData', name: 'f', type: 'string', allowEmptyValue}]});
  assert.deepEqual(found(run(at(true), at(false))), ['review | Request encoding changed: form']);
  same(at(false), at(undefined));
});
test('invalid parts are reported', () => {
  const b = body(text).parameters[0], field = {in: 'formData', name: 'f', type: 'string'};
  for (const [operation, issue] of [
    [{parameters: [b, {...b, name: 'c'}]}, /More than one request body/], [{parameters: [b, field]}, /More than one request body/],
    [{consumes: 'application/json'}, /Invalid consumes/], [{produces: [1]}, /Invalid produces/],
    [{parameters: [{in: 'query', name: 'q', type: 'array', items: text, collectionFormat: 'bogus'}]}, /Unknown collectionFormat/],
  ]) { const d = swagger(operation); assert.match(run(d, d).unresolved.join(), issue); }
  const many = swagger({responses: {200: {description: 'x', schema: {}}}}, {produces: Array.from({length: 51}, (_, i) => 'a/' + i)});
  assert.throws(() => run(many, many), /More than 50 media types/);
});
test('a body on the path is replaced by the body of the operation', () => {
  const at = (path, op) => { const d = swagger(body(op)); d.paths['/a'].parameters = body(path).parameters; return d; };
  assert.deepEqual(same(at(whole, text), swagger(body(text))).unresolved, []);
});
test('null by vendor extension', () => {
  const at = extra => swagger({produces: json, responses: {200: {description: 'x', schema: {type: 'string', ...extra}}}});
  assert.deepEqual(found(run(at({}), at({'x-nullable': true}))), ['breaking | Schema type changed: response/200/application/json (string → string or null)']);
});
test('server addresses', () => {
  const at = root => swagger({}, root);
  same(at({host: 'a.com', basePath: '/', schemes: ['http', 'https']}), at({host: 'a.com', schemes: ['https', 'http']}));
  assert.deepEqual(found(run(at({basePath: '/v1'}), at({basePath: '/v2'}))), ['review | Root servers changed']);
  assert.deepEqual(found(run(swagger({schemes: ['http']}, {host: 'a.com'}), swagger({schemes: ['https']}, {host: 'a.com'}))), ['review | Server configuration changed']);
});
test('a prefix that moves between the base path and the paths is not a removal', () => {
  const result = run(swagger({}, {basePath: '/v1'}, '/users'), swagger({}, {}, '/v1/users'));
  assert.equal(result.breaking, 0);
  assert.equal(result.additions, 0);
  assert.equal(result.verdict, 'manual review required');
  assert.equal(run(swagger({}, {basePath: '/v1'}, '/users'), swagger({}, {}, '/v2/users')).breaking, 1);
});
test('parts that could not be read are never called breaking', () => {
  const out = {$ref: 'https://example.com/b.yaml'}, needed = {in: 'body', name: 'b', required: true, schema: text}, field = {in: 'formData', name: 'f', type: 'string', required: true};
  const at = (...parameters) => swagger({parameters});
  for (const [a, b] of [[at(out), at(needed)], [at(out), at(field)], [at(field), at(out, field, {...field, name: 'g'})]]) for (const [before, after] of [[a, b], [b, a]]) {
    const result = run(before, after);
    assert.equal(result.breaking, 0);
    assert.ok(result.changes.length);
    assert.equal(result.verdict, 'manual review required');
  }
  assert.equal(run(at(needed), at({$ref: '#/parameters/none'})).breaking, 0);
  const loop = swagger({parameters: [{$ref: '#/parameters/A'}]}, {parameters: {A: {$ref: '#/parameters/A'}}});
  assert.ok(run(loop, loop).unresolved.length);
  for (const parameters of ['x', [null], [{}]]) assert.ok(run(at(), swagger({parameters})).unresolved.length, JSON.stringify(parameters));
  assert.equal(run(swagger({responses: {200: out}}), swagger({produces: json, responses: {200: {description: 'x', schema: text}}})).breaking, 0);
});
test('inputs are not changed', () => {
  const before = swagger(body(text), {basePath: '/v1'}), copy = structuredClone(before);
  run(before, before);
  assert.deepEqual(before, copy);
});
test('null and circular references inside allOf match across versions', () => {
  const at = (prefix, nullable) => ({allOf: [object({self: {$ref: prefix + 'Node'}, note: {type: 'string', [nullable]: true}})]});
  const before = swagger({produces: json, responses: {200: {description: 'x', schema: {$ref: '#/definitions/Node'}}}}, {definitions: {Node: at('#/definitions/', 'x-nullable')}});
  const after = v3({responses: {200: {description: 'x', content: {'application/json': {schema: {$ref: '#/components/schemas/Node'}}}}}}, {components: {schemas: {Node: at('#/components/schemas/', 'nullable')}}});
  same(before, after);
});
