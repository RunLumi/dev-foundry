// Reads a SQLite database file: header checks, write-ahead log, table pages, queries and exports.
// No DOM. `db` is an open sql.js database that lives in memory; the file on disk is never written.
import {csvCell} from './result-view.mjs';
export const MAX_DB_BYTES=300_000_000;
export const PAGE_ROWS=50,QUERY_ROWS=500;
const CELL_CHARS=200,DETAIL_CHARS=20_000;
const MAGIC='SQLite format 3\0';
const ascii=(bytes,from,to)=>String.fromCharCode(...bytes.subarray(from,to));
const view=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
export const quote=name=>'"'+String(name).replaceAll('"','""')+'"';
// SQLite reads an unknown "name" as text, but never a `name`: a wrong name must fail, not return data.
const ident=name=>'`'+String(name).replaceAll('`','``')+'`';
const either=terms=>!terms.length?'0':terms.length>1?'('+either(terms.slice(0,terms.length>>1))+' OR '+either(terms.slice(terms.length>>1))+')':terms[0];
const validPageSize=n=>n>=512&&n<=65536&&(n&(n-1))===0;

export function classify(bytes){
 const head=ascii(bytes,0,Math.min(bytes.length,64));
 if(head.startsWith(MAGIC))return 'database';
 if(bytes.length>=32&&[0x377f0682,0x377f0683].includes(view(bytes).getUint32(0)))return 'wal';
 if(head.startsWith('\xd9\xd5\x05\xf9\x20\xa1\x63\xd7'))return 'journal';
 return 'other';
}
// Says what a file is when it is not a SQLite 3 database.
export function explainOther(bytes){
 const head=ascii(bytes,0,Math.min(bytes.length,64));
 if(!bytes.length)return 'This file is empty.';
 if(head.startsWith('PK\x03\x04'))return 'This is a ZIP archive. Unpack it and choose the database inside.';
 if(head.startsWith('\x1f\x8b'))return 'This is a gzip file. Unpack it first.';
 if(head.startsWith('** This file contains an SQLite 2'))return 'This is a SQLite 2 database. Convert it with the old sqlite command first: only SQLite 3 is supported.';
 if(/^\0\x01\0\0Standard (Jet|ACE) DB/.test(head))return 'This is a Microsoft Access database, not SQLite.';
 if(/^\s*(--|\/\*|PRAGMA|BEGIN|CREATE|INSERT|DROP)/i.test(head))return 'This looks like a file of SQL statements, not a database. Open it under "Setup SQL" further down.';
 return 'This is not a SQLite 3 database, or it is encrypted (for example with SQLCipher). An encrypted file must be decrypted first.';
}
export function pageSize(bytes){const size=view(bytes).getUint16(16);return size===1?65536:size}

function checksum(data,from,to,little,sum){
 let [a,b]=sum;
 for(let i=from;i<to;i+=8){a=(a+data.getUint32(i,little)+b)>>>0;b=(b+data.getUint32(i+4,little)+a)>>>0}
 return [a,b];
}
// Applies the committed part of a write-ahead log, by the rules SQLite uses for recovery:
// frames count while salts and running checksums match, and only up to the last commit.
export function mergeWal(database,wal){
 const none={bytes:database,pages:0};
 if(database.length<100||wal.length<32)return none;
 const w=view(wal),magic=w.getUint32(0);
 if(magic!==0x377f0682&&magic!==0x377f0683)return none;
 const little=magic===0x377f0682;
 let sum=checksum(w,0,24,little,[0,0]);
 if(w.getUint32(4)!==3007000||sum[0]!==w.getUint32(24)||sum[1]!==w.getUint32(28))return none;
 const size=w.getUint32(8),salt=[w.getUint32(16),w.getUint32(20)];
 if(!validPageSize(size))return none;
 if(size!==pageSize(database))throw Error('The -wal file has another page size than the database, so the two do not belong together.');
 let latest=new Map(),open=new Map(),total=0;
 for(let at=32;at+24+size<=wal.length;at+=24+size){
  if(w.getUint32(at+8)!==salt[0]||w.getUint32(at+12)!==salt[1])break;
  sum=checksum(w,at,at+8,little,sum);sum=checksum(w,at+24,at+24+size,little,sum);
  if(sum[0]!==w.getUint32(at+16)||sum[1]!==w.getUint32(at+20))break;
  const page=w.getUint32(at),commit=w.getUint32(at+4);if(!page)break;
  open.set(page,at+24);
  if(commit){for(const [k,v] of open)latest.set(k,v);open=new Map();total=commit}
 }
 if(!total)return none;
 if(total*size>MAX_DB_BYTES)throw Error('With its -wal file this database is larger than 300 MB.');
 const bytes=new Uint8Array(total*size);bytes.set(database.subarray(0,Math.min(database.length,bytes.length)));
 let pages=0;
 for(const [page,from] of latest)if(page<=total){bytes.set(wal.subarray(from,from+size),(page-1)*size);pages++}
 return {bytes,pages};
}

