import {test,expect} from '@playwright/test';
import {catalog} from '../src/registry.mjs';
import {readFile} from 'node:fs/promises';
test('home search and all tool links',async({page})=>{await page.goto('/dev-tools/');await expect(page.locator('.card')).toHaveCount(catalog.length);await page.locator('#search').fill('Kafka');await expect(page.locator('.card:visible')).toHaveCount(1);await page.locator('.card:visible').click();await expect(page.getByRole('heading',{level:1})).toHaveText('Kafka Partition Calculator')});
for(const tool of catalog)test('example '+tool.id,async({page})=>{await page.goto('/dev-tools/'+tool.id+'/');await expect(page.getByRole('heading',{level:1})).toHaveText(tool.title);await page.getByRole('button',{name:tool.runLabel||'Run locally'}).click();await expect(page.locator('#status')).toContainText('Complete',{timeout:20000});await expect(page.locator('#copy')).toBeEnabled()});
test('malformed input handled without crash',async({page})=>{await page.goto('/dev-tools/json-diff/');await page.locator('#field-before').fill('{');await page.getByRole('button',{name:'Run locally'}).click();await expect(page.locator('#status')).toContainText('Error:')});
test('mobile viewport',async({page})=>{await page.setViewportSize({width:390,height:844});await page.goto('/dev-tools/');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()});

test('privacy: user input is absent from requests and URLs',async({page})=>{const marker='lumi-private-fixture-837451';const requests=[];page.on('request',r=>requests.push({url:r.url(),body:r.postData()}));await page.goto('/dev-tools/json-visualizer/');await page.locator('#field-input').fill(JSON.stringify({marker}));await page.getByRole('button',{name:'Run locally'}).click();await expect(page.locator('#status')).toContainText('Complete');expect(page.url()).not.toContain(marker);expect(requests.every(r=>!r.url.includes(marker)&&!(r.body||'').includes(marker))).toBeTruthy()});
test('SQLite returns actual data',async({page})=>{await page.goto('/dev-tools/sql-playground/');await page.locator('#field-setup').fill('CREATE TABLE t(x); INSERT INTO t VALUES (42);');await page.locator('#field-query').fill('SELECT x FROM t');await page.getByRole('button',{name:'Run locally'}).click();await expect(page.locator('#status')).toContainText('Complete',{timeout:20000});await page.getByText('Raw JSON result').click();await expect(page.locator('#output pre')).toContainText('42')});
test('no JavaScript means no submission',async({browser})=>{const ctx=await browser.newContext({javaScriptEnabled:false});const page=await ctx.newPage();await page.goto('/dev-tools/jwt-verifier/');await expect(page.getByRole('button',{name:'Run locally'})).toBeDisabled();await ctx.close()});

test('public scenario loads without custom URL inputs',async({page})=>{await page.goto('/dev-tools/distributed-system-simulator/?scenario=outage-recovery');await expect(page.locator('#field-outageDuration')).toHaveValue('10');await expect(page.locator('#share-scenario')).toBeVisible();await page.getByRole('button',{name:'Run locally'}).click();await expect(page.locator('#status')).toContainText('Complete');await expect(page.locator('#output')).toContainText('1000');await page.locator('#field-rps').fill('999');await expect(page.locator('#share-scenario')).toBeHidden();expect(page.url()).not.toContain('999')});
test('unknown scenario ignored',async({page})=>{await page.goto('/dev-tools/distributed-system-simulator/?scenario=unknown');await expect(page.locator('#share-scenario')).toBeHidden()});

test('opt-in offline pack runs tools without network',async({page,context})=>{test.setTimeout(150000);await page.goto('/dev-tools/');page.on('dialog',dialog=>dialog.accept());await page.locator('#offline-toggle').click();await expect.poll(()=>page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration('/dev-tools/');return r?.active?.state||''}),{timeout:100000}).toBe('activated');await page.reload();await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);await context.setOffline(true);await page.goto('/dev-tools/cidr-calculator/');await page.locator('#field-cidr').fill('192.168.0.13/24');await page.getByRole('button',{name:'Calculate'}).click();await expect(page.locator('#status')).toContainText('Complete');await expect(page.locator('#output')).toContainText('192.168.0.0');await context.setOffline(false)});

