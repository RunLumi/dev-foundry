import {sqlite} from './additional.mjs';
import {prepare,listTables,structure,tablePage,tableRow,runQuery,tableCsv,csvLines,friendly,MAX_DB_BYTES} from './sqlite-file.mjs';
// Keeps the opened database in this worker. The page gets one page of rows at a time.
let db=null,result=null;
const describe=()=>({tables:listTables(db)});
const csv=parts=>({file:new Blob(['\ufeff',...parts],{type:'text/csv;charset=utf-8'})});
const actions={
 async open({files}){
  if(files.reduce((n,f)=>n+f.size,0)>MAX_DB_BYTES)throw Error('Files over 300 MB in total are too large for this page.');
  const read=await Promise.all(files.map(async f=>({name:f.name,bytes:new Uint8Array(await f.arrayBuffer())})));
  const {bytes,name,notices,merged}=prepare(read),SQL=await sqlite();
  db=new SQL.Database(bytes);db.exec('SELECT count(*) FROM sqlite_schema');
  return {name,notices,merged,bytes:bytes.length,...describe()};
 },
 async example(){
  const [{exampleSql},SQL]=await Promise.all([import('./sqlite-example.mjs'),sqlite()]);
  db=new SQL.Database();db.exec(exampleSql);return {name:'the example',notices:[],merged:false,bytes:db.export().length,...describe()};
 },
 structure({table}){return structure(db,table)},
 page(request){return tablePage(db,request)},
 row(request){return tableRow(db,request)},
 query({sql}){
  result=null;const {kept,...shown}=runQuery(db,sql);if(kept)result={columns:shown.columns,rows:kept};
  return {...shown,savable:!!kept,...(shown.changed?describe():{})};
 },
 tableCsv(request){return csv(tableCsv(db,request))},
 queryCsv(){if(!result)throw Error('There is no result to save.');return csv(csvLines(result.columns,result.rows))},
 copy(){return {file:new Blob([db.export()],{type:'application/vnd.sqlite3'})}}
};
self.onmessage=async({data})=>{
 try{if(!db&&!['open','example'].includes(data.action))throw Error('The database is no longer open. Choose it again.');self.postMessage({id:data.id,result:await actions[data.action](data)})}
 catch(e){self.postMessage({id:data.id,error:friendly(e)})}
};
