import {test,expect} from '@playwright/test';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';import {readFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
const page_='/dev-tools/sql-playground/';
function files(){
 const dir=mkdtempSync(join(tmpdir(),'lumi-e2e-')),path=join(dir,'app.db'),db=new DatabaseSync(path);
 db.exec("PRAGMA journal_mode=WAL;PRAGMA wal_autocheckpoint=0;CREATE TABLE notes(id INTEGER PRIMARY KEY,body TEXT);INSERT INTO notes VALUES(1,'old note');PRAGMA wal_checkpoint(TRUNCATE);INSERT INTO notes VALUES(9007199254740993,'newest note');");
 const out=['','-wal'].map(x=>({name:'app.db'+x,mimeType:'application/octet-stream',buffer:readFileSync(path+x)}));db.close();rmSync(dir,{recursive:true});return out;
}
async function ready(page){await page.goto(page_);await expect(page.locator('#db-example')).toBeEnabled()}

for(const width of [320,768,1440])test('SQLite viewer: browse, sort, search and export at '+width,async({page})=>{
 const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.method()+' '+r.url()));
 await page.setViewportSize({width,height:844});await ready(page);await page.locator('#db-example').click();
 await expect(page.locator('#db-tables button')).toHaveCount(4);await expect(page.locator('#db-title')).toBeInViewport();
 await page.locator('#db-tables').getByRole('button',{name:/orders/}).click();
 const rows=page.locator('#db-grid tbody tr');await expect(rows).toHaveCount(50);await expect(page.locator('#db-count')).toHaveText('Rows 1 to 50 of 240');
 await page.locator('#db-next').click();await expect(page.locator('#db-count')).toHaveText('Rows 51 to 100 of 240');
 const id=page.locator('#db-grid thead').getByRole('button',{name:'id',exact:true});await id.click();await expect(page.locator('#db-grid th[aria-sort=ascending]')).toHaveCount(1);
 await page.locator('#db-grid th[aria-sort=ascending] button').click();await expect(rows.first().locator('td').first()).toHaveText('240');await expect(page.locator('#db-grid th[aria-sort=descending] button')).toBeFocused();
 await page.locator('#db-search').fill('2026-10-27');await expect(rows).toHaveCount(1);
 const [csv]=await Promise.all([page.waitForEvent('download'),page.locator('#db-csv').click()]);
 expect(csv.suggestedFilename()).toBe('example-orders.csv');expect((await readFile(await csv.path(),'utf8')).trim().split('\r\n')).toHaveLength(2);
 await page.locator('#db-tables').getByRole('button',{name:/products/}).click();await page.getByRole('button',{name:'Show row 1 in full'}).click();
 await expect(page.locator('#db-row img')).toBeVisible();await page.getByRole('button',{name:'Close row'}).click();await expect(page.getByRole('button',{name:'Show row 1 in full'})).toBeFocused();
 await page.locator('#db-structure summary').click();await expect(page.locator('#db-structure-body')).toContainText('CREATE TABLE products');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);expect(requests.every(r=>r.startsWith('GET ')||r.startsWith('GET blob:'))).toBe(true);
 await page.locator('#db-close').click();await expect(page.locator('#db-results')).toBeHidden();
});
test('SQLite viewer reads the -wal file and says when it is missing',async({page})=>{
 const [db,wal]=files();await ready(page);
 await page.locator('#db-file').setInputFiles([db]);await expect(page.locator('#db-notices')).toContainText('app.db-wal');await expect(page.locator('#db-grid tbody tr')).toHaveCount(1);
 await page.locator('#db-file').setInputFiles([db,wal]);await expect(page.locator('#db-grid tbody tr')).toHaveCount(2);
 await expect(page.locator('#db-grid')).toContainText('9007199254740993');await expect(page.locator('#db-notices')).toContainText('Included the latest changes');
 const [copy]=await Promise.all([page.waitForEvent('download'),page.locator('#db-copy').click()]);expect(copy.suggestedFilename()).toBe('app-copy.db');
 const saved=new DatabaseSync(await copy.path(),{readOnly:false});expect(saved.prepare('SELECT body FROM notes ORDER BY id').all().map(r=>r.body)).toEqual(['old note','newest note']);saved.close();
 await page.locator('#db-file').setInputFiles([wal]);await expect(page.locator('#db-status')).toContainText('together');await expect(page.locator('#db-results')).toBeHidden();
 await page.locator('#db-file').setInputFiles([{name:'x.db',mimeType:'application/octet-stream',buffer:Buffer.from('something else entirely')}]);await expect(page.locator('#db-status')).toContainText('encrypted');await expect(page.locator('#db-viewer')).not.toHaveAttribute('aria-busy');
});
test('SQLite viewer runs SQL, shows text as text and stops a query that never ends',async({page})=>{
 await ready(page);await page.locator('#db-example').click();await expect(page.locator('#db-results')).toBeVisible();
 const sql=page.locator('#db-sql'),said=page.locator('#db-sql-status');
 await sql.fill("CREATE TABLE \"<img src=x onerror=alert(1)>\"(a);INSERT INTO \"<img src=x onerror=alert(1)>\" VALUES('<b>hi</b>');SELECT '<b>hi</b>' AS \"<i>x</i>\"");await sql.press('ControlOrMeta+Enter');
 await expect(said).toContainText('1 row changed in this copy, not in your file');await expect(page.locator('#db-tables button')).toHaveCount(5);await expect(page.locator('#db-viewer img,#db-viewer b,#db-viewer i')).toHaveCount(0);await expect(page.locator('#db-sql-grid td')).toHaveText('<b>hi</b>');
 await sql.fill('SELEC 1');await page.locator('#db-run').click();await expect(said).toContainText('syntax error');
 await sql.fill("INSERT INTO customers(name) VALUES('Fay');selec");await page.locator('#db-run').click();await expect(said).toContainText('took effect');await expect(page.locator('#db-tables').getByRole('button',{name:/customers/})).toContainText('6');
 await page.locator('#db-tables').getByRole('button',{name:/customers/}).click();await page.locator('#db-grid thead').getByRole('button',{name:'joined'}).click();await sql.fill('ALTER TABLE customers DROP COLUMN joined');await page.locator('#db-run').click();
 await expect(page.locator('#db-grid thead th')).toHaveCount(4);await expect(page.locator('#db-grid tbody tr')).toHaveCount(6);await expect(page.locator('#db-structure-body li')).toHaveCount(3);await expect(page.locator('#db-run')).toBeFocused();
 await sql.fill('DELETE FROM customers WHERE id=6 RETURNING name');await page.locator('#db-run').click();await expect(page.locator('#db-sql-grid td')).toHaveText('Fay');
 const [csv]=await Promise.all([page.waitForEvent('download'),page.locator('#db-sql-csv').click()]);expect(await readFile(await csv.path(),'utf8')).toBe('\ufeff"name"\r\n"Fay"\r\n');
 await sql.fill('WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n) SELECT count(*) FROM n');await page.locator('#db-run').click();await expect(page.locator('#db-cancel')).toBeEnabled();
 await page.locator('#db-cancel').click();await expect(said).toContainText('Stopped');await expect(sql).toBeFocused();await expect(page.locator('#db-tables button')).toHaveCount(4);await expect(sql).toHaveValue(/RECURSIVE/);
 await sql.fill('SELECT country FROM sales_by_country');await page.locator('#db-run').click();await expect(page.locator('#db-sql-grid tbody tr')).toHaveCount(5);
});
test('SQLite help is readable without JavaScript',async({browser})=>{const ctx=await browser.newContext({javaScriptEnabled:false});const page=await ctx.newPage();await page.goto(page_);await expect(page.getByRole('heading',{name:'Why are my newest rows missing?'})).toBeVisible();await ctx.close()});
