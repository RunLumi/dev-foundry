import test from 'node:test';
import assert from 'node:assert/strict';
import {models,computers,capacity,contextBytes,bufferBytes,fitModel,quantBits} from '../src/llm-fit.mjs';
import {catalog,runTool} from '../src/registry.mjs';
import {definitions,createSession} from '../src/mcp-protocol.mjs';
const MiB=2**20,byId=id=>models.find(m=>m.id===id);
// Context memory in MiB printed by llama-fit-params of llama.cpp 0.7.0 (build 11669) for the real GGUF headers, on 2026-12-25:
// 8,192 tokens at 16 bits, 40,960 tokens at 16 bits, 40,960 tokens at 8 bits (q8_0).
const measured={
 'qwen3.8-27b':[661,2709,1509],'qwen3.6-35b-a3b':[222,862,487],'qwen3.5-9b':[306,1330,730],'qwen3.5-4b':[306,1330,730],'qwen3.5-2b':[115,499,274],
 'gemma-4-31b':[1840,4400,2337],'gemma-4-26b-a4b':[460,1100,584],'gemma-4-12b':[608,1120,595],'gemma-4-e4b':[168,680,361],'gemma-4-e2b':[60,252,133],
 'gpt-oss-20b':[210,978,519],'gpt-oss-120b':[315,1467,779],'ornith-1.5-35b-a3b':[222,862,487],'ornith-1.5-9b':[306,1330,730],'lfm2.5-24b-a2b':[160,800,425],
 'qwen3-coder-30b-a3b':[768,3840,2040],'qwen3-14b':[1280,6400,3400],'qwen3-8b':[1152,5760,3060],'llama-3.3-70b':[2560,12800,6800],'llama-3.1-8b':[1024,5120,2720],'llama-3.2-3b':[896,4480,2380]
};
test('context memory equals what llama.cpp reports',()=>{
 for(const [id,[small,large,eight]] of Object.entries(measured)){
  const m=byId(id);
  for(const [tokens,bits,expected] of [[8192,16,small],[40960,16,large],[40960,8,eight]]){const got=contextBytes(m,tokens,bits)/MiB;assert.ok(Math.abs(got-expected)<=1,`${id} ${tokens} ${bits}: ${got} != ${expected}`)}
 }
 // Muse Glimmer was measured at 16 bits only. Qwen4 needs a newer llama.cpp than the one measured.
 assert.equal(Math.trunc(contextBytes(byId('muse-glimmer-1.5-30b'),8192)/MiB),201);
 assert.equal(Math.trunc(contextBytes(byId('muse-glimmer-1.5-30b'),40960)/MiB),617);
 assert.deepEqual(models.map(m=>m.id).filter(id=>!measured[id]),['qwen4-35b-a3b','muse-glimmer-1.5-30b']);
});
test('working buffers stay above every measured value',()=>{
 assert.ok(bufferBytes(8192)/MiB>=662);assert.ok(bufferBytes(40960)/MiB>=758);assert.ok(bufferBytes(40960)/MiB<800);
});
test('model data is complete and sizes rise with quality',()=>{
 assert.equal(new Set(models.map(m=>m.id)).size,models.length);
 for(const m of models){
  assert.match(m.id,/^[a-z0-9.-]+$/);assert.match(m.repo,/^[\w.-]+\/[\w.-]+$/);assert.match(m.revision,/^[0-9a-f]{12}$/);assert.ok(m.kv.full>0&&m.files.length>1);
  m.files.forEach((f,i)=>{assert.ok(!i||f[1]>m.files[i-1][1],m.id+' '+f[0]);const bits=f[1]*8/(m.params*1e9);assert.ok(bits>1.5&&bits<10,m.id+' '+f[0]+' '+bits)});
 }
 assert.equal(new Set(computers.map(c=>c.id)).size,computers.length);
});
test('the answer changes with the computer and the context',()=>{
 const at=id=>capacity(computers.find(c=>c.id===id),0),qwen=byId('qwen3.8-27b');
 assert.equal(fitModel(qwen,at('gpu-24gb'),32768).best.file,'UD-Q5_K_M');
 assert.equal(fitModel(qwen,at('gpu-8gb'),32768).best,null);
 const shared=fitModel(qwen,capacity(computers.find(c=>c.id==='gpu-12gb'),32),32768);
 // 9.27 GiB of weights + 2.15 context + 0.72 buffers = 12.13, just over 12.
 assert.deepEqual([shared.files[0].neededGiB,shared.files[0].verdict,shared.best.file],[12.13,'split','UD-Q4_K_M']);
 // 12.24 + 2.15 + 0.72 = 15.1: three bits fit tightly, which beats two bits with room to spare.
 const sixteen=fitModel(qwen,at('gpu-16gb'),32768).best;
 assert.deepEqual([sixteen.file,sixteen.verdict],['UD-Q3_K_XL','tight']);
 assert.equal(shared.files.find(f=>f.file==='UD-Q4_K_M').verdict,'split');
 const eight=fitModel(qwen,capacity(computers.find(c=>c.id==='gpu-8gb'),32),32768).best;
 assert.deepEqual([eight.file,eight.verdict],['UD-Q4_K_M','split']);
 const mac=capacity(computers.find(c=>c.id==='mac-16gb'));
 assert.ok(Math.abs(mac.fast*1024-12713.12e6/MiB)<30,'close to the measured limit of a 16 GB Mac');
});
test('the longest context still fits and one more step does not',()=>{
 for(const m of models)for(const c of computers){const room=capacity(c,32);for(const f of fitModel(m,room,8192).files){
  assert.equal(f.longestContext===null,['split','no'].includes(f.verdict));
  if(!f.longestContext)continue;assert.ok(f.longestContext>=8192);
  assert.ok(f.longestContext<=m.maxContext);
  assert.equal(fitModel(m,room,f.longestContext).files.find(x=>x.file===f.file).verdict,f.verdict);
  if(f.longestContext+256<=m.maxContext)assert.notEqual(fitModel(m,room,f.longestContext+256).files.find(x=>x.file===f.file).verdict,f.verdict);
 }}
});
test('a file under four bits is suggested only when nothing better fits',()=>{
 const room=gb=>({fast:gb,spare:0}),lfm=fitModel(byId('lfm2.5-24b-a2b'),room(12),8192).best;
 assert.deepEqual([lfm.file,lfm.verdict],['UD-Q3_K_XL','tight']);
 for(const m of models)for(let gb=4;gb<=64;gb+=.5){const {best,files}=fitModel(m,room(gb),8192);if(!best||quantBits(best.file)>=4)continue;
  assert.equal(files.filter(f=>f.longestContext&&quantBits(f.file)>quantBits(best.file)).length,0,m.id+' '+gb)}
});
test('tight and low-bit answers say so',async()=>{
 const r=await runTool('local-llm-hardware',{model:'gpt-oss-20b',context:8192,available:11.84});
 assert.equal(r.verdict,'tight');assert.ok(r.longestContextTokens>=8192);assert.match(r.warnings.join(' '),/less than 1 GiB/);
 const low=await runTool('local-llm-hardware',{model:'qwen3.8-27b',context:8192,available:13});assert.match(low.warnings.join(' '),/only 2 bits/);
 assert.equal(Object.hasOwn(definitions(catalog).find(t=>t.name==='local-llm-hardware').inputSchema.properties.reserveGiB,'default'),false);
});
test('the shared tool answers for a listed model and keeps the formula for others',async()=>{
 const r=await runTool('local-llm-hardware',{model:'gemma-4-12b',context:8192,available:12});
 assert.equal(r.fitsEstimate,true);assert.equal(r.bestFile,'Q6_K');assert.match(r.source,/huggingface\.co\/unsloth\/gemma-4-12b-it-GGUF\/tree\/[0-9a-f]{12}$/);
 const long=await runTool('local-llm-hardware',{model:'qwen3-8b',context:1000000,available:64});
 assert.equal(long.contextTokens,40960);assert.match(long.warnings[0],/at most 40960/);
 const formula=await runTool('local-llm-hardware',{model:'',params:8,bits:4,layers:32,kvHeads:8,headDim:128,context:8192,batch:1,kvBits:16,overhead:20,available:16});
 assert.equal(formula.kvCacheGiB,1);
 for(const bad of [{model:'nope',context:1,available:1},{model:'qwen3-8b',available:1},{model:'qwen3-8b',context:1.5,available:1},{model:'qwen3-8b',context:1024,available:-1},{model:'qwen3-8b',context:1024,available:8,kvBits:4},{model:'qwen3-8b',context:1024,available:8,batch:2}])await assert.rejects(()=>runTool('local-llm-hardware',bad));
 await assert.rejects(()=>runTool('local-llm-hardware',{context:8192,available:16}),/params: /);
});
test('optional arguments are still checked by type',async()=>{
 const handle=createSession(catalog,runTool);
 await handle({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'t',version:'1'}}});await handle({jsonrpc:'2.0',method:'notifications/initialized'});
 const call=async args=>(await handle({jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'local-llm-hardware',arguments:args}})).result;
 assert.equal((await call({model:'qwen3-8b',context:8192,available:12})).isError,false);
 for(const extra of [{reserveGiB:'2'},{model:5},{model:'nope'}])assert.equal((await call({model:'qwen3-8b',context:8192,available:12,...extra})).isError,true);
});
test('agents see the model list and need only context and memory',()=>{
 const schema=definitions(catalog).find(t=>t.name==='local-llm-hardware').inputSchema;
 assert.deepEqual(schema.required,['context','available']);
 assert.deepEqual(schema.properties.model.enum,['',...models.map(m=>m.id)]);
});
