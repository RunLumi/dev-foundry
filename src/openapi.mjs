import {compareSchemas,equal,PARTIAL} from './openapi-schema.mjs';
const own=(x,k)=>x!==null&&typeof x==='object'&&Object.hasOwn(x,k);
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function doc(v){if(typeof v==='string'){if(v.length>1e6)throw Error('Document exceeds 1 MB');v=JSON.parse(v)}if(record(v)&&/^2(\.|$)/.test(String(v.swagger??'')))throw Error('This is a Swagger 2.0 document. Convert it to OpenAPI 3 first; this tool compares OpenAPI 3.0 and 3.1');if(!record(v)||!/^3\.[01]\.\d+(?:[-+][\w.-]+)?$/.test(v.openapi||'')||!record(v.paths))throw Error('Expected an OpenAPI 3.0 or 3.1 JSON document with paths');return v}
const verbs=new Set(['get','put','post','delete','options','head','patch','trace']);
function resolver(root,issues){
 let visited=0;
 return function resolve(value,chain=[],depth=0){
  if(++visited>60000)throw Error('Reference expansion exceeds 60,000 nodes');
  if(depth>24){issues.add('Reference depth exceeded');return null}
  if(Array.isArray(value))return value.map(x=>resolve(x,chain,depth+1));
  if(!value||typeof value!=='object')return value;
  for(const k of ['$dynamicRef','$recursiveRef','$id','$anchor','$dynamicAnchor'])if(own(value,k))issues.add('Reference scope or dynamic construct requires review: '+k);
  if(typeof value.$ref==='string'){
   const ref=value.$ref;
   if(!ref.startsWith('#/')){issues.add('External or unsupported reference: '+ref);return value}
   if(chain.includes(ref)){issues.add('Recursive reference: '+ref);return value}
   let target=root;try{for(const key of decodeURIComponent(ref.slice(2)).split('/').map(x=>x.replace(/~1/g,'/').replace(/~0/g,'~'))){if(!own(target,key))throw Error();target=target[key]}}catch{issues.add('Unresolved reference: '+ref);return value}
   const siblings=Object.keys(value).filter(k=>k!=='$ref');if(siblings.length)issues.add('Reference siblings require manual review: '+ref);
   const result=resolve(target,[...chain,ref],depth+1);
   return record(result)&&siblings.some(k=>k!=='description'&&k!=='summary')?{...result,[PARTIAL]:true}:result;
  }
  return Object.fromEntries(Object.entries(value).map(([k,x])=>[k,resolve(x,chain,depth+1)]));
 }
}
// {id} and {userId} in the same place are the same path to a caller.
const template=path=>path.replace(/\{[^{}]*\}/g,'{}');
function ambiguous(...docs){const twice=new Set();for(const d of docs){const seen=new Set();for(const p of Object.keys(d.paths)){const t=template(p);if(seen.has(t))twice.add(t);seen.add(t)}}return twice}
// New fixed paths, such as /users/me, that take over calls from an existing /users/{id}.
function shadowing(before,after){
 const old=new Set(Object.keys(before.paths).map(template)),bySize=new Map(),found=new Set();
 for(const p of old)if(p.includes('{}')){const parts=p.split('/');if(!bySize.has(parts.length))bySize.set(parts.length,[]);bySize.get(parts.length).push(parts)}
 for(const p of Object.keys(after.paths)){if(old.has(template(p)))continue;const parts=template(p).split('/');if((bySize.get(parts.length)||[]).some(o=>o.every((s,i)=>s===parts[i]||s.includes('{}')&&!parts[i].includes('{}'))))found.add(p)}
 return found;
}
const base=media=>media.split(';')[0].trim().toLowerCase();
const mediaCovered=(content,media)=>Object.keys(content||{}).some(m=>{const x=base(m),y=base(media);return x===y||x==='*/*'||x.endsWith('/*')&&y.startsWith(x.slice(0,-1))});
// OpenAPI says to ignore header parameters with these names.
const ignoredHeader=p=>p.in==='header'&&['accept','content-type','authorization'].includes(p.name.toLowerCase());
const success=code=>/^2(\d\d|XX)$/i.test(code);
const formMedia=media=>['application/x-www-form-urlencoded','multipart/form-data'].includes(base(media));
function scan(root,issues,twice){const resolve=resolver(root,issues),ops=new Map(),opaque=new Set();for(const [path,raw] of Object.entries(root.paths)){if(!path.startsWith('/'))continue;const item=resolve(raw),same=template(path),id=twice.has(same)?path:same,names=[...path.matchAll(/\{([^{}]*)\}/g)].map(m=>m[1]);if(!record(item)){issues.add('Invalid path item: '+path);opaque.add(same);continue;}if(item.$ref||twice.has(same))opaque.add(same);for(const [method,value] of Object.entries(item)){if(!verbs.has(method))continue;if(!record(value)){issues.add('Invalid operation: '+method+' '+path);opaque.add(same);continue;}const op=value;const params=new Map();let unread=false;if(!record(op.responses)||!Object.keys(op.responses).length)issues.add('Missing or invalid responses: '+method+' '+path);const lists=[item.parameters,op.parameters];if(lists.some(p=>p!==undefined&&!Array.isArray(p))){issues.add('Invalid parameter list: '+method+' '+path);unread=true}for(const p of lists.filter(Array.isArray).flat()){if(!record(p)||typeof p.in!=='string'||typeof p.name!=='string'){issues.add('Parameter could not be identified for '+method+' '+path);unread=true;continue}const place=p.in==='path'?names.indexOf(p.name):-1;params.set(place>=0?'path:{'+place+'}':p.in+':'+(p.in==='header'?p.name.toLowerCase():p.name),p)}ops.set(method+' '+id,{same,path,unread,label:method+' '+path,op,params,security:op.security??root.security??[],servers:op.servers??item.servers??root.servers??[]})}}return {ops,opaque}}
export function compareOpenAPI(input){
 const before=doc(input.before),after=doc(input.after),issues=new Set(),twice=ambiguous(before,after),{ops:a,opaque:hiddenBefore}=scan(before,issues,twice),{ops:b,opaque:hiddenAfter}=scan(after,issues,twice),changes=[];
 const versions=[before.openapi,after.openapi],request={side:'request',versions},response={side:'response',versions},text={...request,text:true};
 const emit=(operation,severity,reason)=>{if(changes.length>=5000)throw Error('Too many changes; compare smaller documents');changes.push({operation,severity,reason})};
 for(const [k,x] of a){const y=b.get(k),note=(s,m)=>emit(x.label,s,m);if(!y){if(hiddenAfter.has(x.same))note('review','Operation could not be matched in the new document');else note('breaking','Operation removed');continue}
 for(const [id,p] of y.params){const q=x.params.get(id),key=p.in+':'+p.name;if(q&&p.in==='path'&&q.name!==p.name)note('review','Path parameter renamed: '+q.name+' → '+p.name);if(p.required&&!q?.required)note(!q&&x.unread||ignoredHeader(p)?'review':'breaking','Newly required parameter: '+key);else if(!q)note(x.unread?'review':'addition','Optional parameter added: '+key);if(q){compareSchemas(q.schema,p.schema,'parameter/'+key,note,text);if(!equal(q.content,p.content))note('review','Parameter media content changed: '+key);if(!equal(q.style,p.style)||!equal(q.explode,p.explode)||!equal(q.allowReserved,p.allowReserved)||!equal(q.allowEmptyValue,p.allowEmptyValue))note('review','Parameter serialization changed: '+key);if(q.required&&!p.required)note('compatible','Parameter no longer required: '+key)}}
 for(const [id,q] of x.params)if(!y.params.has(id))note('review','Parameter removed: '+q.in+':'+q.name);
 const req=x.op.requestBody||{},newReq=y.op.requestBody||{};
 const bodyRead=!req.$ref&&!newReq.$ref;
 if(bodyRead&&newReq.required&&!req.required)note('breaking','Request body newly required');
 if(bodyRead&&req.required&&!newReq.required&&y.op.requestBody)note('compatible','Request body no longer required');
 const bodyRemoved=x.op.requestBody&&!y.op.requestBody;if(bodyRemoved)note('review','Request body removed');
 if(!bodyRead){if(!equal(req,newReq))note('review','Request body could not be read')}else for(const media of new Set([...Object.keys(req.content||{}),...Object.keys(newReq.content||{})])){
  const m=req.content?.[media],n=newReq.content?.[media];if(m&&!n){if(!bodyRemoved)note(mediaCovered(newReq.content,media)?'review':'breaking','Accepted request media type removed: '+media)}else if(!m&&n)note(mediaCovered(req.content,media)?'review':'addition','Accepted request media type added: '+media);else if(m&&n){compareSchemas(m.schema,n.schema,'request/'+media,note,formMedia(media)?text:request);if(!equal(m.encoding,n.encoding))note('review','Request encoding changed: '+media)}
 }
 for(const [code,res] of Object.entries(x.op.responses||{})){const nr=y.op.responses?.[code];if(!nr){const covered=Object.keys(y.op.responses||{}).some(c=>c==='default'||c.toUpperCase()==='2XX'||code.toUpperCase()==='2XX'&&success(c));note(success(code)&&!covered?'breaking':'review','Response status removed: '+code);continue}
 if(!record(res)||!record(nr)||res.$ref||nr.$ref){if(!equal(res,nr))note('review','Response could not be read: '+code);continue}
 for(const [media,m] of Object.entries(res.content||{})){const n=nr.content?.[media];if(!n)note(success(code)&&!mediaCovered(nr.content,media)?'breaking':'review','Response media type removed: '+code+'/'+media);else compareSchemas(m?.schema,n.schema,'response/'+code+'/'+media,note,response)}
 if(!equal(res.headers,nr.headers))note('review','Response headers changed: '+code);
 if(!equal(res.links,nr.links))note('review','Response links changed: '+code);
 for(const media of Object.keys(nr.content||{}))if(!own(res.content,media))note('review','Response media type added: '+code+'/'+media);
 }
 if(!equal(x.op.operationId,y.op.operationId))note('review','Operation identifier changed');
 const ignored=new Set(['summary','description','tags','externalDocs','parameters','requestBody','responses','security','servers','operationId','callbacks','deprecated']);
 const rest=o=>Object.fromEntries(Object.entries(o).filter(([k])=>!ignored.has(k)));
 if(!equal(rest(x.op),rest(y.op)))note('review','Other operation metadata changed');
 if(Boolean(x.op.deprecated)!==Boolean(y.op.deprecated))note('review',y.op.deprecated?'Operation deprecated':'Operation no longer deprecated');
 if(!equal(x.op.callbacks,y.op.callbacks))note('review','Callbacks changed');
 for(const code of Object.keys(y.op.responses||{}))if(!own(x.op.responses,code))note('review','Response status added: '+code);
 if(!equal(x.security,y.security))note('review','Security requirements changed');
 if(!equal(x.servers,y.servers))note('review','Server configuration changed');
 }
 const shadows=shadowing(before,after);
 for(const [k,y] of b)if(!a.has(k)){if(hiddenBefore.has(y.same))emit(y.label,'review','Operation could not be matched in the old document');else if(shadows.has(y.path))emit(y.label,'review','Operation added on a path that an existing path with a parameter also matches');else emit(y.label,'addition','Operation added')}
 if(!equal(before.security,after.security))emit('document','review','Root security changed');
 if(!equal(before.servers,after.servers))emit('document','review','Root servers changed');
 if(!equal(before.components?.securitySchemes,after.components?.securitySchemes))emit('document','review','Security scheme definitions changed');
 if(!equal(before.webhooks,after.webhooks))emit('document','review','Webhooks changed');
 if(!equal(before.jsonSchemaDialect,after.jsonSchemaDialect))emit('document','review','JSON Schema dialect changed');
 if(before.openapi!==after.openapi)issues.add('OpenAPI version changed');
 const order=['breaking','review','addition','compatible'];
 const breaking=changes.filter(x=>x.severity==='breaking').length,review=changes.filter(x=>x.severity==='review').length;
 return {checkedOperations:a.size,breaking,review,additions:changes.filter(x=>x.severity==='addition').length,compatible:changes.filter(x=>x.severity==='compatible').length,unresolved:[...issues],verdict:breaking?'breaking changes detected':review||issues.size?'manual review required':'no covered breaking changes detected',changes:order.flatMap(s=>changes.filter(x=>x.severity===s)),coverage:'Conservative OpenAPI 3.x structural checks; local reference resolution with bounded recursion. Not a proof of full compatibility.'};
}
