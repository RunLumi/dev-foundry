const own=(x,k)=>x&&Object.hasOwn(x,k);
function doc(v){if(typeof v==='string'){if(v.length>1e6)throw Error('Document exceeds 1 MB');v=JSON.parse(v)}if(!v||typeof v!=='object'||Array.isArray(v)||!/^3\.[01]\./.test(v.openapi||'')||!v.paths||typeof v.paths!=='object'||Array.isArray(v.paths))throw Error('Expected an OpenAPI 3.0 or 3.1 JSON document with paths');return v}
const verbs=new Set(['get','put','post','delete','options','head','patch','trace']);
function resolver(root,issues){
 let visited=0;
 return function resolve(value,chain=[],depth=0){
  if(++visited>60000)throw Error('Reference expansion exceeds 60,000 nodes');
  if(depth>24){issues.add('Reference depth exceeded');return null}
  if(Array.isArray(value))return value.map(x=>resolve(x,chain,depth+1));
  if(!value||typeof value!=='object')return value;
  if(typeof value.$ref==='string'){
   const ref=value.$ref;
   if(!ref.startsWith('#/')){issues.add('External or unsupported reference: '+ref);return value}
   if(chain.includes(ref)){issues.add('Recursive reference: '+ref);return value}
   let target=root;try{for(const key of decodeURIComponent(ref.slice(2)).split('/').map(x=>x.replace(/~1/g,'/').replace(/~0/g,'~'))){if(!own(target,key))throw Error();target=target[key]}}catch{issues.add('Unresolved reference: '+ref);return value}
   if(Object.keys(value).some(k=>k!=='$ref'))issues.add('Reference siblings require manual review: '+ref);
   return resolve(target,[...chain,ref],depth+1);
  }
  return Object.fromEntries(Object.entries(value).map(([k,x])=>[k,resolve(x,chain,depth+1)]));
 }
}
function canonical(x){if(Array.isArray(x))return x.map(canonical);if(!x||typeof x!=='object')return x;return Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]));}
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function scan(root,issues){const resolve=resolver(root,issues),ops=new Map();for(const [path,raw] of Object.entries(root.paths)){if(!path.startsWith('/'))continue;const item=resolve(raw);if(!item||typeof item!=='object')continue;for(const [method,value] of Object.entries(item)){if(!verbs.has(method)||!value||typeof value!=='object')continue;const op=resolve(value);const params=new Map();for(const p of [...(item.parameters||[]),...(op.parameters||[])]){if(!p||!p.in||!p.name){issues.add('Parameter could not be identified for '+method+' '+path);continue}params.set(p.in+':'+(p.in==='header'?p.name.toLowerCase():p.name),p)}ops.set(method+' '+path,{op,params,security:op.security??root.security??[],servers:op.servers??item.servers??root.servers??[]})}}return ops}
function required(schema){return new Set(Array.isArray(schema?.required)?schema.required:[])}
function schemas(before,after,where,emit,mode,depth=0){
 if(equal(before,after))return;
 if(depth>10||!before||!after||typeof before!=='object'||typeof after!=='object'||before.$ref||after.$ref){emit('review','Schema changed: '+where);return}
 const old=required(before),next=required(after);
 for(const k of next)if(!old.has(k))emit('review','Property newly required: '+where+'/'+k);
 for(const k of old)if(!next.has(k))emit('review','Property no longer required: '+where+'/'+k);
 if(before.type!==after.type)emit('review','Schema type changed: '+where);
 if(!equal(before.enum,after.enum))emit('review','Enum changed: '+where);
 for(const k of new Set([...Object.keys(before.properties||{}),...Object.keys(after.properties||{})])){
  const a=before.properties?.[k],b=after.properties?.[k];
  if(!own(before.properties,k)||!own(after.properties,k))emit('review',(own(before.properties,k)?'Property removed: ':'Property added: ')+where+'/'+k);else schemas(a,b,where+'/'+k,emit,mode,depth+1)
 }
 const keys=new Set([...Object.keys(before),...Object.keys(after)]);
 for(const k of keys)if(!['properties','required','type','enum','description','summary','example','examples','title','externalDocs'].includes(k)&&!equal(before[k],after[k]))emit('review','Schema constraint changed: '+where+'/'+k);
}
export function compareOpenAPI(input){
 const before=doc(input.before),after=doc(input.after),issues=new Set(),a=scan(before,issues),b=scan(after,issues),changes=[];
 const emit=(operation,severity,reason)=>{if(changes.length>=5000)throw Error('Too many changes; compare smaller documents');changes.push({operation,severity,reason})};
 for(const [k,x] of a){const y=b.get(k),note=(s,m)=>emit(k,s,m);if(!y){note('breaking','Operation removed');continue}
 for(const [key,p] of y.params){const q=x.params.get(key);if(p.required&&!q?.required)note('breaking','Newly required parameter: '+key);if(q){schemas(q.schema,p.schema,'parameter/'+key,note,'request');if(!equal(q.content,p.content))note('review','Parameter media content changed: '+key);if(!equal(q.style,p.style)||!equal(q.explode,p.explode))note('review','Parameter serialization changed: '+key)}}
 for(const key of x.params.keys())if(!y.params.has(key))note('review','Parameter removed: '+key);
 const req=x.op.requestBody||{},newReq=y.op.requestBody||{};
 if(newReq.required&&!req.required)note('breaking','Request body newly required');
 for(const media of new Set([...Object.keys(req.content||{}),...Object.keys(newReq.content||{})])){
  const m=req.content?.[media],n=newReq.content?.[media];if(m&&!n)note('review','Accepted request media type removed: '+media);else if(m&&n)schemas(m.schema,n.schema,'request/'+media,note,'request');
 }
 for(const [code,res] of Object.entries(x.op.responses||{})){const nr=y.op.responses?.[code];if(!nr){note('review','Response status removed: '+code);continue}
 for(const [media,m] of Object.entries(res.content||{})){const n=nr.content?.[media];if(!n)note('review','Response media type removed: '+code+'/'+media);else schemas(m.schema,n.schema,'response/'+code+'/'+media,note,'response')}
 if(!equal(res.headers,nr.headers))note('review','Response headers changed: '+code);
 }
 if(!equal(x.op.operationId,y.op.operationId))note('review','Operation identifier changed');
 if(!equal(x.op.callbacks,y.op.callbacks))note('review','Callbacks changed');
 for(const code of Object.keys(y.op.responses||{}))if(!own(x.op.responses,code))note('review','Response status added: '+code);
 if(!equal(x.security,y.security))note('review','Security requirements changed');
 if(!equal(x.servers,y.servers))note('review','Server configuration changed');
 }
 for(const k of b.keys())if(!a.has(k))emit(k,'addition','Operation added');
 if(!equal(before.components?.securitySchemes,after.components?.securitySchemes))emit('document','review','Security scheme definitions changed');
 if(!equal(before.webhooks,after.webhooks))emit('document','review','Webhooks changed');
 if(!equal(before.jsonSchemaDialect,after.jsonSchemaDialect))emit('document','review','JSON Schema dialect changed');
 if(before.openapi!==after.openapi)issues.add('OpenAPI version changed');
 const breaking=changes.filter(x=>x.severity==='breaking').length,review=changes.filter(x=>x.severity==='review').length;
 return {checkedOperations:a.size,breaking,review,additions:changes.filter(x=>x.severity==='addition').length,unresolved:[...issues],verdict:breaking?'breaking changes detected':review||issues.size?'manual review required':'no covered breaking changes detected',changes,coverage:'Conservative OpenAPI 3.x structural checks; local reference resolution with bounded recursion. Not a proof of full compatibility.'};
}
