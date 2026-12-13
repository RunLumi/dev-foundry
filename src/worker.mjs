import {runTool} from './registry.mjs';
import {serializeResult} from './result-view.mjs';
self.onmessage = async ({data}) => {
  try { self.postMessage({ok:true,json:serializeResult(await runTool(data.id,data.input))}); }
  catch (e) { self.postMessage({ok:false,error:e instanceof Error?e.message:String(e)}); }
};
