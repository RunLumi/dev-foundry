import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,runTool,domTools} from '../src/registry.mjs';
test('unique routes',()=>assert.equal(new Set(catalog.map(x=>x.id)).size,catalog.length));
test('schema rejects string',async()=>assert.equal((await runTool('json-schema-validator',{schema:{type:'integer'},data:'"bad"'})).valid,false));
test('SQLite actual query',async()=>assert.deepEqual((await runTool('sql-playground',{setup:'CREATE TABLE t(x); INSERT INTO t VALUES(42);',query:'SELECT x FROM t'})).results[0].rows,[[42]]));
test('invalid mutation baseline',async()=>assert.equal((await runTool('mutation-testing',{cases:[{a:1,b:1,expected:99}]})).mutationScorePercent,null));
for(const t of catalog.slice(36)){if(domTools.has(t.id))continue;test('example: '+t.id,async()=>assert.ok(await runTool(t.id,Object.fromEntries(t.fields.map(f=>[f.key,f.value])))))}
