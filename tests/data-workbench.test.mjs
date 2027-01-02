import test from 'node:test';
import assert from 'node:assert/strict';
import {applyPatch,buildPatch,locate,tokens,equal,diffTool,patchTool,pointerTool} from '../src/data-workbench.mjs';
test('round-trip forward and reverse patches',()=>{const examples=[[{a:[1,2,3],b:null},{a:[9],c:false}],[1,2],[{},{"":0,"a/b":1,"~":2}],[[1],[1,2,3]],[{a:{b:[1]}},{a:{b:[2,3]}}]];for(const [a,b] of examples){const d=buildPatch(a,b);assert.equal(d.verified,true);assert.deepEqual(applyPatch(a,d.patch).document,b);assert.deepEqual(applyPatch(b,d.reversePatch).document,a)}});
test('object order not significant',()=>assert.equal(buildPatch({a:1,b:2},{b:2,a:1}).equal,true));
test('all six operations execute in sequence',()=>{const a={a:[1,3],b:{x:1}};const p=[{op:'test',path:'/a/0',value:1},{op:'add',path:'/a/1',value:2},{op:'replace',path:'/a/2',value:4},{op:'copy',from:'/b',path:'/c'},{op:'move',from:'/a/0',path:'/a/2'},{op:'remove',path:'/b'}];assert.deepEqual(applyPatch(a,p).document,{a:[2,4,1],c:{x:1}});assert.deepEqual(a,{a:[1,3],b:{x:1}})});
test('pointer escaping and root',()=>{const a={'':false,'~1':1,'/':2,'a/b':{x:3}};assert.equal(locate(a,tokens('/')),false);assert.equal(locate(a,tokens('/~01')),1);assert.equal(locate(a,tokens('/~1')),2);assert.equal(locate(a,tokens('/a~1b/x')),3);assert.equal(locate(a,tokens('')),a);assert.throws(()=>tokens('/bad~2'))});
test('invalid operations fail atomically',()=>{for(const patch of [[{op:'test',path:'/x',value:'1'}],[{op:'replace',path:'/no',value:1}],[{op:'add',path:'/no/child',value:1}],[{op:'add',path:'/x'}],[{op:'remove',path:''}],[{op:'move',from:'/a',path:'/a/b'}],[{op:'replace',path:'/a/00',value:3}]]){const a={x:1,a:[1]};assert.throws(()=>applyPatch(a,patch));assert.deepEqual(a,{x:1,a:[1]})}});
test('prototype member does not pollute prototypes',()=>{const d=applyPatch({},[{op:'add',path:'/__proto__',value:{polluted:true}}]).document;assert.equal(Object.getPrototypeOf(d),Object.prototype);assert.ok(Object.hasOwn(d,'__proto__'));assert.equal(({}).polluted,undefined);assert.throws(()=>locate({},tokens('/constructor/prototype')))});
test('append and root replacement',()=>{assert.deepEqual(applyPatch([1],[{op:'add',path:'/-',value:[2,3]}]).document,[1,[2,3]]);assert.equal(applyPatch({a:1},[{op:'replace',path:'',value:null}]).document,null)});
test('invalid numeric precision and bounds',()=>{assert.throws(()=>diffTool({before:'9007199254740993',after:'1'}));assert.throws(()=>applyPatch({},Array.from({length:2001},()=>({op:'add',path:'/x',value:0}))))});
test('copy does not alias',()=>{const d=applyPatch({a:{x:1}},[{op:'copy',from:'/a',path:'/b'},{op:'replace',path:'/b/x',value:2}]).document;assert.deepEqual(d,{a:{x:1},b:{x:2}})});
test('tool entry points',()=>{assert.equal(patchTool({document:'{"a":1}',patch:'[{"op":"replace","path":"/a","value":2}]'}).document.a,2);assert.equal(pointerTool({document:'{"flag":false}',pointer:'/flag'}).value,false)});

test('JSON size limits count UTF-8 bytes in source and structured documents',()=>{
  const exact='界'.repeat(333332)+'é';
  const source=JSON.stringify(exact);
  assert.equal(Buffer.byteLength(source),1000000);
  assert.equal(pointerTool({document:source,pointer:''}).value.length,exact.length);
  assert.throws(()=>pointerTool({document:source+' ',pointer:''}),/1 MB/);
  assert.throws(()=>diffTool({before:{text:exact},after:{}}),/1 MB/);
});

test('copy cannot expand a multibyte document past the byte limit',()=>{
  const doc={text:'😀'.repeat(125000)};
  assert.throws(()=>applyPatch(doc,[{op:'copy',from:'/text',path:'/duplicate'}]),/Operation 1: .*1 MB/);
  assert.deepEqual(Object.keys(doc),['text']);
});
