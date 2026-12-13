import {runTool} from './registry.mjs';
self.onmessage = async ({data}) => {
  try { self.postMessage({ok:true,result:await runTool(data.id,data.input)}); }
  catch (e) { self.postMessage({ok:false,error:e instanceof Error?e.message:String(e)}); }
};
