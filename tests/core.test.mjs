import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,runTool} from '../src/core.mjs';
test("api-compatibility",async()=>{const x=await runTool("api-compatibility",{"before":"{\"openapi\":\"3.0.3\",\"paths\":{\"/users\":{\"get\":{\"parameters\":[{\"in\":\"query\",\"name\":\"page\",\"required\":false,\"schema\":{\"type\":\"integer\"}}],\"responses\":{\"200\":{\"description\":\"OK\"}}}}}}","after":"{\"openapi\":\"3.0.3\",\"paths\":{\"/users\":{\"get\":{\"parameters\":[{\"in\":\"query\",\"name\":\"page\",\"required\":true,\"schema\":{\"type\":\"integer\"}}],\"responses\":{\"200\":{\"description\":\"OK\"}}}}}}"});assert.ok((x=>x.breaking===1)(x));});
test("cidr-calculator",async()=>{const x=await runTool("cidr-calculator",{"cidr":"192.168.10.23/24"});assert.ok((x=>x.network==="192.168.10.0"&&x.usableHosts===254)(x));});
test("queue-simulator",async()=>{const x=await runTool("queue-simulator",{"arrival":120,"service":100,"steps":30,"initial":0});assert.ok((x=>x.finalBacklog===600)(x));});
test("retry-simulator",async()=>{const x=await runTool("retry-simulator",{"requests":100,"failure":50,"retries":1,"capacity":1000});assert.ok((x=>x.expectedAttempts===150&&x.expectedFailures===25)(x));});
test("contrast-checker",async()=>{const x=await runTool("contrast-checker",{"foreground":"#000000","background":"#ffffff"});assert.ok((x=>x.ratio===21)(x));});
test("crdt-playground",async()=>{const x=await runTool("crdt-playground",{"a":{"a":3,"b":1},"b":{"a":2,"b":5}});assert.ok((x=>x.value===8&&x.commutative)(x));});
test("llm-cost-calculator",async()=>{const x=await runTool("llm-cost-calculator",{"input":1000000,"cached":0,"output":0,"inputPrice":2,"cachedPrice":0,"outputPrice":0,"requests":3});assert.ok((x=>x.usdPerMonth===6)(x));});
test("rate-limiter",async()=>{const x=await runTool("rate-limiter",{"arrivals":[10,2],"capacity":5,"refill":2});assert.ok((x=>x.totalRejected===5)(x));});
test("text-diff",async()=>{const x=await runTool("text-diff",{"before":"a\nb","after":"a\nc"});assert.ok((x=>x.lines.some(y=>y.change==="removed"&&y.line==="b"))(x));});
test("circuit-breaker",async()=>{const x=await runTool("circuit-breaker",{"outcomes":[false,false,true,true],"threshold":2,"cooldown":1});assert.ok((x=>x.blocked===1&&x.finalState==="closed")(x));});
test("cron-explainer",async()=>{const x=await runTool("cron-explainer",{"expression":"*/15 * * * *","start":"2026-12-14T00:00:00Z","count":2});assert.ok((x=>x.occurrences[0].utc==="2026-12-14T00:15:00.000Z")(x));});
for (const tool of catalog) { test('example: '+tool.id, async()=>{const input=Object.fromEntries(tool.fields.map(f=>[f.key,f.value]));const result=await runTool(tool.id,input);assert.ok(result && typeof result==='object');}); }
