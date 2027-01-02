#!/usr/bin/env node
import {Worker} from 'node:worker_threads';
import {createReadStream} from 'node:fs';
import {catalog,domTools} from './registry.mjs';
const args=process.argv.slice(2);
function die(message,code=1){console.error(message);process.exitCode=code}
async function readText(stream,limit=1200000){let length=0;const chunks=[];for await(const chunk of stream){length+=chunk.length;if(length>limit)throw Error('Input exceeds size limit');chunks.push(chunk)}return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))}
async function run(){const [command,first,second]=args;const id=command==='compare'?'api-compatibility':first,file=second;
 if(command==='list'){console.log(JSON.stringify(catalog.filter(t=>!domTools.has(t.id)).map(({id,title,category,description,agentTitle,agentDescription})=>({id,title:agentTitle??title,category,description:agentDescription??description})),null,2));return}
 const tool=catalog.find(t=>t.id===id);
 if(command==='describe'){if(!tool)throw Error('Unknown tool');console.log(JSON.stringify({...tool,cliAvailable:!domTools.has(id)},null,2));return}
 if(!['run','compare'].includes(command)||!tool||domTools.has(id))throw Error('Usage: lumi-dev list | describe TOOL | run TOOL [input.json|-] | compare OLD_SPEC NEW_SPEC');
 if(command==='compare'&&(!first||!second||first==='-'||second==='-'))throw Error('compare requires two local files');
 const input=command==='compare'?{before:await readText(createReadStream(first),1000000),after:await readText(createReadStream(second),1000000)}:JSON.parse(await readText(file&&file!=='-'?createReadStream(file):process.stdin));
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Expected JSON input object');
 const worker=new Worker(new URL('./cli-worker.mjs',import.meta.url),{workerData:{id,input},resourceLimits:{maxOldGenerationSizeMb:128,maxYoungGenerationSizeMb:32}});
 const result=await new Promise((resolve,reject)=>{let finished=false;const finish=(error,value)=>{if(finished)return;finished=true;clearTimeout(timer);void worker.terminate();error?reject(error):resolve(value)};const timer=setTimeout(()=>finish(Error('Execution timed out')),15000);worker.once('message',v=>v?.ok?finish(null,v.result):finish(Error(v?.error||'Worker failed')));worker.once('error',e=>finish(e));worker.once('exit',code=>finish(Error('Worker exited before returning a result: '+code)))});
 console.log(JSON.stringify(result,null,2));
 if(['docker-compose-visualizer','json-yaml-converter','json-schema-validator'].includes(id)&&!result.valid)process.exitCode=2;
 else if(id==='json-schema-validator'&&result.unchecked>0)process.exitCode=3;
 if(id==='api-compatibility'&&result.breaking>0)process.exitCode=2;
 else if(id==='api-compatibility'&&(result.review>0||result.unresolved?.length))process.exitCode=3;
}
run().catch(e=>die(e.message));