test('keyboard search and category filter',async({page})=>{await page.goto('/dev-tools/');await page.keyboard.press('/');await expect(page.locator('#search')).toBeFocused();await page.locator('#search').fill('cost llm');await expect(page.locator('[data-tool-id="llm-cost-calculator"]')).toBeVisible();await page.locator('#category-filter').selectOption('Verify');await expect(page.locator('#no-results')).toBeVisible();await page.locator('#search').press('Escape');await expect(page.locator('#category-filter')).toHaveValue('')});
test('pin preferences contain only tool slugs',async({page})=>{await page.goto('/dev-tools/cidr-calculator/');await page.locator('#field-cidr').fill('10.123.45.0/24');await page.locator('#pin-tool').click();await expect(page.locator('#pin-tool')).toHaveAttribute('aria-pressed','true');expect(await page.evaluate(()=>localStorage.getItem('lumi-dev:pinned-slugs:v1'))).toBe('["cidr-calculator"]');await page.goto('/dev-tools/');await expect(page.locator('#pinned-list')).toContainText('Subnet Calculator');await page.locator('#pinned-list a').click();await page.locator('#pin-tool').click();await expect(page.locator('#pin-tool')).toHaveAttribute('aria-pressed','false')});

test('local file import and keyboard run keep input private',async({page})=>{const requests=[];page.on('request',r=>requests.push(r.url()+(r.postData()||'')));await page.goto('/dev-tools/json-diff/');await page.locator('[data-import-field="before"]').setInputFiles({name:'before.json',mimeType:'application/json',buffer:Buffer.from('{"private-fixture":1}')});await expect(page.locator('#field-before')).toHaveValue('{"private-fixture":1}');await page.locator('#field-after').fill('{"private-fixture":2}');await page.locator('#field-after').press('Control+Enter');await expect(page.locator('#status')).toContainText('Complete');await expect(page.locator('#download-patch')).toBeVisible();await page.locator('#field-after').fill('{}');await expect(page.locator('#download-patch')).toBeHidden();await expect(page.locator('#copy')).toBeDisabled();expect(requests.every(r=>!r.includes('private-fixture'))).toBeTruthy()});
test('OpenAPI YAML compares files in browser',async({page})=>{await page.goto('/dev-tools/api-compatibility/');await page.locator('#field-before').fill('openapi: 3.0.3\npaths:\n  /users:\n    get:\n      responses:\n        "200":\n          description: OK\n');await page.locator('#field-after').fill('openapi: 3.0.3\npaths: {}\n');await page.getByRole('button',{name:'Run locally'}).click();await expect(page.locator('#status')).toContainText('Complete',{timeout:20000});await expect(page.locator('#output')).toContainText('Operation removed')});

test('global launcher finds developer intent from any tool',async({page})=>{const requests=[];page.on('request',r=>requests.push(r.url()));await page.goto('/dev-tools/json-patch/');await page.locator('#launcher-open').click();await expect(page.locator('#tool-launcher')).toBeVisible();await expect(page.locator('#launcher-results a').first()).toBeVisible();await page.locator('#tool-launcher input').fill('gpu vram');await expect(page.locator('#launcher-results a').first()).toContainText('Can I Run This LLM');await page.locator('#tool-launcher input').press('Enter');await expect(page).toHaveURL(/\/dev-tools\/local-llm-hardware\/$/);expect(requests.every(url=>!url.includes('gpu%20vram'))).toBeTruthy()});

