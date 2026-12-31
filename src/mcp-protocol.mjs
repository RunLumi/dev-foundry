const allowed=["api-compatibility","database-schema-diff","json-diff","cidr-calculator","slo-error-budget","llm-cost-calculator","local-llm-hardware","context-window","system-design-calculator","kafka-calculator","queue-simulator","retry-simulator","distributed-system-simulator","kubernetes-resource-calculator","contrast-checker","infrastructure-cost","agent-cost-simulator","model-comparison","crdt-playground","rate-limiter","cache-simulator","load-balancer","consistent-hashing","circuit-breaker","openapi-visualizer","json-visualizer","cron-explainer","regex-playground","jwt-decoder","token-estimator","benchmark-explorer","agent-trace-viewer","timestamp-converter","unicode-inspector","text-diff","rag-chunking","docker-compose-visualizer","json-schema-validator","sql-playground","database-index","json-to-types","json-yaml-converter","dependency-risk","mutation-testing","prompt-diff","agents-md-validator","mcp-inspector","streaming-debugger","http-request-inspector","git-visualizer","accessibility-auditor","json-patch","json-pointer","har-analyzer","har-comparison"];
const protocolVersion="2025-11-25";
function definitions(catalog){
 const indexed=new Map(catalog.map(t=>[t.id,t]));
 return allowed.map(id=>{const t=indexed.get(id);if(!t)throw Error("Missing MCP tool "+id);if(t.fields.some(f=>f.kind==="secret"))throw Error("Secret fields forbidden");const properties=Object.fromEntries(t.fields.map(f=>[f.key,{type:f.kind==="number"?"number":"string",description:f.label,...(f.agentDefault===false?{}:{default:f.value}),...(f.options?{enum:f.options}:{}),...(f.kind==="number"?{}:{maxLength:1000000})}]));return {name:t.id,title:t.agentTitle??t.title,description:t.agentDescription??t.description+" Limits: "+t.notes,inputSchema:{type:"object",properties,required:t.fields.filter(f=>!f.optional).map(f=>f.key),additionalProperties:false},annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}}});
}

function createSession(catalog,execute){
 const tools=definitions(catalog),index=new Map(tools.map(t=>[t.name,t]));let phase="new";
 const error=(id,code,message)=>({jsonrpc:"2.0",id,error:{code,message}});
 const reply=(id,result)=>({jsonrpc:"2.0",id,result});
 const isObj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
 const failed=(id,message)=>reply(id,{isError:true,content:[{type:"text",text:message}]});
 return async function handle(req){
  if(!isObj(req)||req.jsonrpc!=="2.0"||typeof req.method!=="string"||Object.hasOwn(req,"id")&&!(typeof req.id==="string"||Number.isSafeInteger(req.id)))return error(null,-32600,"Invalid Request");
  const notification=!Object.hasOwn(req,"id"),id=req.id;
  if(notification){if(req.method==="notifications/initialized"&&phase==="negotiated")phase="ready";return null;}
  const params=req.params;
  if(params!==undefined&&!isObj(params))return error(id,-32602,"Expected object parameters");
  if(req.method==="ping")return reply(id,{});
  if(req.method==="initialize"){
   if(phase!=="new"||!params||typeof params.protocolVersion!=="string"||!isObj(params.capabilities)||!isObj(params.clientInfo)||typeof params.clientInfo.name!=="string"||typeof params.clientInfo.version!=="string")return error(id,-32602,"Invalid initialization");
   phase="negotiated";
   return reply(id,{protocolVersion,capabilities:{tools:{listChanged:false}},serverInfo:{name:"lumi-dev",version:"0.3.0"},instructions:"Local, deterministic engineering helpers. Results are estimates or bounded checks, not guarantees. Do not send production credentials."});
  }
  if(phase!=="ready")return error(id,-32002,"Initialize and send notifications/initialized first");
  if(req.method==="tools/list"){if(params?.cursor!==undefined)return error(id,-32602,"This list has no next page");return reply(id,{tools});}
  if(req.method!=="tools/call")return error(id,-32601,"Method not found");
  const tool=index.get(params?.name);
  if(!tool)return error(id,-32602,"Unknown or unavailable tool");
  const args=params?.arguments??{};
  if(!isObj(args))return failed(id,"Arguments must be an object");
  const props=tool.inputSchema.properties;
  for(const k of Object.keys(args))if(!Object.hasOwn(props,k))return failed(id,"Unknown argument: "+k);
  for(const k of new Set([...tool.inputSchema.required,...Object.keys(args)])){const val=args[k],prop=props[k],type=prop.type;if(!Object.hasOwn(args,k)||typeof val!==type||(type==="number"&&!Number.isFinite(val))||(type==="string"&&val.length>1000000))return failed(id,"Missing or invalid argument: "+k);if(prop.enum&&!prop.enum.includes(val))return failed(id,"Invalid value for argument: "+k+(prop.enum.length<=10?" (expected one of: "+prop.enum.join(", ")+")":""));}
  if(JSON.stringify(args).length>1200000)return failed(id,"Input too large");
  try{
   const result=await execute(tool.name,args);
   if(!isObj(result))return failed(id,"Unexpected tool result");
   const json=JSON.stringify(result);
   if(json.length>1000000)return failed(id,"Result exceeds 1 MB; reduce input size");
   return reply(id,{isError:false,content:[{type:"text",text:json}],structuredContent:result});
  }catch(e){return failed(id,"Tool execution failed: "+String(e?.message??"Unknown error").slice(0,500));}
 };
}
export {definitions,createSession};
