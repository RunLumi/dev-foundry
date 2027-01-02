import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {parseHar,listRequests,requestDetail,cleanHar,maskUrl,summarize,looksSecret} from '../src/har-file.mjs';
import {exampleHar} from '../src/har-example.mjs';

const entry=(over={})=>({startedDateTime:'2026-01-01T00:00:00.000Z',time:100,request:{method:'GET',url:'https://example.com/a?token=SECRET1',httpVersion:'h2',headers:[],queryString:[],cookies:[],headersSize:-1,bodySize:0},response:{status:200,statusText:'OK',httpVersion:'h2',headers:[],cookies:[],content:{size:10,mimeType:'text/html'},redirectURL:'',headersSize:-1,bodySize:-1,_transferSize:321},cache:{},timings:{blocked:10,dns:-1,connect:20,ssl:15,send:1,wait:50,receive:19},...over});
const har=(entries,more={})=>({log:{version:'1.2',creator:{name:'WebInspector',version:'537.36'},pages:[],entries,...more}});

test('broken, foreign and oversized files get a clear message',()=>{
 assert.throws(()=>parseHar(''),/empty/i);
 assert.throws(()=>parseHar('{"log":{"entries":['),/cut off|not complete/i);
 assert.throws(()=>parseHar('{"a":1}'),/not a HAR/i);
 assert.throws(()=>parseHar(JSON.stringify(har(Array(50001).fill(null)))),/50,000/);
 assert.equal(parseHar('\uFEFF'+JSON.stringify(har([entry()]))).log.entries.length,1);
});

test('rows keep the order, sizes, phases and offsets of the file',()=>{
 const rows=listRequests(har([entry(),entry({startedDateTime:'2026-01-01T00:00:00.250Z',time:40,_resourceType:'xhr',response:{status:0,content:{},_transferSize:0,_error:'net::ERR_BLOCKED_BY_CLIENT'}}),null]));
 assert.equal(rows.length,2);
 assert.deepEqual(rows[0].phases,{setup:31,wait:50,receive:19}); // blocked 10 + connect 20 (holds TLS) + send 1
 assert.equal(rows[0].startMs,0);assert.equal(rows[1].startMs,250);
 assert.equal(rows[0].bytes,321);assert.equal(rows[0].type,'document');assert.equal(rows[1].type,'fetch');
 assert.equal(rows[1].error,'net::ERR_BLOCKED_BY_CLIENT');
 assert.equal(rows[0].path,'/a?token=REMOVED');
 assert.equal(listRequests(har([entry()]),true)[0].path,'/a?token=SECRET1');
});

test('sizes that were not recorded are unknown, not zero',()=>{
 const row=listRequests(har([entry({response:{status:200,headersSize:-1,bodySize:-1,content:{}}})]))[0];
 assert.equal(row.bytes,null);
 const s=summarize([row]);assert.equal(s.bytes,null);assert.equal(s.unknownSizes,1);
});

test('summary counts failures apart from requests without a response',()=>{
 const e=status=>entry({response:{status,content:{},_transferSize:10}});
 const s=summarize(listRequests(har([e(200),e(302),e(404),e(503),e(0)])));
 assert.deepEqual([s.requests,s.failed,s.noResponse,s.bytes],[5,2,1,50]);
 assert.equal(s.spanMs,100);
});

test('addresses lose passwords, values, fragments and token-like parts, and keep readable paths',()=>{
 assert.equal(maskUrl('https://user:pw@example.com/a/b?x=1&y=&flag#frag'),'https://example.com/a/b?x=REMOVED&y=&REMOVED#REMOVED');
 assert.equal(maskUrl('https://example.com/reset/9f8a7b6c5d4e3f2a1b0c9d8e'),'https://example.com/reset/REMOVED');
 assert.equal(maskUrl('https://example.com/u/3f2504e0-4f89-41d3-9a0c-0305e82c3301/x'),'https://example.com/u/REMOVED/x');
 assert.equal(maskUrl('https://example.com/invite/jane%40example.org'),'https://example.com/invite/REMOVED');
 assert.equal(maskUrl('https://example.com/v?eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc'),'https://example.com/v?REMOVED');
 assert.equal(maskUrl('https://example.com/blog/how-to-read-a-har-file-in-2026'),'https://example.com/blog/how-to-read-a-har-file-in-2026');
 assert.equal(maskUrl('https://example.com/assets/main.9f8a7b6c5d4e3f2a1b0c.js'),'https://example.com/assets/main.9f8a7b6c5d4e3f2a1b0c.js');
 assert.equal(maskUrl('/login?next=/admin'),'/login?next=REMOVED');
 assert.equal(maskUrl('data:text/plain;base64,U0VDUkVU'),'data:REMOVED');
 assert.equal(maskUrl('blob:https://example.com/3f2504e0-4f89-41d3-9a0c-0305e82c3301'),'blob:REMOVED');
 assert.equal(maskUrl(42),'REMOVED');
});

