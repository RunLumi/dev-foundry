import test from 'node:test';
import assert from 'node:assert/strict';
import {compareSpecFiles} from '../src/openapi-input.mjs';
const old='openapi: 3.0.3\npaths:\n  /users:\n    get:\n      responses:\n        "200":\n          description: OK\n';
const next='openapi: 3.0.3\npaths: {}\n';
test('YAML comparison',async()=>assert.equal((await compareSpecFiles({before:old,after:next})).breaking,1));
test('mixed JSON and YAML',async()=>assert.equal((await compareSpecFiles({before:old,after:'{"openapi":"3.0.3","paths":{}}'})).breaking,1));
test('duplicate YAML keys rejected',async()=>await assert.rejects(()=>compareSpecFiles({before:'openapi: 3.0.3\npaths: {}\npaths: {}\n',after:next})));
test('aliases rejected instead of expanded',async()=>await assert.rejects(()=>compareSpecFiles({before:'openapi: 3.0.3\npaths: &p {}\ncopy: *p\n',after:next})));