test('task-oriented discovery connects real workflow steps',async({page})=>{await page.goto('/dev-tools/');await page.getByRole('link',{name:/Debug JSON and data/}).click();await expect(page).toHaveURL(/\/dev-tools\/workflows\/#json-data$/);const workflow=page.locator('#json-data');await expect(workflow.getByRole('link',{name:'JSON Diff & Patch Generator'})).toBeVisible();await workflow.getByRole('link',{name:'JSON Diff & Patch Generator'}).click();await expect(page).toHaveURL(/\/dev-tools\/json-diff\/$/);await expect(page.locator('.workflow-membership')).toContainText('Debug JSON and data');await page.getByRole('button',{name:'Run locally'}).click();await expect(page.locator('#status')).toContainText('Complete');await expect(page.locator('#download-patch')).toBeVisible()});

test('network report surfaces uncertainty and exports full CSV locally',async({page})=>{
 await page.goto('/dev-tools/har-analyzer/');
 const capture={log:{version:'1.2',entries:[{time:100,startedDateTime:'2026-01-01T00:00:00Z',request:{method:'GET',url:'https://example.com/private?token=TEST_PRIVATE'},response:{status:500,headersSize:-1,bodySize:-1},timings:{wait:90}}]}};
 await page.locator('#field-har').fill(JSON.stringify(capture));
 await page.getByRole('button',{name:'Run locally'}).click();
 await expect(page.locator('#status')).toContainText('Complete');
 await expect(page.locator('.result-notice')).toContainText('Incomplete response-size coverage');
 const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download origins CSV',exact:true}).click()]);
 expect(file.suggestedFilename()).toBe('har-analyzer-origins.csv');
 expect(await page.locator('#output').textContent()).not.toContain('TEST_PRIVATE');
});
test('editing invalidates report CSV and other exports',async({page})=>{
 await page.goto('/dev-tools/json-diff/');await page.getByRole('button',{name:'Run locally'}).click();await expect(page.locator('#status')).toContainText('Complete');await expect(page.getByRole('button',{name:'Download changes CSV',exact:true})).toBeVisible();
 await page.locator('#field-after').fill('{}');await expect(page.getByRole('button',{name:'Download changes CSV',exact:true})).toHaveCount(0);await expect(page.locator('#download')).toBeDisabled();
});

for(const width of [320,1280])test('footer links the other RunLumi sections at '+width+' px',async({page})=>{
 await page.setViewportSize({width,height:844});await page.goto('/dev-tools/json-diff/');
 const links=page.getByRole('navigation',{name:'More from RunLumi'}).getByRole('link');
 await expect(links).toHaveText(['Agent skills','Mac apps','Windows apps','iPhone and Android apps','Mobile games','Browser games']);
 for(const link of await links.all())expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});

for(const width of [320,1280])test('cron page explains a listed schedule at '+width+' px',async({page})=>{
 await page.setViewportSize({width,height:844});await page.goto('/dev-tools/cron-explainer/');
 await page.getByRole('button',{name:'Explain 0 9 * * 1-5, Every weekday at 09:00'}).click();
 await expect(page.locator('.result-meaning')).toHaveText('At 09:00, Monday to Friday.');
 await expect(page.getByLabel('Cron expression')).toHaveValue('0 9 * * 1-5');await expect(page.locator('#result-title')).toBeFocused();await expect(page.locator('.result-meaning')).toBeInViewport();
 await expect(page.locator('#output tbody tr')).toHaveCount(10);
 expect(Date.parse(await page.locator('#output tbody td').first().textContent())).toBeGreaterThan(Date.now());
 await page.getByLabel('Cron expression').fill('* 5 * * *');await page.getByRole('button',{name:'Run locally'}).click();
 await expect(page.locator('.result-notice')).toContainText('60 times');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});
test('cron schedules are readable without JavaScript',async({browser})=>{const ctx=await browser.newContext({javaScriptEnabled:false});const page=await ctx.newPage();await page.goto('/dev-tools/cron-explainer/');await expect(page.locator('[data-cron="*/5 * * * *"]')).toBeVisible();await ctx.close()});
for(const width of [320,1280])test('OpenAPI example and rules at '+width+' px',async({page})=>{
 await page.setViewportSize({width,height:844});await page.goto('/dev-tools/api-compatibility/');
 await expect(page.locator('h1')).toHaveText('OpenAPI & Swagger Diff: Find Breaking Changes');
 await page.getByRole('button',{name:'Run locally'}).click();
 await expect(page.locator('#status')).toContainText('Complete',{timeout:20000});
 const rows=page.locator('#output tbody tr');await expect(rows).toHaveCount(6);
 await expect(rows.first()).toContainText('breaking');await expect(rows.last()).toContainText('addition');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 for(const cell of await page.locator('.rule-table th, .rule-table td').all())expect(await cell.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
});
test('OpenAPI rules are readable without JavaScript',async({browser})=>{const ctx=await browser.newContext({javaScriptEnabled:false});const page=await ctx.newPage();await page.goto('/dev-tools/api-compatibility/');await expect(page.locator('.rule-table')).toHaveCount(3);await expect(page.getByRole('row',{name:/Required property becomes optional Safe Breaking/})).toBeVisible();await ctx.close()});
test('two Swagger 2.0 files are compared in the browser',async({page})=>{
 const spec=type=>'swagger: "2.0"\nproduces: [application/json]\npaths:\n  /users:\n    get:\n      responses:\n        "200":\n          description: OK\n          schema:\n            type: '+type+'\n';
 await page.goto('/dev-tools/api-compatibility/');
 await page.locator('#field-before').fill(spec('string'));await page.locator('#field-after').fill(spec('integer'));
 await page.getByRole('button',{name:'Run locally'}).click();
 await expect(page.locator('#status')).toContainText('Complete',{timeout:20000});
 await expect(page.locator('#output tbody tr')).toHaveCount(1);
 await expect(page.locator('#output tbody tr')).toContainText('Schema type changed: response/200/application/json (string → integer)');
});
for(const width of [320,1280])test('HAR viewer opens, filters, explains and cleans a file at '+width+' px',async({page})=>{
 const requests=[];page.on('request',r=>requests.push(r.url()+(r.postData()||'')));
 await page.setViewportSize({width,height:844});await page.goto('/dev-tools/har-analyzer/');
 await page.locator('#har-example').click();
 const rows=page.locator('#har-list>li');await expect(rows).toHaveCount(9);
 await expect(page.locator('#har-summary')).toContainText('9');await expect(page.locator('#har-title')).toBeInViewport();
 expect(await page.locator('#har-viewer').textContent()).not.toContain('demo-secret');
 await page.locator('#har-show').selectOption('failed');await expect(rows).toHaveCount(3);
 await page.locator('#har-show').selectOption('all');await page.locator('#har-sort').selectOption('slow');
 await expect(rows.first()).toContainText('/v1/cart');
 await rows.first().getByRole('button').click();await expect(rows.first()).toContainText('Waiting for the server: 1.24 s');
 await expect(rows.first().locator('.har-detail')).toContainText('Response body');
 await page.locator('#har-reveal').check();await expect(rows.first()).toContainText('token=demo-secret-token');
 await page.locator('#har-reveal').uncheck();await expect(page.locator('#har-list')).not.toContainText('demo-secret');await expect(rows).toHaveCount(9);
 await page.locator('#har-search').fill('checkout');await expect(rows).toHaveCount(1);await expect(page.locator('#har-count')).toHaveText('1 request of 9');
 const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#har-clean').click()]);
 expect(file.suggestedFilename()).toBe('cleaned.har');const clean=await readFile(await file.path(),'utf8');
 expect(clean).not.toContain('demo-secret');expect(JSON.parse(clean).log.entries).toHaveLength(9);
 await expect(page.locator('#har-clean-status')).toContainText('6 bodies');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('#har-close').click();await expect(page.locator('#har-results')).toBeHidden();await expect(page.locator('#har-clean-status')).toBeEmpty();
 expect(requests.every(r=>!r.includes('demo-secret'))).toBe(true);
});
test('HAR viewer opens a file above 1 MB, pages the list and stays private',async({page})=>{
 const requests=[];page.on('request',r=>requests.push(r.url()+(r.postData()||'')));
 const entries=Array.from({length:250},(_,i)=>({startedDateTime:new Date(Date.UTC(2026,0,1)+i*10).toISOString(),time:20,request:{method:'GET',url:'https://example.com/item/'+i+'?key=private-fixture'},response:{status:200,content:{size:9000,mimeType:'application/json',text:'x'.repeat(9000)}},timings:{wait:20}}));
 await page.goto('/dev-tools/har-analyzer/');
 await page.locator('#har-file').setInputFiles({name:'big.har',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({log:{version:'1.2',entries}}))});
 const rows=page.locator('#har-list>li');await expect(rows).toHaveCount(100);
 await page.locator('#har-more').click();await expect(rows).toHaveCount(200);await expect(rows.nth(100).getByRole('button')).toBeFocused();
 await page.locator('#har-more').click();await expect(rows).toHaveCount(250);await expect(page.locator('#har-more')).toBeHidden();
 await page.locator('#har-file').setInputFiles({name:'cut.har',mimeType:'application/json',buffer:Buffer.from('{"log":{"entries":[')});
 await expect(page.locator('#har-status')).toContainText('not complete JSON');await expect(page.locator('#har-results')).toBeHidden();await expect(page.locator('#har-viewer')).not.toHaveAttribute('aria-busy');
 expect(requests.every(r=>!r.includes('private-fixture'))).toBe(true);
});
test('HAR help is readable without JavaScript',async({browser})=>{const ctx=await browser.newContext({javaScriptEnabled:false});const page=await ctx.newPage();await page.goto('/dev-tools/har-analyzer/');await expect(page.getByRole('heading',{name:'How to save a HAR file'})).toBeVisible();await expect(page.locator('#har-file')).toBeDisabled();await ctx.close()});

test('model picker answers for a computer, keeps choices in the link and never sends them',async({page})=>{
 const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
 await page.goto('/dev-tools/local-llm-hardware/');
 const list=page.locator('#llm-list');
 await expect(list.locator('.llm-model')).toHaveCount(23);
 await expect(page.locator('#llm-status')).toContainText('models fit in about 12.0 GiB');
 await page.locator('#llm-computer').selectOption('mac-16gb');
 await expect(page.locator('#llm-ram-field')).toBeHidden();
 await expect(page.locator('#llm-status')).toContainText('11.8 GiB for the graphics cores');
 await page.locator('#llm-computer').selectOption('gpu-24gb');
 await page.locator('#llm-model').selectOption('qwen3.8-27b');
 await expect(list.locator('.llm-model')).toHaveCount(1);
 await expect(list.locator('.llm-verdict')).toHaveText('Fits');
 await expect(list.locator('.llm-best')).toContainText('UD-Q5_K_M');
 expect(page.url()).not.toContain('#');await page.locator('#llm-share').click();const url=await page.locator('#llm-share-status a').getAttribute('href');expect(url).toContain('#computer=gpu-24gb');expect(url).toContain('model=qwen3.8-27b');
 await page.goto('about:blank');await page.goto(url);
 await expect(page.locator('#llm-model')).toHaveValue('qwen3.8-27b');await expect(page.locator('#llm-computer')).toHaveValue('gpu-24gb');
 await page.goto('about:blank');await page.goto('/dev-tools/local-llm-hardware/#computer=nope&model=%3Cimg%3E&context=7');
 await expect(page.locator('#llm-computer')).toHaveValue('gpu-12gb');await expect(list.locator('.llm-model')).toHaveCount(23);
 expect(requests.some(u=>u.includes('gpu-24gb'))).toBe(false);expect(errors).toEqual([]);
});
test('model picker fits a small phone and works from the keyboard',async({page})=>{
 await page.setViewportSize({width:320,height:640});await page.goto('/dev-tools/local-llm-hardware/');
 for(const row of await page.locator('.llm-model>summary').all()){const boxes=await row.locator('strong,.llm-verdict').evaluateAll(e=>e.map(x=>x.getBoundingClientRect()).map(r=>[r.top,r.bottom,r.height]));expect(boxes[1][0]).toBeGreaterThanOrEqual(boxes[0][1]-1);expect(boxes[0][2]).toBeLessThan(40)}
 const first=page.locator('.llm-model>summary').first();await expect(first).toBeVisible();
 await first.focus();await page.keyboard.press('Enter');await expect(page.locator('.llm-model').first().locator('table')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
 await expect(page.locator('#tool-form')).not.toContainText('Listed model id');
});
for(const width of [320,1280])test('Compose page finds, points to and clears mistakes at '+width+' px',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width,height:844});await page.goto('/dev-tools/docker-compose-visualizer/');
 await page.getByRole('button',{name:'Check the file'}).click();
 const output=page.locator('#output'),list=page.locator('.compose-findings>li');
 await expect(output).toContainText('3 errors. Docker Compose would refuse this file.');await expect(list).toHaveCount(5);
 await expect(page.getByText('3 errors.')).toBeInViewport();
 await expect(output).toContainText('DB_PASSWORD (line 11)');await expect(output.locator('ol').last().locator('li')).toHaveText(['db','api','web']);
 await list.nth(2).getByRole('button',{name:'Go to line 20'}).click();
 const editor=page.getByRole('textbox',{name:'Compose file (YAML or JSON)'});await expect(editor).toBeFocused();await expect(editor).toBeInViewport();
 expect(await editor.evaluate(e=>e.value.slice(e.selectionStart,e.selectionEnd))).toBe('      - dbdata:/var/lib/postgresql');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
 await editor.fill('services:\n  web:\n    image: <img src=x onerror=alert(1)>\n    networks: ["<b>x</b>"]\n');await page.keyboard.press('ControlOrMeta+Enter');
 await expect(list).toHaveCount(1);await expect(list).toContainText('<b>x</b>');await expect(output.locator('img,b')).toHaveCount(0);
 await editor.fill('services:\n  web:\n    image: nginx\n');await page.keyboard.press('ControlOrMeta+Enter');
 await expect(output).toContainText('No errors found.');await expect(list).toHaveCount(0);expect(errors).toEqual([]);
});
test('Compose messages are readable without JavaScript',async({browser})=>{const ctx=await browser.newContext({javaScriptEnabled:false});const page=await ctx.newPage();await page.goto('/dev-tools/docker-compose-visualizer/');await expect(page.locator('.compose-table tbody tr')).toHaveCount(13);await expect(page.getByText('services.web.ports must be a array')).toBeVisible();await ctx.close()});

test('reset brings the example back',async({page})=>{const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/dev-tools/timestamp-converter/');const first=page.locator('#tool-form input').first(),value=await first.inputValue();await first.fill('5');await page.getByRole('button',{name:'Reset example'}).click();await expect(first).toHaveValue(value);await expect(page.locator('#status')).toHaveText('Default example restored.');expect(errors).toEqual([])});
for(const width of [320,1280])test('YAML page checks, points to lines and converts at '+width+' px',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width,height:844});await page.goto('/dev-tools/json-yaml-converter/');
 const run=page.getByRole('button',{name:'Check and convert'}),output=page.locator('#output'),list=page.locator('.compose-findings>li'),editor=page.getByRole('textbox',{name:'YAML or JSON',exact:true}),converted=page.locator('.yaml-converted');
 await run.click();
 await expect(output).toContainText('Valid YAML. 5 things to look at.');await expect(list).toHaveCount(5);await expect(page.getByText('Valid YAML.')).toBeInViewport();
 await expect(converted).toContainText('"version": 1.1,');
 await list.filter({hasText:'comment'}).getByRole('button',{name:'Go to line 7'}).click();
 await expect(editor).toBeFocused();await expect(editor).toBeInViewport();expect(await editor.evaluate(e=>e.value.slice(e.selectionStart,e.selectionEnd))).toBe('channel: #orders');
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download JSON'}).click();const file=await download;expect(file.suggestedFilename()).toBe('converted.json');expect(JSON.parse(await readFile(await file.path(),'utf8')).branches).toHaveLength(2);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
 await editor.fill('a: 1\nb: <img src=x onerror=alert(1)>\na: 2\n');await page.keyboard.press('ControlOrMeta+Enter');
 await expect(output).toContainText('1 error. This is not valid YAML.');await expect(list).toContainText('already used on line 1');await expect(converted).toHaveCount(0);
 await editor.fill('{"a":"no","b":["<img src=x>"]}');await page.keyboard.press('ControlOrMeta+Enter');
 await expect(converted).toHaveText('a: "no"\nb:\n  - "<img src=x>"\n');await expect(output.locator('img')).toHaveCount(0);
 await editor.fill('b:   1 # keep\n');await page.getByLabel('Result',{exact:true}).selectOption('tidy-yaml');await run.click();
 await expect(converted).toHaveText('b: 1 # keep\n');await expect(output).toContainText('Tidy YAML');expect(errors).toEqual([]);
});
test('YAML messages are readable without JavaScript',async({browser})=>{const ctx=await browser.newContext({javaScriptEnabled:false});const page=await ctx.newPage();await page.goto('/dev-tools/json-yaml-converter/');await expect(page.locator('.yaml-messages tbody tr')).toHaveCount(10);await expect(page.getByText('mapping values are not allowed here')).toBeVisible();await expect(page.locator('.yaml-surprises tbody tr').first()).toContainText('false');await ctx.close()});
for(const width of [320,1280])test('JSON Schema page points to the data and to the rule at '+width+' px',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width,height:844});await page.goto('/dev-tools/json-schema-validator/');
 const run=page.getByRole('button',{name:'Check the data'}),output=page.locator('#output'),list=page.locator('.compose-findings>li'),schema=page.getByRole('textbox',{name:'Schema (JSON or YAML)',exact:true}),data=page.getByRole('textbox',{name:'Data (JSON or YAML)',exact:true});
 const selected=box=>box.evaluate(e=>e.value.slice(e.selectionStart,e.selectionEnd));
 await run.click();
 await expect(output).toContainText('The data does not fit the schema: 6 errors.');await expect(list).toHaveCount(6);await expect(page.getByText('The data does not fit the schema')).toBeInViewport();
 const status=list.filter({hasText:'"status"'});await status.getByRole('button',{name:'Go to line 5 of the data'}).click();
 await expect(data).toBeFocused();await expect(data).toBeInViewport();expect(await selected(data)).toBe('  "status": "Paid",');
 await status.getByRole('button',{name:'Go to the rule in line 15 of the schema'}).click();await expect(schema).toBeFocused();expect(await selected(schema)).toContain('"enum"');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
 await schema.fill('type: object\nproperties:\n  <img src=x onerror=alert(1)>: {type: string}\n  port: {type: integer}\n');await data.fill('<img src=x onerror=alert(1)>: 5\nport: 80\n');await page.keyboard.press('ControlOrMeta+Enter');
 await expect(output).toContainText('1 error.');await expect(output.locator('img')).toHaveCount(0);
 await data.fill('port: 80\n');await page.keyboard.press('ControlOrMeta+Enter');await expect(output).toContainText('The data fits the schema.');
 await schema.fill('{"type":"strng"}');await page.keyboard.press('ControlOrMeta+Enter');await expect(output).toContainText('The data was not checked yet.');await expect(list).toContainText('Write "string".');
 await schema.fill('{"items":[{"type":"string"}]}');await data.fill('[1]');await page.getByLabel('Draft',{exact:true}).selectOption('2020-12');await run.click();await expect(list).toContainText('prefixItems');
 await page.getByLabel('Draft',{exact:true}).selectOption('draft-07');await run.click();await expect(output).toContainText('as you chose');await expect(list).toContainText('must be text');expect(errors).toEqual([]);
});
test('JSON Schema messages are readable without JavaScript',async({browser})=>{const ctx=await browser.newContext({javaScriptEnabled:false});const page=await ctx.newPage();await page.goto('/dev-tools/json-schema-validator/');await expect(page.locator('.yaml-messages tbody tr')).toHaveCount(9);await expect(page.getByText('must NOT have additional properties')).toBeVisible();await ctx.close()});