test('token shapes are recognised, words are not',()=>{
 // Generated shapes: prefix and mixed run, capitals and digits, mixed case without digits.
 for(const x of ['key_live_'+'a1B2'.repeat(5),'A1B2'.repeat(5),'qWxY'.repeat(8)])assert.ok(looksSecret(x),x);
 for(const x of ['internationalization','application/json','text/html; charset=utf-8','no-cache, no-store, must-revalidate','v2','2026-01-01'])assert.ok(!looksSecret(x),x);
});

test('review findings: tokens in paths, bare queries and file names do not get through',()=>{
 for(const part of ['Xk3_p9Qa-Lm2_vR7t-Bn5_wZ8c-Hd1','AbCdEfGhIjKlMnOp','a1b2c3-d4e5f6-a7b8c9-d0e1f2','41111111'+'11111111','+14155550123','jane%2540example.org','d41d8cd98f00','%7B%22a%22%3A1%7D'])assert.equal(maskUrl('https://a.com/s/'+part+'/x'),'https://a.com/s/REMOVED/x',part);
 for(const q of ['%7B%22password%22%3A%22hunter2%22%7D','token%3Dabc','Jane+Smith'])assert.equal(maskUrl('https://a.com/x?'+q),'https://a.com/x?REMOVED',q);
 assert.equal(maskUrl('https://a.com/x?a%3Dhunter=1'),'https://a.com/x?REMOVED=REMOVED');
 assert.equal(maskUrl('https://a.com/a;jsessionid=A1B2'),'https://a.com/a;REMOVED');
 assert.equal(maskUrl('https://a.com/invite/marta'),'https://a.com/invite/REMOVED');
 for(const name of ['reset/9f8a7b6c5d4e3f2a1b0c9d8e.map','session/9f8a7b6c5d4e3f2a1b0c9d8e.js','x/9f8a7b6c5d4e3f2a1b0c9d8e.js'])assert.ok(maskUrl('https://a.com/'+name).endsWith('/REMOVED'),name);
 for(const path of ['/api/v1beta1/users/1234/orders','/assets/index-BQ3k9sZa.js','/favicon-32x32.png','/npm/jquery-3.7.1.min.js','/2026/01/05/getUserByEmail','/.well-known/openid-configuration','/caf%C3%A9/men%C3%BC'])assert.equal(maskUrl('https://a.com'+path),'https://a.com'+path);
 // Fixed pseudo-random tokens. Shorter ones can look like words, and the page says that short IDs may stay.
 const kept=n=>Array.from({length:20000},(_,i)=>createHash('sha256').update(n+':'+i).digest().subarray(0,n).toString('base64url')).filter(x=>maskUrl('https://a.com/s/'+x)!=='https://a.com/s/REMOVED').length;
 assert.ok(kept(16)<20,kept(16)+' of 20000 tokens of 16 bytes were kept');assert.equal(kept(32),0);
});

test('very long texts are handled at once',()=>{
 const long='a'.repeat(1e6),start=performance.now();
 maskUrl('https://a.com/'+long+'?'+long+'='+long);looksSecret(long);maskUrl('https://a.com/'+'a/'.repeat(3e5));looksSecret('@'.repeat(1900));
 assert.ok(performance.now()-start<2000);
});

test('Playwright failures count as no response, before and after cleaning',()=>{
 const h=har([entry({response:{status:-1,content:{},_failureText:'net::ERR_CONNECTION_REFUSED'}}),entry({response:{status:-1,content:{},_failureText:'secret text'}})]);
 for(const x of [h,cleanHar(h).har]){const rows=listRequests(x);assert.equal(summarize(rows).noResponse,2);assert.deepEqual(rows.map(r=>r.error),['net::ERR_CONNECTION_REFUSED',''])}
});

test('TLS counts once, whether connect includes it or not',()=>{
 const t=(connect,ssl,time)=>entry({time,timings:{blocked:0,dns:0,connect,ssl,send:0,wait:40,receive:10}});
 const [inside,beside]=listRequests(har([t(50,30,100),t(20,30,100)]));
 assert.equal(inside.phases.setup,50);assert.equal(beside.phases.setup,50);
 assert.equal(requestDetail(har([t(50,30,100)]),0).tlsInside,true);assert.equal(requestDetail(har([t(20,30,100)]),0).tlsInside,false);
});

