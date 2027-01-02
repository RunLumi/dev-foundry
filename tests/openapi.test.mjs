import test from 'node:test';
import assert from 'node:assert/strict';
import {compareOpenAPI} from '../src/openapi.mjs';
const doc=paths=>({openapi:'3.0.3',paths});
const op=(parameters=[],responses={'200':{description:'OK'}})=>({get:{parameters,responses}});
test('operation removal',()=>assert.equal(compareOpenAPI({before:doc({'/users':op()}),after:doc({})}).breaking,1));
test('local reference and operation overrides',()=>{const a=doc({'/users':{parameters:[{in:'query',name:'q',required:true}],...op([{in:'query',name:'q',required:false}])}});const b=doc({'/users':op([{$ref:'#/components/parameters/Q'}])});b.components={parameters:{Q:{in:'query',name:'q',required:true}}};assert.equal(compareOpenAPI({before:a,after:b}).breaking,1)});
test('external refs require review',()=>{const a=doc({'/users':op([{$ref:'https://example.com/schema.json'}])});assert.equal(compareOpenAPI({before:a,after:a}).verdict,'manual review required')});
test('description changes ignored',()=>assert.equal(compareOpenAPI({before:doc({'/users':op()}),after:doc({'/users':op([],{'200':{description:'Changed'}})})}).review,0));
test('component schema changes detected',()=>{const s=type=>({openapi:'3.0.3',paths:{'/a':{post:{requestBody:{content:{'application/json':{schema:{$ref:'#/components/schemas/A'}}}},responses:{'200':{}}}}},components:{schemas:{A:{type:'object',properties:{id:{type}}}}}});assert.ok(compareOpenAPI({before:s('string'),after:s('integer')}).breaking>0)});
test('invalid OpenAPI input rejected',()=>assert.throws(()=>compareOpenAPI({before:{},after:doc({})})));
test('cyclic references do not claim clean compatibility',()=>{const a=doc({'/a':op([{$ref:'#/components/parameters/A'}])});a.components={parameters:{A:{$ref:'#/components/parameters/A'}}};assert.ok(compareOpenAPI({before:a,after:a}).unresolved.length)});

const contract=schema=>({openapi:'3.0.3',paths:{'/test':{post:{requestBody:{content:{'application/json':{schema}}},responses:{'200':{description:'OK'}}}}}});
test('property named title is not an annotation',()=>{const a=contract({type:'object',properties:{title:{type:'string'}}}),b=contract({type:'object',properties:{title:{type:'integer'}}});assert.ok(compareOpenAPI({before:a,after:b}).breaking>0)});
test('property named description is not an annotation',()=>{const a=contract({properties:{description:{type:'string'}}}),b=contract({properties:{}});assert.ok(compareOpenAPI({before:a,after:b}).review>0)});
test('nested schema description annotation is ignored',()=>{const a=contract({properties:{title:{type:'string',description:'before'}}}),b=contract({properties:{title:{type:'string',description:'after'}}});assert.equal(compareOpenAPI({before:a,after:b}).review,0)});
test('boolean schema property is compared',()=>{const a=contract({properties:{x:true}}),b=contract({properties:{x:false}});assert.ok(compareOpenAPI({before:a,after:b}).review>0)});
test('security scheme changes without requirement changes',()=>{const a=doc({'/a':op()}),b=doc({'/a':op()});a.components={securitySchemes:{auth:{type:'apiKey',in:'header',name:'X-Old'}}};b.components={securitySchemes:{auth:{type:'apiKey',in:'header',name:'X-New'}}};assert.ok(compareOpenAPI({before:a,after:b}).review>0)});
test('operation identifier changes are reviewable',()=>{const a=doc({'/a':{get:{operationId:'old',responses:{'200':{}}}}}),b=doc({'/a':{get:{operationId:'new',responses:{'200':{}}}}});assert.ok(compareOpenAPI({before:a,after:b}).review>0)});
test('new response status requires review',()=>{const a=doc({'/a':op()}),b=doc({'/a':op([],{'200':{},'429':{}})});assert.ok(compareOpenAPI({before:a,after:b}).review>0)});
test('ref expansion is bounded',()=>{const d=doc(Object.fromEntries(Array.from({length:400},(_,i)=>['/a'+i,op([{$ref:'#/components/schemas/a'}])])));const schemas={z:{type:'string'}};for(let i=20;i>=0;i--){const next=i===20?'z':'s'+(i+1);schemas['s'+i]={left:{$ref:'#/components/schemas/'+next},right:{$ref:'#/components/schemas/'+next}}}schemas.a={$ref:'#/components/schemas/s0'};d.components={schemas};assert.throws(()=>compareOpenAPI({before:d,after:d}),/expansion/)});

