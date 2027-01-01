import {KEY} from './indexnow.mjs';
import {readFile,readdir,stat} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {catalog} from '../src/registry.mjs';
import {workflows,validateWorkflows,workflowsFor} from '../src/workflows.mjs';
validateWorkflows(catalog);
const dir=new URL('../dist/',import.meta.url),read=p=>readFile(new URL(p,dir),'utf8');
const sitemap=await read('sitemap.xml');
assert.equal(await read(KEY+'.txt'),KEY,'IndexNow key file');
const urls=new Set();
for(const t of catalog){assert.match(t.id,/^[a-z0-9-]+$/);assert.ok(!urls.has(t.id));urls.add(t.id);const html=await read(t.id+'/index.html');assert.ok(html.includes('https://runlumi.app/dev-tools/'+t.id+'/'));assert.ok(html.includes('id="run"'));assert.ok(html.includes('type="submit" disabled'));assert.ok(sitemap.includes('https://runlumi.app/dev-tools/'+t.id+'/'));assert.ok(!html.includes('http://localhost'));assert.ok(html.includes('How it works &amp; limitations')||html.includes('How it works & limitations'))}
for(const p of ['assets/ui.mjs','assets/worker.mjs','assets/har-worker.mjs','assets/sqlite-worker.mjs','assets/style.css','assets/sql-wasm-browser.wasm','catalog.json','404.html','_headers'])assert.ok((await stat(new URL(p,dir))).size>0,p);
const ui=await read('assets/ui.mjs');assert.ok(Buffer.byteLength(ui)<180000,'Main UI must stay lightweight');
const analytics=await read('assets/landing-analytics.js');assert.ok(analytics.includes('G-V8Y0WNBFML'));assert.ok(analytics.includes('location.pathname')&&!analytics.includes('location.search')&&!analytics.includes('location.hash'),'Analytics page URLs omit query and fragment values');assert.ok(analytics.includes('globalPrivacyControl === true')&&analytics.includes("navigator.doNotTrack === '1'")&&analytics.includes("window.doNotTrack === '1'"),'Analytics honors Global Privacy Control and Do Not Track');assert.ok(analytics.includes('allow_google_signals: false')&&analytics.includes('allow_ad_personalization_signals: false'),'Analytics disables Google Signals and ad personalization');
const headers=await read('_headers'),allowed=name=>headers.match(new RegExp('Content-Security-Policy: .*?'+name+' ([^;]+)'))?.[1].split(' ')||[];
assert.ok(allowed('script-src').includes('https://www.googletagmanager.com'),'CSP allows the Google Analytics script on site routes');
for(const name of ['connect-src','img-src'])for(const host of ['https://*.google-analytics.com','https://analytics.google.com','https://*.analytics.google.com'])assert.ok(allowed(name).includes(host),name+' lets visits reach '+host);
assert.ok(!/doubleclick|google\.com\/ads|\*\.google\.com|www\.google\.com/.test(headers),'CSP keeps advertising hosts out');
for(const p of ['index.html','about/index.html','scenarios/index.html','workflows/index.html','404.html',...catalog.map(t=>t.id+'/index.html')]){const html=await read(p);assert.ok(html.includes('landing-analytics.js'),p+' loads site analytics');assert.ok(html.includes('analytics-disclosure'),p+' has the site analytics disclosure');}
console.log('Static release checks passed for '+catalog.length+' tool pages');

for(const p of ['scenarios/index.html','scenarios.json'])assert.ok((await stat(new URL(p,dir))).size>0,p);
assert.ok(sitemap.includes('https://runlumi.app/dev-tools/scenarios/'));

const manifest=JSON.parse(await read('manifest.webmanifest'));assert.equal(manifest.scope,'/dev-tools/');assert.equal(manifest.start_url,'/dev-tools/');const offline=JSON.parse(await read('offline-release.json'));assert.ok(offline.bytes>0&&offline.bytes<=60*1024*1024);for(const p of ['sw.js','icon-192.png','icon-512.png'])assert.ok((await stat(new URL(p,dir))).size>0,p);

const workflowHtml=await read('workflows/index.html');
const homeHtml=await read('index.html');
assert.ok(sitemap.includes('https://runlumi.app/dev-tools/workflows/'));
for(const w of workflows){assert.ok(workflowHtml.includes('id="'+w.id+'"'));assert.ok(homeHtml.includes('/dev-tools/workflows/#'+w.id));for(const id of [...w.steps.map(s=>s.tool),...w.supporting]){assert.ok(workflowHtml.includes('href="/dev-tools/'+id+'/"'));assert.ok((await read(id+'/index.html')).includes('/dev-tools/workflows/#'+w.id));}}
console.log('Validated '+workflows.length+' task-oriented workflows');

const sections=['/skills/','/mac-apps/','/windows/','/apps/','/games/','/webgames'];
for(const p of ['index.html','about/index.html','scenarios/index.html','workflows/index.html','404.html',...catalog.map(t=>t.id+'/index.html')]){const nav=(await read(p)).match(/<nav class="sections"[\s\S]*?<\/nav>/)?.[0]||'';assert.deepEqual([...nav.matchAll(/href="([^"]*)"/g)].map(m=>m[1]),sections,p+' links the other RunLumi sections');}

// Shared links: every page people can find has its own picture, with the size the tags promise.
const pictures=new Set();
for(const p of ['index.html','about/index.html','scenarios/index.html','workflows/index.html',...catalog.map(t=>t.id+'/index.html')]){
 const html=await read(p),picture=html.match(/<meta property="og:image" content="https:\/\/runlumi\.app\/dev-tools\/(og\/[a-z0-9-]+\.png)">/)?.[1];
 assert.ok(picture,p+' has a preview picture');assert.ok(!pictures.has(picture),picture+' is used once');pictures.add(picture);
 assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'),p+' shows it large');
 const png=await readFile(new URL(picture,dir));assert.equal(png.toString('latin1',1,4),'PNG',picture);assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1200,630],picture);assert.ok(png.length<200_000,picture+' is small enough for chat apps');
}
assert.ok(!(await read('sw.js')).includes('/og/'),'Preview pictures stay out of the offline pack');
console.log('Validated '+pictures.size+' preview pictures');