// Put a marker into every text of a full entry, also in fields no browser writes, and look for it in the copy.
test('the cleaned copy holds only what is on the list of kept fields',()=>{
 const M='LEAKmarker';
 const pairs=[...['Cookie','Authorization','X-Api-Key','X-Custom','ETag','Referer','Set-Cookie','Location','Content-Disposition',':path','Content-Type'].map(name=>({name,value:name==='Referer'||name==='Location'?'https://example.com/?q='+M:name==='Content-Type'?'text/html; x='+M:M,comment:M}))];
 const e={startedDateTime:'2026-01-01T00:00:00Z',time:5,pageref:M,comment:M,serverIPAddress:M,connection:M,_initiator:{url:M,stack:M},_webSocketMessages:[{data:M}],_custom:M,_resourceType:M+' x',
  request:{method:M+' ',url:'https://'+M+':'+M+'@example.com/x?a='+M+'#'+M,httpVersion:M,headers:pairs,queryString:[{name:'a',value:M}],cookies:[{name:M,value:M}],postData:{mimeType:M+' ',text:M,params:[{name:M,value:M}]},headersSize:1,bodySize:2,comment:M},
  response:{status:200,statusText:M+'<',httpVersion:M,headers:pairs,cookies:[{name:M,value:M}],content:{size:3,mimeType:M+' ',text:M,encoding:M,comment:M},redirectURL:'https://example.com/?q='+M,headersSize:1,bodySize:2,_error:M},cache:{beforeRequest:{eTag:M}},timings:{wait:5,comment:M}};
 const {har:out,removed}=cleanHar({log:{version:M,comment:M,creator:{name:M+' <',version:M+'<'},browser:{name:M,version:M},pages:[{id:M,title:M,startedDateTime:'2026-01-01T00:00:00Z',pageTimings:{onLoad:9,comment:M},comment:M}],entries:[e]},extra:M});
 assert.ok(!JSON.stringify(out).includes(M),JSON.stringify(out));
 assert.equal(out.log.entries[0].pageref,out.log.pages[0].id);
 assert.ok(out.log.entries[0].request.headers.some(h=>h.name==='Cookie'&&h.value==='REMOVED'));
 assert.equal(removed.bodies,2);assert.ok(removed.headers>=8);assert.equal(removed.cookies,2);
});

test('the cleaned copy still opens and measures the same',()=>{
 const source=parseHar(JSON.stringify(exampleHar)),out=parseHar(JSON.stringify(cleanHar(source).har));
 const pick=rows=>rows.map(({method,status,type,startMs,timeMs,bytes,phases,path,host})=>({method,status,type,startMs,timeMs,bytes,phases,path,host}));
 assert.deepEqual(pick(listRequests(out)),pick(listRequests(source)));
 for(const e of out.log.entries){for(const k of ['method','url','httpVersion','headers','queryString','cookies','headersSize','bodySize'])assert.ok(k in e.request,k);for(const k of ['status','statusText','httpVersion','headers','cookies','content','redirectURL','headersSize','bodySize'])assert.ok(k in e.response,k);assert.ok('cache' in e&&'timings' in e)}
 assert.deepEqual(JSON.stringify(cleanHar(out).har),JSON.stringify(out),'cleaning twice changes nothing');
 assert.ok(!/demo-secret/i.test(JSON.stringify(out)));assert.ok(/demo-secret/i.test(JSON.stringify(source)));
});

test('details hide values until asked, and say what is hidden',()=>{
 const h=har([entry({request:{method:'POST',url:'https://example.com/a?token=SECRET1&q=shoes',headers:[{name:'Authorization',value:'Bearer SECRET2'},{name:'Accept',value:'*/*'}],postData:{mimeType:'application/json',text:'{"p":"SECRET3"}'}}})]);
 const hidden=requestDetail(h,0),shown=requestDetail(h,0,true);
 assert.ok(!/SECRET/.test(JSON.stringify(hidden)));
 assert.equal(hidden.requestBody.length,15);assert.equal(hidden.requestHeaders[1].value,'*/*');
 assert.deepEqual(hidden.query,[{name:'token',value:'REMOVED'},{name:'q',value:'REMOVED'}]);
 for(const s of ['SECRET1','SECRET2','SECRET3'])assert.ok(JSON.stringify(shown).includes(s),s);
 assert.equal(requestDetail(h,7),null);
});

test('odd shapes do not stop a file from opening',()=>{
 const odd=har([{},{request:{},response:{}},{request:{url:5,headers:'x'},response:{status:'200',headers:[null,{name:1}]},time:-3,startedDateTime:'yesterday',timings:null},entry()]);
 const rows=listRequests(odd);assert.equal(rows.length,3);assert.equal(rows[0].status,null);assert.equal(rows[1].timeMs,null);assert.equal(rows[1].startMs,null);
 assert.equal(cleanHar(odd).removed.malformed,1);for(const r of rows)assert.ok(requestDetail(odd,r.index));
});

test('viewer and cleaner reject rolled-over ISO dates instead of shifting them forward',()=>{
 const rolled=har([entry({startedDateTime:'2026-02-30T00:00:00Z'}),entry({startedDateTime:'2026-01-01T07:00:00.29+07:00'})]);
 const rows=listRequests(rolled);
 assert.equal(rows[0].startMs,null);
 assert.equal(rows[1].startMs,0);
 const cleaned=cleanHar(rolled).har;
 assert.equal(cleaned.log.entries[0].startedDateTime,'');
 assert.equal(cleaned.log.entries[1].startedDateTime,'2026-01-01T00:00:00.290Z');
});
