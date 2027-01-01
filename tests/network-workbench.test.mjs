import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeHar,compareHar} from '../src/network-workbench.mjs';
const entry=(t,s,offset=0,h=100,b=200,url="https://example.com/api?secret=PRIVATE")=>({startedDateTime:new Date(Date.UTC(2026,0,1)+offset).toISOString(),time:t,request:{method:"GET",url,headers:[{name:"Authorization",value:"PRIVATE"}]},response:{status:s,headersSize:h,bodySize:b,content:{text:"PRIVATE"}},timings:{wait:t,ssl:-1}});
const har=entries=>({log:{version:"1.2",entries}});

test('coverage, errors, latency, concurrency and privacy',()=>{const a=analyzeHar(har([entry(100,200),entry(200,500,50),entry(300,0,100,-1,-1)]));assert.equal(a.requestCount,3);assert.equal(a.httpErrorPercent,50);assert.equal(a.statusZero,1);assert.equal(a.p50Ms,200);assert.equal(a.p95Ms,300);assert.equal(a.knownResponseBytes,600);assert.equal(a.responseSizeSamples,2);assert.equal(a.captureSpanMs,400);assert.equal(a.activeRequestTimeMs,400);assert.equal(a.peakConcurrentRequests,2);assert.ok(!JSON.stringify(a).includes('PRIVATE'))});
test('disjoint intervals and boundary',()=>{const a=analyzeHar(har([entry(100,200),entry(100,304,100),entry(50,200,300)]));assert.equal(a.captureSpanMs,350);assert.equal(a.activeRequestTimeMs,250);assert.equal(a.peakConcurrentRequests,1)});
test('invalid measurements stay unknown',()=>{const a=analyzeHar(har([null,entry(-1,700,0,-1,-1)]));assert.equal(a.excludedEntries,1);assert.equal(a.p95Ms,null);assert.equal(a.knownResponseBytes,null);assert.equal(a.httpErrorPercent,null);assert.throws(()=>analyzeHar({}));assert.throws(()=>analyzeHar(har(Array(5001).fill(null))))});
test('credentials and URL path excluded',()=>{const a=analyzeHar(har([entry(10,200,0,1,2,'https://user:password@example.com:443/private?key=SECRET')]));assert.equal(a.slowest[0].origin,'https://example.com');for(const s of ['password','/private','SECRET','Authorization'])assert.ok(!JSON.stringify(a).includes(s))});
test('comparison deltas and zero baseline',()=>{const a=compareHar({before:har([entry(100,200)]),after:har([entry(80,200)])});assert.equal(a.comparisons.find(x=>x.metric==='p95Ms').delta,-20);assert.equal(compareHar({before:har([]),after:har([entry(80,200)])}).comparisons[0].percentChange,null)});

test('rejects invalid origins, out-of-range ports and malformed hosts while normalizing valid URLs',()=>{
 const cases=[
  ['https://example.com:99999/api','Unknown'],
  ['https://example.com:65536/api','Unknown'],
  ['https://example.com:0/api','Unknown'],
  ['https://example.com:00/api','Unknown'],
  ['https://example..com/api','Unknown'],
  ['https://-bad.example/api','Unknown'],
  ['https://bad-.example/api','Unknown'],
  ['https://[::1::2]/api','Unknown'],
  ['ftp://example.com/file','Unknown'],
  ['https://example.com:0443/api','https://example.com'],
  ['http://EXAMPLE.COM:080/api','http://example.com'],
  ['http://[::1]:8080/api','http://[::1]:8080'],
  ['https://user:pass@evil@example.com:443/p?q=1 2','https://example.com'],
  ['http://localhost:3000/api','http://localhost:3000'],
 ];
 for(const [url,expected] of cases){
  const a=analyzeHar(har([entry(10,200,0,1,2,url)]));
  assert.equal(a.slowest[0].origin,expected,url);
 }
});

test('rejects rolled-over calendar dates and invalid offsets while keeping valid leap-day, offset and fractional timestamps',()=>{
 const invalid=[
  '2026-02-30T00:00:00Z',
  '2025-02-29T00:00:00Z',
  '2026-04-31T00:00:00Z',
  '2026-01-01T24:00:00Z',
  '2026-01-01T00:60:00Z',
  '2026-01-01T00:00:60Z',
  '2026-01-01T00:00:00+24:00',
  '2026-01-01T00:00:00+00:60',
  '2026-01-01T00:00:00',
  '2026-01-01T00:00:00.1234567890Z',
 ];
 for(const startedDateTime of invalid){
  const a=analyzeHar(har([{...entry(100,200),startedDateTime}]));
  assert.equal(a.intervalSamples,0,startedDateTime);
  assert.equal(a.captureSpanMs,null,startedDateTime);
  assert.ok(a.warnings.includes('Incomplete timestamp coverage.'),startedDateTime);
 }
 // Valid offset (+07:00), fractional .29 (IEEE-754 floor trap), and leap day (2028-02-29).
 const a=analyzeHar(har([
  {...entry(100,200),startedDateTime:'2028-02-29T07:00:00.29Z'},
  {...entry(50,200),startedDateTime:'2028-02-29T14:00:00.290999+07:00'},
 ]));
 assert.equal(a.intervalSamples,2);
 assert.equal(a.captureSpanMs,100);
 assert.equal(a.peakConcurrentRequests,2);
 assert.ok(!a.warnings.includes('Incomplete timestamp coverage.'));
});
