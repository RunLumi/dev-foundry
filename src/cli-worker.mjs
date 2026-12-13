import {parentPort,workerData} from 'node:worker_threads';
import {runTool} from './registry.mjs';
try{parentPort.postMessage({ok:true,result:await runTool(workerData.id,workerData.input)})}catch(e){parentPort.postMessage({ok:false,error:e.message})}
