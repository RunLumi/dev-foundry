import {Worker} from 'node:worker_threads';
import {catalog} from './registry.mjs';
import {createSession} from './mcp-protocol.mjs';
import {once} from 'node:events';
const MAX_LINE=1300000;
function execute(id,input){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./cli-worker.mjs',import.meta.url),{workerData:{id,input},resourceLimits:{maxOldGenerationSizeMb:128,maxYoungGenerationSizeMb:32},stdout:true,stderr:true});
  worker.stdout.resume();worker.stderr.resume();
  let finished=false;
  const finish=(error,result)=>{if(finished)return;finished=true;clearTimeout(timer);void worker.terminate();error?reject(error):resolve(result)};
  const timer=setTimeout(()=>finish(Error('Execution timed out')),15000);
  worker.once('message',v=>v?.ok?finish(null,v.result):finish(Error(v?.error||'Worker failed')));
  worker.once('error',e=>finish(e));worker.once('exit',code=>finish(Error('Worker exited before returning a result: '+code)));
 });
}
const handle=createSession(catalog,execute);
const send=async message=>{if(message!==null&&!process.stdout.write(JSON.stringify(message)+'\n'))await once(process.stdout,'drain')};
let parts=[],size=0,discard=false;
async function complete(){
 if(discard){await send({jsonrpc:'2.0',id:null,error:{code:-32600,message:'Message too large'}});}
 else if(size){let request;try{request=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts,size)))}catch{await send({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}});parts=[];size=0;return}
 await send(await handle(request));}
 parts=[];size=0;discard=false;
}
try{
 for await(const chunk of process.stdin){
  let start=0;
  while(start<chunk.length){let end=chunk.indexOf(10,start),last=end===-1;if(last)end=chunk.length;const segment=chunk.subarray(start,end);
   if(!discard){if(size+segment.length>MAX_LINE){discard=true;parts=[];size=0}else{parts.push(segment);size+=segment.length}}
   if(!last)await complete();start=end+1;
  }
 }
 if(size||discard)await complete();
}catch{process.stderr.write('Lumi Dev MCP transport stopped unexpectedly.\n');process.exitCode=1}
