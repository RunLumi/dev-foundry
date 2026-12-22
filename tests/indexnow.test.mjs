import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {KEY,KEY_URL,announce,changedUrls,deliver,pageHashes,readAccepted} from '../scripts/indexnow.mjs';

const base='https://runlumi.app/dev-tools/';
const quiet={attempts:3,delayMs:0,log(){}};

async function site(t,pages){
 const root=await mkdtemp(join(tmpdir(),'indexnow-'));t.after(()=>rm(root,{recursive:true}));
 for(const [path,html] of Object.entries(pages)){await mkdir(join(root,path),{recursive:true});await writeFile(join(root,path,'index.html'),html)}
 await writeFile(join(root,'sitemap.xml'),Object.keys(pages).map(p=>'<url><loc>'+base+p+'</loc></url>').join(''));
 return {dist:pathToFileURL(root+'/'),state:join(root,'accepted.json'),root};
}
function server(...statuses){
 const posts=[];
 const request=async(url,init)=>{
  if(init?.method!=='POST'){assert.equal(url,KEY_URL);return new Response(KEY)}
  posts.push(JSON.parse(init.body));return new Response('reason',{status:statuses[Math.min(posts.length,statuses.length)-1]});
 };
 return {posts,request};
}

test('the key is valid and its folder covers every /dev-tools/ page',()=>{
 assert.match(KEY,/^[0-9a-f]{32}$/);
 assert.equal(KEY_URL,base+KEY+'.txt');
});

test('new, edited and removed pages count as changed',()=>{
 assert.deepEqual(changedUrls({a:'1',b:'2',c:'3'},{a:'1',b:'old',gone:'4'}),['b','c','gone']);
 assert.deepEqual(changedUrls({a:'1'},{a:'1'}),[]);
});

test('hashes each sitemap page and refuses an empty sitemap or a foreign URL',async t=>{
 const {dist,root}=await site(t,{'':'home','json-diff/':'diff'});
 const pages=await pageHashes(dist);
 assert.deepEqual(Object.keys(pages),[base,base+'json-diff/']);
 assert.notEqual(pages[base],pages[base+'json-diff/']);
 for(const xml of ['','<loc>https://runlumi.app/apps/</loc>']){await writeFile(join(root,'sitemap.xml'),xml);await assert.rejects(pageHashes(dist),/sitemap/i)}
});

test('sends every page once, then only what changed',async t=>{
 const {dist,state,root}=await site(t,{'':'home','json-diff/':'diff'});
 const {posts,request}=server(200);
 await announce({dist,state,request,...quiet});
 assert.deepEqual(posts,[{host:'runlumi.app',key:KEY,keyLocation:KEY_URL,urlList:[base,base+'json-diff/']}]);
 await announce({dist,state,request,...quiet});
 assert.equal(posts.length,1);
 await writeFile(join(root,'json-diff/index.html'),'edited');
 await announce({dist,state,request,...quiet});
 assert.deepEqual(posts[1].urlList,[base+'json-diff/']);
});

test('a refused page stays unsent until a later deploy gets it accepted',async t=>{
 const {dist,state}=await site(t,{'':'home'});
 await assert.rejects(announce({dist,state,request:server(403).request,...quiet}),/answered 403/);
 assert.deepEqual(await readAccepted(state),{});
 const later=server(202);
 await announce({dist,state,request:later.request,...quiet});
 assert.deepEqual(later.posts[0].urlList,[base]);
});

test('nothing is sent while the key file is not live',async t=>{
 const {dist,state}=await site(t,{'':'home'});
 const request=async(url,init)=>{assert.notEqual(init?.method,'POST');return new Response('Not found',{status:404})};
 await assert.rejects(announce({dist,state,request,...quiet}),/not live/);
});

test('retries a refused key, a server error and a lost connection, but no other answer',async()=>{
 const run=async answers=>{let calls=0;const post=async()=>{const a=answers[calls++];if(a instanceof Error)throw a;return new Response('reason',{status:a})};
  try{return {status:await deliver(post,3,0),calls}}catch(error){return {error:error.message,calls}}};
 assert.deepEqual(await run([403,503,202]),{status:202,calls:3});
 assert.deepEqual(await run([Error('reset'),200]),{status:200,calls:2});
 assert.deepEqual(await run([403,403,403]),{error:'IndexNow answered 403: reason',calls:3});
 for(const status of [400,422,429])assert.deepEqual(await run([status,200]),{error:'IndexNow answered '+status+': reason',calls:1});
});

test('a missing or broken record counts as nothing accepted yet',async t=>{
 const {state}=await site(t,{'':'home'});
 assert.deepEqual(await readAccepted(state),{});
 for(const broken of ['','[]','null','{"a":1}']){await writeFile(state,broken);assert.deepEqual(await readAccepted(state),{},broken)}
});

test('the workflow tells IndexNow only after a deploy, and keeps the record between runs',async()=>{
 const workflow=await readFile(new URL('../.github/workflows/ci.yml',import.meta.url),'utf8');
 const job=workflow.split(/\n {2}indexnow:\n/)[1];
 assert.ok(job,'indexnow job');
 assert.match(job,/^ {4}needs: deploy$/m);
 const order=['actions/cache/restore@','scripts/indexnow.mjs','actions/cache/save@'].map(text=>job.indexOf(text));
 assert.ok(order[0]>0&&order[0]<order[1]&&order[1]<order[2],String(order));
 const [restore,save]=[job.slice(order[0],order[1]),job.slice(order[2])];
 const field=(text,name)=>text.match(new RegExp('^ +'+name+': (.+)$','m'))?.[1];
 assert.ok(field(save,'path'));assert.equal(field(save,'path'),field(restore,'path'));
 assert.ok(field(save,'key').startsWith(field(restore,'restore-keys')));
});