// files: [{name,bytes}]. Returns the bytes to open and what the visitor should know about them.
export function prepare(files){
 const sorted={database:[],wal:[],journal:[],other:[]};
 for(const f of files)if(!/-shm$/i.test(f.name)&&(f.bytes.length||!/-(wal|journal)$/i.test(f.name)))sorted[classify(f.bytes)].push(f);
 const {database:[main,extra],wal:[wal,secondWal],journal,other:[unknown]}=sorted;
 if(extra||secondWal)throw Error('Choose one database at a time, with its own -wal file if there is one.');
 if(!main){
  if(wal)throw Error('This is only the write-ahead log. Choose the database and its -wal file together.');
  if(journal.length)throw Error('This is only a rollback journal. Choose the database itself.');
  throw Error(unknown?explainOther(unknown.bytes):'Choose a database file.');
 }
 const notices=[];let bytes=main.bytes,pages=0;
 if(unknown)notices.push(unknown.name+' was ignored: it is neither a database nor its log.');
 if(bytes.length<512)throw Error('The database is cut short. Copy the file again.');
 const logged=bytes[18]===2;
 if(wal){
  if(wal.name!==main.name+'-wal')notices.push(wal.name+' does not have the name SQLite would give it ('+main.name+'-wal). Make sure the two belong together.');
  ({bytes,pages}=mergeWal(bytes,wal.bytes));
  notices.push(pages?'Included the latest changes from '+wal.name+' ('+pages.toLocaleString('en-US')+(pages===1?' page).':' pages).'):wal.name+' holds no finished changes, so nothing was added from it.');
 }else if(logged)notices.push('Recent changes may be missing. This database keeps its latest changes in a second file, '+main.name+'-wal. If that file is next to it, choose both together.');
 if(journal.length)notices.push('There is a rollback journal ('+journal[0].name+'): the last write may not have finished, so the data can hold half a change. Open the database once with the program that owns it, then copy it again.');
 const v=view(bytes),pageCount=v.getUint32(28);
 if(v.getUint32(24)===v.getUint32(92)&&pageCount*pageSize(bytes)>bytes.length)notices.push('The file is shorter than it says it should be, so some rows may be missing or unreadable. Copy the file again.');
 return {bytes,name:main.name,merged:pages>0,notices};
}

function* rowsOf(db,sql,params){
 const statement=db.prepare(sql);
 try{if(params?.length)statement.bind(params);while(statement.step())yield statement.get(null,{useBigInt:true})}
 finally{statement.free()}
}
const first=(db,sql,params)=>{for(const row of rowsOf(db,sql,params))return row};
const hex=(bytes,max=bytes.length)=>{let out='';for(let i=0;i<Math.min(max,bytes.length);i++)out+=bytes[i].toString(16).padStart(2,'0');return out};
const real=x=>Number.isInteger(x)&&Math.abs(x)<1e15?x.toFixed(1):x===Infinity?'Inf':x===-Infinity?'-Inf':String(x);
// Integers arrive as BigInt, so ids above 2^53 stay exact.
export function cell(value,limit=CELL_CHARS){
 if(value===null)return {type:'null',text:'NULL'};
 if(typeof value==='bigint')return {type:'integer',text:String(value)};
 if(typeof value==='number')return {type:'real',text:real(value)};
 if(value instanceof Uint8Array)return {type:'blob',text:hex(value,16)+(value.length>16?'…':''),bytes:value.length};
 return value.length>limit?{type:'text',text:value.slice(0,limit),length:value.length}:{type:'text',text:value};
}
// A module such as fts5 is part of some programs but not of this SQLite build.
export function friendly(error){
 const text=error instanceof Error?error.message:String(error),missing=/no such module: (\S+)/.exec(text);
 if(missing)return 'This table needs the SQLite module "'+missing[1]+'", which this viewer does not have. The other tables still open, and the stored data may be in tables whose names start the same way.';
 if(/malformed|disk image/.test(text))return 'This part of the database is damaged ('+text+').';
 return text;
}

