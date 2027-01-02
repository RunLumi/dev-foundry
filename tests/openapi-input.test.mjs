import test from 'node:test';
import assert from 'node:assert/strict';
import {compareSpecFiles} from '../src/openapi-input.mjs';
const old='openapi: 3.0.3\npaths:\n  /users:\n    get:\n      responses:\n        "200":\n          description: OK\n';
const next='openapi: 3.0.3\npaths: {}\n';
test('YAML comparison',async()=>assert.equal((await compareSpecFiles({before:old,after:next})).breaking,1));
test('mixed JSON and YAML',async()=>assert.equal((await compareSpecFiles({before:old,after:'{"openapi":"3.0.3","paths":{}}'})).breaking,1));
test('duplicate YAML keys rejected',async()=>await assert.rejects(()=>compareSpecFiles({before:'openapi: 3.0.3\npaths: {}\npaths: {}\n',after:next})));
test('aliases rejected instead of expanded',async()=>await assert.rejects(()=>compareSpecFiles({before:'openapi: 3.0.3\npaths: &p {}\ncopy: *p\n',after:next})));
test('multi-byte UTF-8 JSON over 1 MB rejected despite fewer UTF-16 units',async()=>{
 const oversized=JSON.stringify({openapi:'3.0.3',paths:{},info:{title:'é'.repeat(550_000)}});
 assert.ok(oversized.length<1_000_000);
 await assert.rejects(()=>compareSpecFiles({before:oversized,after:next}),/Specification exceeds 1 MB/);
});
test('multi-byte UTF-8 JSON at exact 1 MB byte boundary accepted',async()=>{
 const prefix='{"openapi":"3.0.3","paths":{},"info":{"title":"',suffix='"}}';
 const pad='é'.repeat((1_000_000-prefix.length-suffix.length)/2);
 const exact=prefix+pad+suffix;
 assert.equal(Buffer.byteLength(exact,'utf8'),1_000_000);
 assert.equal((await compareSpecFiles({before:exact,after:next})).breaking,0);
 await assert.rejects(()=>compareSpecFiles({before:exact.slice(0,-3)+'a"}}',after:next}),/Specification exceeds 1 MB/);
});
test('multi-byte UTF-8 YAML over 1 MB rejected',async()=>{
 const oversized=`openapi: 3.0.3\npaths: {}\ninfo:\n  title: ${'é'.repeat(550_000)}\n`;
 assert.ok(oversized.length<1_000_000);
 await assert.rejects(()=>compareSpecFiles({before:oversized,after:next}),/Specification exceeds 1 MB/);
});
test('YAML expanding past 1 MB UTF-8 bytes after JSON serialization rejected',async()=>{
 const yaml=`openapi: 3.0.3\npaths: {}\ninfo:\n  title: |-\n    ${'é'.repeat(495_000)}${'"'.repeat(9_000)}\n`;
 const rawBytes=Buffer.byteLength(yaml,'utf8');
 assert.ok(rawBytes<=1_000_000,`expected raw YAML <= 1 MB, got ${rawBytes}`);
 await assert.rejects(()=>compareSpecFiles({before:yaml,after:next}),/Invalid or oversized YAML document/);
});
