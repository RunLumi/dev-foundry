import {parseHar,listRequests,summarize,requestDetail,cleanHar,MAX_FILE_BYTES} from './har-file.mjs';
// Keeps the opened file in this worker. The page gets rows and one request at a time.
let har=null;
const actions={
 async open({file}){
  if(file.size>MAX_FILE_BYTES)throw Error('This file is larger than 100 MB. Record a shorter capture, or clear the network log before you repeat the problem.');
  har=null;har=parseHar(await file.text());return actions.rows({reveal:false});
 },
 async example(){har=(await import('./har-example.mjs')).exampleHar;return actions.rows({reveal:false})},
 rows({reveal}){const rows=listRequests(har,reveal);return {rows,summary:summarize(rows)}},
 detail({index,reveal}){return requestDetail(har,index,reveal)},
 clean(){const {har:out,removed}=cleanHar(har);return {file:new Blob([JSON.stringify(out,null,1)],{type:'application/json'}),removed}}
};
self.onmessage=async({data})=>{
 try{if(!har&&!['open','example'].includes(data.action))throw Error('The file is no longer open. Choose it again.');self.postMessage({id:data.id,result:await actions[data.action](data)})}
 catch(e){self.postMessage({id:data.id,error:e instanceof Error?e.message:'The file could not be read.'})}
};
