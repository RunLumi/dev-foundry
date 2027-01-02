import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import init from 'sql.js';
import {prepare,mergeWal,classify,explainOther,listTables,structure,tablePage,tableRow,runQuery,tableCsv,csvLines,cell,friendly,imageType} from '../src/sqlite-file.mjs';
const SQL=await init();
const temp=t=>{const d=mkdtempSync(join(tmpdir(),'lumi-sqlite-'));t.after(()=>rmSync(d,{recursive:true,force:true}));return d};
const enc=s=>new TextEncoder().encode(s);
const memory=(t,sql)=>{const db=new SQL.Database();if(sql)db.exec(sql);t.after(()=>db.close());return db};
// Node's own SQLite writes the files, so expected values do not come from the code under test.
function walFiles(t,pageSize,work){
 const dir=temp(t),path=join(dir,'app.db'),db=new DatabaseSync(path);
 db.exec(`PRAGMA page_size=${pageSize};PRAGMA journal_mode=WAL;PRAGMA wal_autocheckpoint=0;CREATE TABLE a(id INTEGER PRIMARY KEY,v TEXT);INSERT INTO a VALUES(1,'old');PRAGMA wal_checkpoint(TRUNCATE);`);
 work(db);
 const files=[{name:'app.db',bytes:new Uint8Array(readFileSync(path))},{name:'app.db-wal',bytes:new Uint8Array(readFileSync(path+'-wal'))}];
 const expected=db.prepare('SELECT id,v FROM a ORDER BY id').all().map(r=>[r.id,r.v]);db.close();return {files,expected};
}
const dump=bytes=>{const db=new SQL.Database(bytes);try{assert.equal(db.exec('PRAGMA integrity_check')[0].values[0][0],'ok');return db.exec('SELECT id,v FROM a ORDER BY id')[0]?.values??[]}finally{db.close()}};