test('equal array types do not create a false review',()=>{const a=contract({type:['string','null'],description:'old'}),b=contract({type:['string','null'],description:'new'});assert.equal(compareOpenAPI({before:a,after:b}).review,0)});
test('optional parameter addition is reported',()=>{const a=doc({'/a':op()}),b=doc({'/a':op([{in:'query',name:'q',required:false}])});const x=compareOpenAPI({before:a,after:b});assert.equal(x.breaking,0);assert.equal(x.additions,1)});
test('response media addition is flagged for review',()=>{const a=doc({'/a':op([],{'200':{description:'OK'}})}),b=doc({'/a':op([],{'200':{description:'OK',content:{'application/json':{schema:{type:'string'}}}}})});assert.ok(compareOpenAPI({before:a,after:b}).review>0)});

 test('invalid path and operation cannot claim clean comparison',()=>{const a=doc({'/x':null,'/y':{get:false}});assert.equal(compareOpenAPI({before:a,after:a}).verdict,'manual review required')});
 test('missing response and malformed parameter list require review',()=>{const a=doc({'/x':{get:{parameters:'wrong'}}});assert.equal(compareOpenAPI({before:a,after:a}).verdict,'manual review required')});
 test('dynamic references require manual review',()=>{const a=contract({$dynamicRef:'#node'});assert.equal(compareOpenAPI({before:a,after:a}).verdict,'manual review required')});
 test('malformed version is rejected',()=>{assert.throws(()=>compareOpenAPI({before:{openapi:'3.0.no',paths:{}},after:doc({})}))});
 test('unknown operation metadata changes require review',()=>{const a=doc({'/x':{get:{responses:{'200':{}},deprecated:false}}}),b=doc({'/x':{get:{responses:{'200':{}},deprecated:true}}});assert.ok(compareOpenAPI({before:a,after:b}).review>0)});
 test('root security changes detected without existing operations',()=>{const a=doc({}),b={...a,security:[{auth:[]}]};assert.ok(compareOpenAPI({before:a,after:b}).review>0)});
test('multi-byte UTF-8 document string over 1 MB rejected despite fewer UTF-16 units',()=>{
 const oversized=JSON.stringify({openapi:'3.0.3',paths:{},info:{title:'é'.repeat(550_000)}});
 assert.ok(oversized.length<1_000_000);
 assert.throws(()=>compareOpenAPI({before:oversized,after:doc({})}),/Document exceeds 1 MB/);
});
test('multi-byte UTF-8 document string at exact 1 MB byte boundary accepted',()=>{
 const prefix='{"openapi":"3.0.3","paths":{},"info":{"title":"',suffix='"}}';
 const exact=prefix+'é'.repeat((1_000_000-prefix.length-suffix.length)/2)+suffix;
 assert.equal(Buffer.byteLength(exact,'utf8'),1_000_000);
 assert.equal(compareOpenAPI({before:exact,after:doc({})}).breaking,0);
 assert.throws(()=>compareOpenAPI({before:exact.slice(0,-3)+'a"}}',after:doc({})}),/Document exceeds 1 MB/);
});
test('4-byte emoji surrogate pairs count as UTF-8 bytes',()=>{
 // Each emoji is 2 UTF-16 code units and 4 UTF-8 bytes.
 const prefix='{"openapi":"3.0.3","paths":{},"info":{"title":"',suffix='"}}';
 const exact=prefix+'😀'.repeat(Math.floor((1_000_000-prefix.length-suffix.length)/4))+'aa'+suffix;
 assert.equal(Buffer.byteLength(exact,'utf8'),1_000_000);
 assert.ok(exact.length<1_000_000);
 assert.equal(compareOpenAPI({before:exact,after:doc({})}).breaking,0);
 assert.throws(()=>compareOpenAPI({before:exact.slice(0,-3)+'a"}}',after:doc({})}),/Document exceeds 1 MB/);
});
