import {readFile,readdir,stat} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {catalog} from '../src/registry.mjs';
import {workflows,validateWorkflows,workflowsFor} from '../src/workflows.mjs';
validateWorkflows(catalog);
const dir=new URL('../dist/',import.meta.url),read=p=>readFile(new URL(p,dir),'utf8');
const sitemap=await read('sitemap.xml');
const urls=new Set();
for(const t of catalog){assert.match(t.id,/^[a-z0-9-]+$/);assert.ok(!urls.has(t.id));urls.add(t.id);const html=await read(t.id+'/index.html');assert.ok(html.includes('https://runlumi.app/dev-tools/'+t.id+'/'));assert.ok(html.includes('id="run"'));assert.ok(html.includes('type="submit" disabled'));assert.ok(sitemap.includes('https://runlumi.app/dev-tools/'+t.id+'/'));assert.ok(!html.includes('http://localhost'));assert.ok(html.includes('How it works &amp; limitations')||html.includes('How it works & limitations'))}
for(const p of ['assets/ui.mjs','assets/worker.mjs','assets/style.css','assets/sql-wasm-browser.wasm','catalog.json','404.html','_headers'])assert.ok((await stat(new URL(p,dir))).size>0,p);
const ui=await read('assets/ui.mjs');assert.ok(Buffer.byteLength(ui)<180000,'Main UI must stay lightweight');
console.log('Static release checks passed for '+catalog.length+' tool pages');

for(const p of ['scenarios/index.html','scenarios.json'])assert.ok((await stat(new URL(p,dir))).size>0,p);
assert.ok(sitemap.includes('https://runlumi.app/dev-tools/scenarios/'));

const manifest=JSON.parse(await read('manifest.webmanifest'));assert.equal(manifest.scope,'/dev-tools/');assert.equal(manifest.start_url,'/dev-tools/');const offline=JSON.parse(await read('offline-release.json'));assert.ok(offline.bytes>0&&offline.bytes<=60*1024*1024);for(const p of ['sw.js','icon-192.png','icon-512.png'])assert.ok((await stat(new URL(p,dir))).size>0,p);

const workflowHtml=await read('workflows/index.html');
const homeHtml=await read('index.html');
assert.ok(sitemap.includes('https://runlumi.app/dev-tools/workflows/'));
for(const w of workflows){assert.ok(workflowHtml.includes('id="'+w.id+'"'));assert.ok(homeHtml.includes('/dev-tools/workflows/#'+w.id));for(const id of [...w.steps.map(s=>s.tool),...w.supporting]){assert.ok(workflowHtml.includes('href="/dev-tools/'+id+'/"'));assert.ok((await read(id+'/index.html')).includes('/dev-tools/workflows/#'+w.id));}}
console.log('Validated '+workflows.length+' task-oriented workflows');
