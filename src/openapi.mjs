import {compareSchemas,equal,key,PARTIAL} from './openapi-schema.mjs';
import {fromSwagger,isSwagger,lookup,NO_SCHEMA_MEDIA,UNSTATED} from './swagger.mjs';
const own=(x,k)=>x!==null&&typeof x==='object'&&Object.hasOwn(x,k);
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const MAX_DOC_BYTES=1_000_000;
const utf8=new TextEncoder();
export function checkSpecSize(text,message='Document exceeds 1 MB'){
 // Each UTF-16 code unit needs at most three UTF-8 bytes. Skip encoding small inputs.
 if(text.length>MAX_DOC_BYTES||(text.length*3>MAX_DOC_BYTES&&utf8.encode(text).byteLength>MAX_DOC_BYTES))throw Error(message);
}
function doc(v,issues){if(typeof v==='string'){checkSpecSize(v);v=JSON.parse(v)}if(isSwagger(v)&&record(v.paths))return fromSwagger(v,issues);if(!record(v)||!/^3\.[01]\.\d+(?:[-+][\w.-]+)?$/.test(v.openapi||'')||!record(v.paths))throw Error('Expected a Swagger 2.0 or OpenAPI 3.0 or 3.1 document with paths');return v}
const verbs=new Set(['get','put','post','delete','options','head','patch','trace']);
const NODES=250000;
function resolver(root,issues){
 // In Swagger 2.0, x-nullable is the usual way to allow null, and schemas live under #/definitions.
 const old=root.openapi==='2.0',name=(k,x)=>old&&k==='x-nullable'&&typeof x==='boolean'?'nullable':k,place=v=>old&&v.$ref.startsWith('#/definitions/')?{...v,$ref:v.$ref.replace('#/definitions/','#/components/schemas/')}:v;
 let visited=0;
 return function resolve(value,chain=[],depth=0){
  if(++visited>NODES)throw Error('Reference expansion exceeds '+NODES.toLocaleString('en-US')+' nodes');
  if(depth>400){issues.add('Nesting depth exceeded');return {$ref:'#nested-too-deeply'}}
  if(Array.isArray(value))return value.map(x=>resolve(x,chain,depth+1));
  if(!value||typeof value!=='object')return value;
  for(const k of ['$dynamicRef','$recursiveRef','$id','$anchor','$dynamicAnchor'])if(own(value,k))issues.add('Reference scope or dynamic construct requires review: '+k);
  if(typeof value.$ref==='string'){
   const ref=value.$ref;
   if(!ref.startsWith('#/')){issues.add('External or unsupported reference: '+ref);return value}
   // Left as a reference, so the comparison asks for a review instead of reading a cut-off part as a change.
   if(depth>24){issues.add('Reference depth exceeded');return place(value)}
   if(chain.includes(ref)){issues.add('Recursive reference: '+ref);return place(value)}
   let target;try{target=lookup(root,ref)}catch{issues.add('Unresolved reference: '+ref);return value}
   const siblings=Object.keys(value).filter(k=>k!=='$ref');if(siblings.length)issues.add('Reference siblings require manual review: '+ref);
   const result=resolve(target,[...chain,ref],depth+1);
   return record(result)&&siblings.some(k=>k!=='description'&&k!=='summary')?{...result,[PARTIAL]:true}:result;
  }
  // Media types read from Swagger 2.0 share one object: resolve it once and keep it shared.
  const seen=new Map();
  return Object.fromEntries(Object.entries(value).map(([k,x])=>{if(!record(x))return [name(k,x),resolve(x,chain,depth+1)];if(!seen.has(x))seen.set(x,resolve(x,chain,depth+1));return [k,seen.get(x)]}));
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
const formMedia=media=>['form','application/x-www-form-urlencoded','multipart/form-data'].includes(base(media));
// How a parameter is written, with the defaults filled in. A single value looks the same exploded or not.
function serialized(p){const style=p.style??(['query','cookie'].includes(p.in)?'form':'simple'),single=['string','number','integer','boolean'].includes(p.schema?.type);return [style,single||(p.explode??style==='form'),p.allowReserved??false,p.allowEmptyValue??false]}
// When one document leaves the media types open, its schema is compared with every media type of the other.
function align(a,b){const open=x=>{const k=Object.keys(x||{});return k.length===1&&UNSTATED.has(k[0])?k[0]:null},p=open(a),q=open(b),fill=(from,k,to)=>Object.fromEntries(Object.keys(to).map(m=>[m,from[k]]));if(Boolean(p)===Boolean(q)||!Object.keys((p?b:a)||{}).length)return [a,b,false];return p?[fill(a,p,b),b,true]:[a,fill(b,q,a),true]}
// Media types whose schemas change in the same way, so that each change is listed once.
function groups(a,b){const shared=Object.keys(a||{}).filter(m=>own(b,m)),known=new Map(),id=x=>{if(!known.has(x))known.set(x,key(x?.schema)??'none');return known.get(x)},out=new Map();for(const media of shared){const g=shared.length<2?media:JSON.stringify([formMedia(media),id(a[media]),id(b[media])]);if(out.has(g))out.get(g).more++;else out.set(g,{media,more:0})}return [...out.values()].map(g=>({media:g.media,label:g.media+(g.more?' and '+g.more+' more':'')}))}
const sameServers=(a,b)=>{const sorted=x=>Array.isArray(x)?x.map(s=>JSON.stringify(s)).sort():x;return equal(a,b)||equal(sorted(a),sorted(b))};
const baseCache=new WeakMap();
function basePaths(servers){if(!Array.isArray(servers))return [''];if(!baseCache.has(servers))baseCache.set(servers,readBasePaths(servers));return baseCache.get(servers)}
const readBasePaths=servers=>{const list=(Array.isArray(servers)?servers:[]).map(s=>typeof s?.url==='string'?s.url.replace(/^([a-z][\w+.-]*:)?\/\/[^/]*/i,'').replace(/\/+$/,''):'');return list.length?[...new Set(list)]:['']};
const MAX_BASES=20;
const addresses=x=>basePaths(x.servers).slice(0,MAX_BASES).map(b=>x.method+' '+template(b+x.path));
function scan(root,issues,twice){const resolve=resolver(root,issues),ops=new Map(),opaque=new Set();for(const [path,raw] of Object.entries(root.paths)){if(!path.startsWith('/'))continue;const item=resolve(raw),same=template(path),id=twice.has(same)?path:same,names=[...path.matchAll(/\{([^{}]*)\}/g)].map(m=>m[1]);if(!record(item)){issues.add('Invalid path item: '+path);opaque.add(same);continue;}if(item.$ref||twice.has(same))opaque.add(same);for(const [method,value] of Object.entries(item)){if(!verbs.has(method))continue;if(!record(value)){issues.add('Invalid operation: '+method+' '+path);opaque.add(same);continue;}const op=value;const params=new Map();let unread=false;if(!record(op.responses)||!Object.keys(op.responses).length)issues.add('Missing or invalid responses: '+method+' '+path);const lists=[item.parameters,op.parameters];if(lists.some(p=>p!==undefined&&!Array.isArray(p))){issues.add('Invalid parameter list: '+method+' '+path);unread=true}for(const p of lists.filter(Array.isArray).flat()){if(!record(p)||typeof p.in!=='string'||typeof p.name!=='string'){issues.add('Parameter could not be identified for '+method+' '+path);unread=true;continue}const place=p.in==='path'?names.indexOf(p.name):-1;params.set(place>=0?'path:{'+place+'}':p.in+':'+(p.in==='header'?p.name.toLowerCase():p.name),p)}ops.set(method+' '+id,{same,path,method,unread,ownServers:Boolean(op.servers??item.servers),label:method+' '+path,op,params,security:op.security??root.security??[],servers:op.servers??item.servers??root.servers??[]})}}return {ops,opaque}}
export function compareOpenAPI(input){
 const issues=new Set(),before=doc(input.before,issues),after=doc(input.after,issues),twice=ambiguous(before,after),{ops:a,opaque:hiddenBefore}=scan(before,issues,twice),{ops:b,opaque:hiddenAfter}=scan(after,issues,twice),changes=[];
 const versions=[before.openapi,after.openapi],request={side:'request',versions},response={side:'response',versions},text={...request,text:true};
 for(const d of [before,after])if(basePaths(d.servers).length>MAX_BASES)issues.add('More than '+MAX_BASES+' base paths; the others were not used to match operations');
 const reach=ops=>new Set([...ops.values()].flatMap(addresses)),oldReach=reach(a),newReach=reach(b);
 const emit=(operation,severity,reason)=>{if(changes.length>=5000)throw Error('Too many changes; compare smaller documents');changes.push({operation,severity,reason})};
 for(const [k,x] of a){const y=b.get(k),note=(s,m)=>emit(x.label,s,m);if(!y){if(hiddenAfter.has(x.same))note('review','Operation could not be matched in the new document');else if(addresses(x).some(p=>newReach.has(p)))note('review','Path moved: another path and base path in the new document give the same address');else note('breaking','Operation removed');continue}
 for(const [id,p] of y.params){const q=x.params.get(id),key=p.in+':'+p.name;if(q&&p.in==='path'&&q.name!==p.name)note('review','Path parameter renamed: '+q.name+' → '+p.name);if(p.required&&!q?.required)note(!q&&x.unread||ignoredHeader(p)?'review':'breaking','Newly required parameter: '+key);else if(!q)note(x.unread?'review':'addition','Optional parameter added: '+key);if(q){compareSchemas(q.schema,p.schema,'parameter/'+key,note,text);if(!equal(q.content,p.content))note('review','Parameter media content changed: '+key);if(!equal(serialized(q),serialized(p)))note('review','Parameter serialization changed: '+key);if(q.required&&!p.required)note('compatible','Parameter no longer required: '+key)}}
 for(const [id,q] of x.params)if(!y.params.has(id))note('review','Parameter removed: '+q.in+':'+q.name);
 const req=x.op.requestBody||{},newReq=y.op.requestBody||{};
 const bodyRead=!req.$ref&&!newReq.$ref;
 if(bodyRead&&newReq.required&&!req.required)note('breaking','Request body newly required');
 if(bodyRead&&req.required&&!newReq.required&&y.op.requestBody)note('compatible','Request body no longer required');
 const bodyRemoved=x.op.requestBody&&!y.op.requestBody;if(bodyRemoved)note('review','Request body removed');
 if(!bodyRead){if(!equal(req,newReq))note('review','Request body could not be read')}else{const [was,now,open]=align(req.content,newReq.content),shared=groups(was,now);if(open)note('review','Request media types are stated in one document only');for(const media of new Set([...Object.keys(was||{}),...Object.keys(now||{})])){
  const m=was?.[media],n=now?.[media],g=shared.find(x=>x.media===media);if(m&&!n){if(!bodyRemoved)note(mediaCovered(now,media)?'review':'breaking','Accepted request media type removed: '+media)}else if(!m&&n)note(mediaCovered(was,media)?'review':'addition','Accepted request media type added: '+media);else if(m&&n){if(g)compareSchemas(m.schema,n.schema,'request/'+g.label,note,formMedia(media)?text:request);if(!equal(m.encoding,n.encoding))note('review','Request encoding changed: '+media)}
 }}
 for(const [code,res] of Object.entries(x.op.responses||{})){const nr=y.op.responses?.[code];if(!nr){const covered=Object.keys(y.op.responses||{}).some(c=>c==='default'||c.toUpperCase()==='2XX'||code.toUpperCase()==='2XX'&&success(c));note(success(code)&&!covered?'breaking':'review','Response status removed: '+code);continue}
 if(!record(res)||!record(nr)||res.$ref||nr.$ref){if(!equal(res,nr))note('review','Response could not be read: '+code);continue}
 const [was,now,open]=align(res.content,nr.content);if(open)note('review','Response media types are stated in one document only: '+code);
 for(const media of Object.keys(was||{}))if(!now?.[media])note(success(code)&&!mediaCovered(now,media)?'breaking':'review','Response media type removed: '+code+'/'+media);
 for(const {media,label} of groups(was,now))if(now[media])compareSchemas(was[media]?.schema,now[media].schema,'response/'+code+'/'+label,note,response);
 if(!equal(res.headers,nr.headers))note('review','Response headers changed: '+code);
 if(!equal(res.links,nr.links))note('review','Response links changed: '+code);
 for(const media of Object.keys(now||{}))if(!own(was,media))note('review','Response media type added: '+code+'/'+media);
 }
 if(!equal(x.op.operationId,y.op.operationId))note('review','Operation identifier changed');
 const ignored=new Set(['summary','description','tags','externalDocs','parameters','requestBody','responses','security','servers','operationId','callbacks','deprecated',NO_SCHEMA_MEDIA]);
 const rest=o=>Object.fromEntries(Object.entries(o).filter(([k])=>!ignored.has(k)));
 if(x.op[NO_SCHEMA_MEDIA]&&y.op[NO_SCHEMA_MEDIA]&&!equal(x.op[NO_SCHEMA_MEDIA],y.op[NO_SCHEMA_MEDIA]))note('review','Response media types changed on an operation without response schemas');
 if(!equal(rest(x.op),rest(y.op)))note('review','Other operation metadata changed');
 if(Boolean(x.op.deprecated)!==Boolean(y.op.deprecated))note('review',y.op.deprecated?'Operation deprecated':'Operation no longer deprecated');
 if(!equal(x.op.callbacks,y.op.callbacks))note('review','Callbacks changed');
 for(const code of Object.keys(y.op.responses||{}))if(!own(x.op.responses,code))note('review','Response status added: '+code);
 if(!equal(x.security,y.security))note('review','Security requirements changed');
 if((x.ownServers||y.ownServers)&&!sameServers(x.servers,y.servers))note('review','Server configuration changed');
 }
 const shadows=shadowing(before,after);
 for(const [k,y] of b)if(!a.has(k)){if(hiddenBefore.has(y.same))emit(y.label,'review','Operation could not be matched in the old document');else if(addresses(y).some(p=>oldReach.has(p)))emit(y.label,'review','Path moved: another path and base path in the old document give the same address');else if(shadows.has(y.path))emit(y.label,'review','Operation added on a path that an existing path with a parameter also matches');else emit(y.label,'addition','Operation added')}
 if(!equal(before.security,after.security))emit('document','review','Root security changed');
 if(!sameServers(before.servers,after.servers))emit('document','review','Root servers changed');
 if(!equal(before.components?.securitySchemes,after.components?.securitySchemes))emit('document','review','Security scheme definitions changed');
 if(!equal(before.webhooks,after.webhooks))emit('document','review','Webhooks changed');
 if(!equal(before.jsonSchemaDialect,after.jsonSchemaDialect))emit('document','review','JSON Schema dialect changed');
 const named=v=>v==='2.0'?'Swagger 2.0':'OpenAPI '+v;if(before.openapi!==after.openapi)issues.add('Specification version changed: '+named(before.openapi)+' → '+named(after.openapi));
 const order=['breaking','review','addition','compatible'];
 const breaking=changes.filter(x=>x.severity==='breaking').length,review=changes.filter(x=>x.severity==='review').length;
 return {checkedOperations:a.size,breaking,review,additions:changes.filter(x=>x.severity==='addition').length,compatible:changes.filter(x=>x.severity==='compatible').length,unresolved:[...issues],verdict:breaking?'breaking changes detected':review||issues.size?'manual review required':'no covered breaking changes detected',changes:order.flatMap(s=>changes.filter(x=>x.severity===s)),coverage:'Conservative Swagger 2.0 and OpenAPI 3.x structural checks; local reference resolution with bounded recursion. Not a proof of full compatibility.'};
}