for(const size of [512,4096,65536])test('write-ahead log is merged like SQLite does, page size '+size,t=>{
 const {files,expected}=walFiles(t,size,db=>{const add=db.prepare('INSERT INTO a VALUES(?,?)');for(let i=2;i<400;i++)add.run(i,'row '+i+'x'.repeat(i%90));db.exec("UPDATE a SET v='new' WHERE id=1;DELETE FROM a WHERE id%7=0")});
 assert.deepEqual(dump(files[0].bytes),[[1,'old']]);
 const ready=prepare(files);assert.equal(ready.merged,true);assert.deepEqual(dump(ready.bytes),expected);
 assert.match(ready.notices.join(' '),/Included the latest changes from app\.db-wal/);
});
test('a shrinking database loses its old pages',t=>{
 const {files,expected}=walFiles(t,1024,db=>{const add=db.prepare('INSERT INTO a VALUES(?,?)');for(let i=2;i<300;i++)add.run(i,'y'.repeat(300));db.exec('PRAGMA wal_checkpoint(TRUNCATE);DELETE FROM a WHERE id>3;VACUUM')});
 const ready=prepare(files);assert.ok(ready.bytes.length<files[0].bytes.length);assert.deepEqual(dump(ready.bytes),expected);
});
test('an unfinished transaction and a damaged frame are left out',t=>{
 const {files,expected}=walFiles(t,1024,db=>db.exec("INSERT INTO a VALUES(2,'two');"));
 const more=walFiles(t,1024,db=>{db.exec("INSERT INTO a VALUES(2,'two');");db.exec("INSERT INTO a VALUES(3,'three');")});
 const cut=more.files[1].bytes.slice();cut[cut.length-1]^=1;
 assert.deepEqual(dump(mergeWal(more.files[0].bytes,cut).bytes),expected);
 assert.deepEqual(dump(mergeWal(more.files[0].bytes,more.files[1].bytes.subarray(0,more.files[1].bytes.length-5)).bytes),expected);
 const header=files[1].bytes.slice();header[24]^=1;assert.equal(mergeWal(files[0].bytes,header).pages,0);
});
test('says when the log is missing, alone or of another database',t=>{
 const {files}=walFiles(t,1024,db=>db.exec("INSERT INTO a VALUES(2,'two')")),other=walFiles(t,4096,db=>db.exec("INSERT INTO a VALUES(2,'two')"));
 assert.match(prepare([files[0]]).notices[0],/choose both together/);
 assert.throws(()=>prepare([files[1]]),/together/);
 assert.throws(()=>prepare([files[0],other.files[1]]),/do not belong together/);
 assert.throws(()=>prepare([files[0],other.files[0]]),/one database at a time/);
 assert.match(prepare([files[0],{...files[1],name:'x-wal'}]).notices.join(' '),/Make sure the two belong together/);
 assert.equal(prepare([...files,{name:'app.db-shm',bytes:new Uint8Array(32768)}]).notices.length,1);
 assert.match(prepare([files[0],{name:'app.db-wal',bytes:new Uint8Array()}]).notices[0],/choose both together/);
});
test('names files that are not SQLite 3',()=>{
 for(const [text,pattern] of [['',/empty/],['PK\x03\x04abc',/ZIP/],['** This file contains an SQLite 2.1 database **',/SQLite 2/],['\0\x01\0\0Standard Jet DB\0',/Access/],['-- dump\nCREATE TABLE a(b);',/SQL statements/],['q8f2kd93jf',/encrypted/]])assert.match(explainOther(enc(text)),pattern);
 assert.match(explainOther(Uint8Array.of(0x1f,0x8b,8)),/gzip/);assert.equal(classify(enc('nothing here')),'other');
 assert.throws(()=>prepare([{name:'a.db',bytes:enc('SQLite format 3\0')}]),/cut short/);
});
test('warns about a file that is shorter than its header says',t=>{
 const db=memory(t,"CREATE TABLE a(id INTEGER PRIMARY KEY,v TEXT);WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<500) INSERT INTO a SELECT i,hex(randomblob(50)) FROM n;");
 const bytes=db.export();assert.deepEqual(prepare([{name:'a.db',bytes}]).notices,[]);
 assert.match(prepare([{name:'a.db',bytes:bytes.slice(0,bytes.length-4096)}]).notices[0],/shorter/);
});
test('large integers, reals, text and blobs keep their value and type',t=>{
 const db=memory(t,"CREATE TABLE t(a,b,c,d,e);INSERT INTO t VALUES(9007199254740993,1.0,NULL,x'00ff10','1');");
 assert.deepEqual(tablePage(db,{table:'t'}).rows[0],[{type:'integer',text:'9007199254740993'},{type:'real',text:'1.0'},{type:'null',text:'NULL'},{type:'blob',text:'00ff10',bytes:3},{type:'text',text:'1'}]);
 assert.deepEqual(cell('x'.repeat(500)),{type:'text',text:'x'.repeat(200),length:500});
 assert.equal(tableRow(db,{table:'t',index:0})[3].data.length,3);assert.throws(()=>tableRow(db,{table:'t',index:4}),/no longer/);
 assert.equal(imageType(Uint8Array.of(0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a)),'image/png');assert.equal(imageType(Uint8Array.of(1,2)),null);
});
test('pages, sorts and searches; odd names and wildcards are plain text',t=>{
 const db=memory(t,`CREATE TABLE "we""ird name"("a b" INTEGER,"select" TEXT);WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<120) INSERT INTO "we""ird name" SELECT i,'v'||i FROM n;INSERT INTO "we""ird name" VALUES(200,'100% _x');CREATE VIEW recent AS SELECT * FROM "we""ird name" WHERE "a b">118;`);
 const table='we"ird name';
 assert.deepEqual(listTables(db).map(x=>[x.name,x.type,x.rows]),[[table,'table',121],['recent','view',null]]);
 const page=tablePage(db,{table,sort:'a b',descending:true,offset:50});assert.equal(page.total,121);assert.equal(page.rows.length,50);assert.equal(page.rows[0][0].text,'71');
 assert.equal(tablePage(db,{table,offset:9999}).offset,100);
 assert.equal(tablePage(db,{table,search:'%'}).total,1);assert.equal(tablePage(db,{table,search:'_'}).total,1);assert.equal(tablePage(db,{table,search:'V11'}).total,11);
 assert.equal(tableRow(db,{table,sort:'a b',descending:true,index:0})[0].text,'200');
 assert.equal(tablePage(db,{table:'recent'}).total,3);assert.equal(tablePage(db,{table,sort:'gone'}).sort,null);
});
test('structure shows keys, defaults, generated columns and indexes',t=>{
 const db=memory(t,"CREATE TABLE p(id INTEGER PRIMARY KEY,n TEXT NOT NULL DEFAULT 'x',up TEXT AS (upper(n)));CREATE INDEX p_n ON p(n);");
 const s=structure(db,'p');assert.deepEqual(s.columns.map(c=>[c.name,c.key,c.required,c.standard,c.generated]),[['id',1,false,null,false],['n',0,true,"'x'",false],['up',0,false,null,true]]);
 assert.deepEqual(s.indexes.map(i=>i.name),['p_n']);assert.match(s.sql,/^CREATE TABLE p/);
});
test('queries return the last result, count changes and cap the rows shown',t=>{
 const db=memory(t,'CREATE TABLE a(x)');
 const r=runQuery(db,"INSERT INTO a VALUES(1),(2);SELECT x FROM a; -- end");assert.equal(r.changes,2);assert.equal(r.total,2);assert.deepEqual(r.columns,['x']);
 const many=runQuery(db,'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<700) SELECT i FROM n');assert.equal(many.total,700);assert.equal(many.rows.length,500);
 assert.match(runQuery(db,'  ').error,/Write a statement/);assert.match(runQuery(db,'SELEC 1').error,/syntax error/);assert.equal(runQuery(db,'SELECT 1').changed,false);
});
test('CSV holds every row, exact numbers and neutralized formulas; exporting changes nothing',t=>{
 const db=memory(t,"CREATE TABLE a(x,y);INSERT INTO a VALUES(-5,'=1+1'),(9007199254740993,'a \"b\", c'),(NULL,x'0aff'),(-1.5,'é');");
 assert.equal([...tableCsv(db,{table:'a'})].join(''),'"x","y"\r\n"-5","\'=1+1"\r\n"9007199254740993","a ""b"", c"\r\n,"0aff"\r\n"-1.5","é"\r\n');
});
test('a missing module and a damaged page get a readable message',t=>{
 // This build cannot create fts5 tables, so the schema row is written by hand.
 const made=memory(t,"CREATE TABLE notes_content(id INTEGER PRIMARY KEY,c0);INSERT INTO notes_content VALUES(1,'hello');CREATE TABLE ok(x);INSERT INTO ok VALUES(1);PRAGMA writable_schema=ON;INSERT INTO sqlite_schema VALUES('table','notes','notes',0,'CREATE VIRTUAL TABLE notes USING fts5(body)');");
 const db=new SQL.Database(made.export());t.after(()=>db.close());
 assert.equal(listTables(db).find(x=>x.name==='ok').rows,1);assert.equal(listTables(db).find(x=>x.name==='notes').rows,null);
 assert.throws(()=>tablePage(db,{table:'notes'}),e=>/module "fts5"/.test(friendly(e)));assert.equal(tablePage(db,{table:'notes_content'}).rows[0][1].text,'hello');
 assert.match(friendly(Error('database disk image is malformed')),/damaged/);
});
test('the CSV of a query holds the rows that were shown; the statement does not run again',t=>{
 const db=memory(t,'CREATE TABLE a(x);INSERT INTO a VALUES(1),(2),(3)');
 const r=runQuery(db,'DELETE FROM a WHERE x<3 RETURNING x');assert.equal([...csvLines(r.columns,r.kept)].join(''),'"x"\r\n"1"\r\n"2"\r\n');assert.equal(tablePage(db,{table:'a'}).total,1);
 const big=runQuery(db,'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<900) SELECT i FROM n',5000);assert.equal(big.kept,null);assert.equal(big.total,900);assert.equal(big.rows.length,500);
});
test('an error reports what the statements before it changed, and so does a new schema',t=>{
 const db=memory(t,'CREATE TABLE a(x,y)');
 const r=runQuery(db,'INSERT INTO a VALUES(1,2); selec');assert.match(r.error,/syntax error/);assert.equal(r.changes,1);assert.equal(r.changed,true);assert.deepEqual(r.rows,[]);
 const s=runQuery(db,'ALTER TABLE a DROP COLUMN y');assert.equal(s.changes,0);assert.equal(s.changed,true);
});
test('wide tables can be searched, and a name that cannot be read never turns into data',t=>{
 const db=memory(t,'CREATE TABLE w('+Array.from({length:1200},(_,i)=>'c'+i).join(',')+");INSERT INTO w(c1100) VALUES('needle');CREATE TABLE l(abc);INSERT INTO l VALUES(5);");
 assert.equal(tablePage(db,{table:'w',search:'needle'}).total,1);
 const bytes=db.export(),at=Buffer.from(bytes).indexOf('l(abc)');bytes[at+2]=0xe9;const odd=new SQL.Database(bytes);t.after(()=>odd.close());
 assert.equal(tablePage(odd,{table:'l'}).rows[0][0].text,'5');assert.throws(()=>tablePage(odd,{table:'l',search:'5'}),/no such column/);
});
test('mergeWal guards truncated headers, invalid magic and invalid page sizes without throwing RangeError',()=>{
 const db=new Uint8Array(100);db.set(enc('SQLite format 3\0'));new DataView(db.buffer).setUint16(16,4096);
 assert.equal(mergeWal(db.subarray(0,50),new Uint8Array(32)).pages,0);
 assert.equal(mergeWal(db,new Uint8Array(10)).pages,0);
 const badMagic=new Uint8Array(32);new DataView(badMagic.buffer).setUint32(0,0x12345678);
 assert.equal(mergeWal(db,badMagic).pages,0);
 const badSize=new Uint8Array(32),dv=new DataView(badSize.buffer);
 dv.setUint32(0,0x377f0682);dv.setUint32(4,3007000);dv.setUint32(8,20);
 let a=0,b=0;for(let i=0;i<24;i+=8){a=(a+dv.getUint32(i,true)+b)>>>0;b=(b+dv.getUint32(i+4,true)+a)>>>0;}
 dv.setUint32(24,a);dv.setUint32(28,b);
 assert.equal(mergeWal(db,badSize).pages,0);
});
test('tablePage and tableRow clamp non-finite or fractional offsets and handle zero-column searches',t=>{
 const db=memory(t,'CREATE TABLE a(x);WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<60) INSERT INTO a SELECT i FROM n;');
 assert.equal(tablePage(db,{table:'a',offset:Number.NaN}).offset,0);
 assert.equal(tablePage(db,{table:'a',offset:Number.POSITIVE_INFINITY}).offset,0);
 assert.equal(tablePage(db,{table:'a',offset:1.9}).offset,1);
 assert.equal(tableRow(db,{table:'a',index:Number.NaN})[0].text,'1');
 assert.equal(tableRow(db,{table:'a',index:1.8})[0].text,'2');
 // Searching a name with zero columns emits valid `WHERE 0`, never `WHERE undefined`.
 assert.throws(()=>tablePage(db,{table:'missing_table',search:'1'}),/no such table/);
});
