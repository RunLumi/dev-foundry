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
test("cron-explainer honors stepped day-of-month and day-of-week fields",async()=>{
  const domStep=await runTool("cron-explainer",{"expression":"0 9 */2 * *","start":"2026-12-01T00:00:00Z","count":4});
  assert.deepEqual(domStep.occurrences.map(x=>x.utc),[
    "2026-12-01T09:00:00.000Z",
    "2026-12-03T09:00:00.000Z",
    "2026-12-05T09:00:00.000Z",
    "2026-12-07T09:00:00.000Z"
  ]);
  const bothDomStep=await runTool("cron-explainer",{"expression":"0 9 */2 * 1","start":"2026-12-11T00:00:00Z","count":4});
  assert.deepEqual(bothDomStep.occurrences.map(x=>x.utc),[
    "2026-12-11T09:00:00.000Z",
    "2026-12-13T09:00:00.000Z",
    "2026-12-14T09:00:00.000Z",
    "2026-12-15T09:00:00.000Z"
  ]);
  const bothDowStep=await runTool("cron-explainer",{"expression":"0 9 2 * */2","start":"2026-12-01T00:00:00Z","count":4});
  assert.deepEqual(bothDowStep.occurrences.map(x=>x.utc),[
    "2026-12-01T09:00:00.000Z",
    "2026-12-02T09:00:00.000Z",
    "2026-12-03T09:00:00.000Z",
    "2026-12-05T09:00:00.000Z"
  ]);
});
test("cron-explainer handles day-of-week steps, Sunday alias, bounds and invalid inputs",async()=>{
  const openStep=await runTool("cron-explainer",{"expression":"0 9 * * 1/2","start":"2026-12-06T00:00:00Z","count":4});
  assert.deepEqual(openStep.occurrences.map(x=>x.utc),[
    "2026-12-07T09:00:00.000Z",
    "2026-12-09T09:00:00.000Z",
    "2026-12-11T09:00:00.000Z",
    "2026-12-14T09:00:00.000Z"
  ]);
  const sundaySeven=await runTool("cron-explainer",{"expression":"0 9 * * 5-7","start":"2026-12-03T00:00:00Z","count":3});
  assert.deepEqual(sundaySeven.occurrences.map(x=>x.utc),[
    "2026-12-04T09:00:00.000Z",
    "2026-12-05T09:00:00.000Z",
    "2026-12-06T09:00:00.000Z"
  ]);
  const impossible=await runTool("cron-explainer",{"expression":"0 9 31 2 *","start":"2026-01-01T00:00:00Z","count":1});
  assert.equal(impossible.complete,false);
  assert.equal(impossible.occurrences.length,0);
  await assert.rejects(()=>runTool("cron-explainer",{"expression":"0 9 * * */8","start":"2026-12-01T00:00:00Z","count":1}),/Expected a number from 1 to 7/);
  await assert.rejects(()=>runTool("cron-explainer",{"expression":"0 9 * * 1/+2","start":"2026-12-01T00:00:00Z","count":1}),/Invalid step/);
  await assert.rejects(()=>runTool("cron-explainer",{"expression":"0 9 * * *","start":"2026-12-01T00:00:00","count":1}),/UTC timestamp ending Z/);
});
for (const tool of catalog) { test('example: '+tool.id, async()=>{const input=Object.fromEntries(tool.fields.map(f=>[f.key,f.value]));const result=await runTool(tool.id,input);assert.ok(result && typeof result==='object');}); }