export function listTables(db,budgetMs=1000){
 const tables=[...rowsOf(db,"SELECT name,type,sql FROM sqlite_schema WHERE type IN ('table','view') AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' ORDER BY type,name COLLATE NOCASE")].map(([name,type,sql])=>({name,type,sql,rows:null}));
 const end=performance.now()+budgetMs;
 for(const t of tables){if(t.type==='view'||performance.now()>end)continue;try{t.rows=Number(first(db,'SELECT count(*) FROM '+ident(t.name))[0])}catch{/* shown when the table is opened */}}
 return tables;
}
export function structure(db,table){
 const columns=[...rowsOf(db,'SELECT name,type,"notnull",dflt_value,pk,hidden FROM pragma_table_xinfo(?)',[table])].filter(c=>Number(c[5])!==1).map(([name,type,required,standard,key,hidden])=>({name,type:type||'any',required:!!Number(required),standard,key:Number(key),generated:Number(hidden)>1}));
 const indexes=[...rowsOf(db,"SELECT name,sql FROM sqlite_schema WHERE type='index' AND tbl_name=? ORDER BY name",[table])].map(([name,sql])=>({name,sql}));
 const sql=first(db,"SELECT sql FROM sqlite_schema WHERE name=? AND type IN ('table','view')",[table])?.[0]??'';
 return {columns,indexes,sql};
}
function selection({table,search='',sort=null,descending=false},columns){
 let sql=' FROM '+ident(table);const params=[];
 if(search){
  const like='%'+search.replace(/[\\%_]/g,'\\$&')+'%';
  sql+=' WHERE '+either(columns.map(c=>'(typeof('+ident(c.name)+")<>'blob' AND CAST("+ident(c.name)+" AS TEXT) LIKE ? ESCAPE '\\')"));
  for(let i=0;i<columns.length;i++)params.push(like);
 }
 // A column can be gone after ALTER TABLE; then the order is dropped.
 const known=columns.some(c=>c.name===sort);
 return {sql,params,order:known?' ORDER BY '+ident(sort)+(descending?' DESC':''):'',sort:known?sort:null};
}
export function tablePage(db,request){
 const {columns}=structure(db,request.table),{sql,params,order,sort}=selection(request,columns);
 const total=Number(first(db,'SELECT count(*)'+sql,params)[0]);
 const rawOffset=Number.isFinite(request.offset)?Math.floor(request.offset):0;
 const offset=Math.max(0,Math.min(rawOffset,Math.max(0,Math.ceil(total/PAGE_ROWS)-1)*PAGE_ROWS));
 const rows=[...rowsOf(db,'SELECT *'+sql+order+' LIMIT '+PAGE_ROWS+' OFFSET '+offset,params)].map(r=>r.map(v=>cell(v)));
 return {columns:columns.map(c=>c.name),rows,total,offset,sort};
}
export function tableRow(db,request){
 const {columns}=structure(db,request.table),{sql,params,order}=selection(request,columns);
 const safeIndex=Number.isFinite(request.index)?Math.max(0,Math.floor(request.index)):0;
 const row=first(db,'SELECT *'+sql+order+' LIMIT 1 OFFSET '+safeIndex,params);
 if(!row)throw Error('This row is no longer there.');
 return row.map((value,i)=>({name:columns[i].name,...cell(value,DETAIL_CHARS),...(value instanceof Uint8Array?{data:value,image:imageType(value)}:{})}));
}
export function imageType(bytes){
 const head=ascii(bytes,0,Math.min(12,bytes.length));
 return head.startsWith('\x89PNG\r\n\x1a\n')?'image/png':head.startsWith('\xff\xd8\xff')?'image/jpeg':/^GIF8[79]a/.test(head)?'image/gif':/^RIFF[\s\S]{4}WEBP/.test(head)?'image/webp':null;
}

const KEEP_BYTES=200_000_000;
const weight=v=>16+(typeof v==='string'?v.length*2:v instanceof Uint8Array?v.length:0);
// Runs every statement and keeps the last one that returned columns. An error does not undo the
// statements before it, so it is reported next to what changed. `kept` holds the rows for the CSV:
// running the statement again could give other rows, or change data twice.
export function runQuery(db,sql,keepBytes=KEEP_BYTES){
 const state=()=>first(db,'SELECT total_changes(),(SELECT schema_version FROM pragma_schema_version)').map(Number);
 let last=null,statements=0,error=null;const before=state(),started=performance.now();
 try{
  for(const statement of db.iterateStatements(sql)){
   statements++;const columns=statement.getColumnNames();let kept=[],total=0,size=0;
   while(statement.step()){
    total++;if(!kept)continue;
    const row=statement.get(null,{useBigInt:true});size+=row.reduce((n,v)=>n+weight(v),0);
    if(size>keepBytes&&total>QUERY_ROWS)kept=kept.slice(0,QUERY_ROWS),last={columns,rows:kept,kept:null},kept=null;else kept.push(row);
   }
   if(columns.length)last=kept?{columns,rows:kept.slice(0,QUERY_ROWS),kept,total}:{...last,total};
  }
  if(!statements)throw Error('Write a statement first.');
 }catch(e){error=friendly(e);last=null}
 const elapsedMs=performance.now()-started,after=state();
 return {error,columns:last?.columns??[],rows:(last?.rows??[]).map(r=>r.map(v=>cell(v))),total:last?.total??0,kept:last?.kept??null,elapsedMs,changes:after[0]-before[0],changed:after[0]!==before[0]||after[1]!==before[1]};
}
const csvValue=v=>v instanceof Uint8Array?hex(v):typeof v==='number'?Number(v):v;
export function* csvLines(columns,rows){
 yield columns.map(c=>csvCell(c)).join(',')+'\r\n';
 let part='';for(const row of rows){part+=row.map(v=>csvCell(csvValue(v))).join(',')+'\r\n';if(part.length>1_000_000){yield part;part=''}}
 if(part)yield part;
}
export function tableCsv(db,request){
 const {columns}=structure(db,request.table),{sql,params,order}=selection(request,columns);
 return csvLines(columns.map(c=>c.name),rowsOf(db,'SELECT *'+sql+order,params));
}
