// Reads HAR files for the viewer page: request rows, one request in detail, and a cleaned copy.
// The cleaned copy is built from a list of kept fields, so a field nobody thought of is left out.
export const MAX_FILE_BYTES=100_000_000;
export const MAX_ENTRIES=50_000;
export const REMOVED='REMOVED';
const MAX_BODY_PREVIEW=20_000;

const isRecord=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const text=x=>typeof x==='string'?x:'';
const amount=(x,max=1e12)=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=max?x:null;
const list=x=>Array.isArray(x)?x.filter(isRecord):[];
const round=x=>x===null?null:Number(x.toFixed(3));
const when=x=>{const t=typeof x==='string'&&x.length<60?Date.parse(x):NaN;return Number.isFinite(t)?t:null};

export function parseHar(source){
 if(typeof source!=='string'||!source.trim())throw Error('This file is empty.');
 let har;
 try{har=JSON.parse(source.replace(/^\uFEFF/,''))}
 catch{throw Error(source.trimStart().replace(/^\uFEFF/,'').startsWith('{')?'This file is not complete JSON. It may have been cut off while saving or sending. Export it again.':'This file is not a HAR file. A HAR file is JSON text that starts with {"log":')}
 if(!isRecord(har)||!isRecord(har.log)||!Array.isArray(har.log.entries))throw Error('This JSON is not a HAR file: it has no log.entries list.');
 if(har.log.entries.length>MAX_ENTRIES)throw Error('This file has more than 50,000 requests.');
 return har;
}

// For header values: long mixed runs, UUIDs, signed tokens, mail addresses. Ordinary words, dates and versions pass.
export function looksSecret(value){
 const s=String(value);
 if(s.length>2000)return true;
 if(/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/i.test(s)||/eyJ[\w-]{8}/.test(s))return true;
 if(s.includes('@')&&/[^\s@/]{1,64}@[^\s@/]{1,255}\.[^\s@/]/.test(s))return true;
 return (s.match(/[A-Za-z0-9]{16,}/g)||[]).some(run=>{
  if(/\d/.test(run)&&/[A-Za-z]/.test(run))return true;
  return run.length>=20&&(/^\d+$/.test(run)||(run.match(/[a-z][A-Z]/g)||[]).length>=4);
 });
}
const decoded=s=>{try{return decodeURIComponent(s)}catch{return s}};
// For addresses the other way round: a part stays only if every piece reads like a word, a short number or a version.
function readablePiece(x){
 if(/^\p{L}+$/u.test(x)){
  if(x.length>20)return false;
  if(!/\p{Lu}/u.test(x.slice(1)))return true; // word, Word, and scripts without capitals
  if(x===x.toUpperCase())return x.length<=14;
  return /^\p{Lu}?\p{Ll}+(?:\p{Lu}\p{Ll}+)*(?:\p{Lu}{2,4})?$/u.test(x)&&x.length/(x.match(/\p{Lu}+\p{Ll}*|^\p{Ll}+/gu)||[x]).length>=3; // getUserByEmail, userID
 }
 return /^(?:\d{1,7}|[a-z]{1,12}\d{1,4}|\d{1,4}[a-z]{1,3}|\d{1,4}x\d{1,4}|v\d{1,3}(?:alpha|beta|rc)\d{0,2})$/i.test(x);
}
function readable(raw){
 if(raw.length>200)return false;
 const s=decoded(raw);
 return /^[\p{L}\p{M}\d\-_.~+ ,()[\]$:!']*$/u.test(s)&&(s.match(/\d/g)||[]).length<=8&&s.normalize('NFC').split(/[^\p{L}\p{M}\d]+/u).every(x=>!x||readablePiece(x));
}
// main.<hash>.js and index-<hash>.css: a word first, then the build's own hash.
const buildFile=x=>x.length<=200&&/^[a-z]{2,20}(?:[.\-_][\w-]{1,64}){1,4}\.(?:m?js|css|map|woff2?|ttf)$/i.test(x)&&!x.includes('eyJ');
const TOKEN_FOLLOWS=/^(?:reset|reset-password|password-reset|verify|verification|confirm|activate|invite|invites|invitation|invitations|token|tokens|session|sessions|unsubscribe|magic|magic-link|otp|share)$/i;
function maskPath(path,note){
 const parts=path.split('/');
 return parts.map((part,i)=>{
  if(!part||part===REMOVED)return part;
  const at=part.indexOf(';'),head=at<0?part:part.slice(0,at),tail=at<0||part.slice(at+1)===REMOVED?at<0?'':';'+REMOVED:(note('path'),';'+REMOVED);
  if(!head||!TOKEN_FOLLOWS.test(parts[i-1]||'')&&(readable(head)||buildFile(head)))return head+tail;
  note('path');return REMOVED+tail;
 }).join('/');
}
export function maskUrl(raw,note=()=>{}){
 if(typeof raw!=='string')return REMOVED;
 if(!raw)return '';
 const scheme=/^([a-z][a-z0-9+.-]*):/i.exec(raw)?.[1].toLowerCase();
 if(scheme&&!/^(?:https?|wss?|chrome-extension|moz-extension)$/.test(scheme)){note('path');return scheme+':'+REMOVED}
 const m=/^((?:[a-z][a-z0-9+.-]*:)?\/\/[^/?#\\]*)?([^?#]*)(?:\?([^#]*))?(?:#([\s\S]*))?$/i.exec(raw);
 if(!m||scheme&&!m[1]){note('path');return REMOVED}
 let head=m[1]||'';
 if(head.includes('@')){head=head.slice(0,head.indexOf('//')+2)+head.slice(head.lastIndexOf('@')+1);note('path')}
 let out=head+maskPath(m[2],note);
 if(m[3]!==undefined)out+='?'+m[3].split('&').map(pair=>{
  if(!pair)return '';
  // Without "=" nobody can tell a name from a value, so it counts as a value.
  const at=pair.indexOf('=');if(at<0){if(pair!==REMOVED)note('query');return REMOVED}
  const name=pair.slice(0,at),value=pair.slice(at+1),safe=readable(name)?name:REMOVED;
  if(value&&value!==REMOVED||safe!==name)note('query');
  return safe+'='+(value?REMOVED:'');
 }).join('&');
 if(m[4])note('path');
 return out+(m[4]?'#'+REMOVED:'');
}

function splitUrl(url){
 const m=/^(?:https?|wss?):\/\/([^/?#]*)([\s\S]*)$/i.exec(url);
 return m?{host:m[1].slice(m[1].lastIndexOf('@')+1),path:m[2]||'/'}:{host:'',path:url};
}
function kind(entry,mime){
 const t=text(entry._resourceType).toLowerCase();
 if(/^(?:xhr|fetch|eventsource|preflight)$/.test(t))return 'fetch';
 if(/^(?:document|script|stylesheet|image|font|media)$/.test(t))return t;
 if(t==='websocket')return 'other';
 if(/html/.test(mime))return 'document';
 if(/javascript|ecmascript/.test(mime))return 'script';
 if(/css/.test(mime))return 'stylesheet';
 if(/^image\//.test(mime))return 'image';
 if(/font/.test(mime))return 'font';
 if(/^(?:audio|video)\//.test(mime))return 'media';
 if(/json|xml|event-stream|grpc|protobuf/.test(mime))return 'fetch';
 return 'other';
}
const isEntry=e=>isRecord(e)&&isRecord(e.request)&&isRecord(e.response);
const errorCode=e=>[e.response._error,e.response._failureText].find(x=>/^(?:net::[A-Z0-9_]{1,60}|NS_ERROR_[A-Z0-9_]{1,60})$/.test(text(x)))||'';
// Playwright writes -1 for a request without an answer, browsers write 0.
const statusOf=r=>r.status===-1?0:Number.isInteger(r.status)&&(r.status===0||r.status>=100&&r.status<=599)?r.status:null;
const methodOf=r=>/^[A-Z]{1,20}$/.test(text(r.method).toUpperCase())?r.method.toUpperCase():'Other';
function bytesOf(r){
 const sent=amount(r._transferSize);if(sent!==null)return sent;
 const head=amount(r.headersSize),body=amount(r.bodySize);
 return head!==null&&body!==null?head+body:null;
}

// HAR 1.2 counts TLS inside "connect", but some tools write it beside. The total time of the entry tells which.
function timingsOf(e){
 const t=isRecord(e.timings)?e.timings:{},p=Object.fromEntries(['blocked','dns','connect','ssl','send','wait','receive'].map(k=>[k,amount(t[k],864e5)]));
 const ssl=p.ssl??0,rest=['blocked','dns','connect','send','wait','receive'].reduce((n,k)=>n+(p[k]??0),0),total=amount(e.time,864e5);
 const beside=ssl>0&&(ssl>(p.connect??0)||total!==null&&Math.abs(total-rest-ssl)<Math.abs(total-rest));
 return {p,tlsInside:!beside,setup:(p.blocked??0)+(p.dns??0)+(p.connect??0)+(p.send??0)+(beside?ssl:0)};
}

export function listRequests(har,reveal=false){
 const entries=har.log.entries;let first=Infinity;
 for(const e of entries)if(isEntry(e)){const t=when(e.startedDateTime);if(t!==null&&t<first)first=t}
 const rows=[];
 for(const [index,e] of entries.entries()){
  if(!isEntry(e))continue;
  const started=when(e.startedDateTime),{p,setup}=timingsOf(e);
  const mime=text(isRecord(e.response.content)?e.response.content.mimeType:'').toLowerCase();
  const url=reveal?text(e.request.url)||'(no address)':maskUrl(e.request.url);
  rows.push({index,method:methodOf(e.request),status:statusOf(e.response),error:errorCode(e),...splitUrl(url),type:kind(e,mime),
   startMs:started===null?null:started-first,timeMs:round(amount(e.time,864e5)),bytes:bytesOf(e.response),
   phases:{setup:round(setup),wait:round(p.wait??0),receive:round(p.receive??0)}});
 }
 return rows;
}

export function summarize(rows){
 let bytes=0,known=0,failed=0,noResponse=0,span=0;
 for(const r of rows){
  if(r.bytes!==null){bytes+=r.bytes;known++}
  if(r.status>=400)failed++;
  if(r.status===0)noResponse++;
  if(r.startMs!==null)span=Math.max(span,r.startMs+(r.timeMs??0));
 }
 return {requests:rows.length,failed,noResponse,bytes:known?bytes:null,unknownSizes:rows.length-known,spanMs:round(span)};
}

const KEPT_HEADERS=new Set(['accept','accept-encoding','accept-language','accept-ranges','access-control-allow-credentials','access-control-allow-headers','access-control-allow-methods','access-control-expose-headers','access-control-max-age','access-control-request-headers','access-control-request-method','age','allow','alt-svc','cache-control','cf-cache-status','connection','content-encoding','content-language','content-length','content-type','cross-origin-embedder-policy','cross-origin-opener-policy','cross-origin-resource-policy','date','expires','host','last-modified','pragma','priority','referrer-policy','retry-after','sec-ch-ua','sec-ch-ua-mobile','sec-ch-ua-platform','sec-fetch-dest','sec-fetch-mode','sec-fetch-site','sec-fetch-user','server','strict-transport-security','transfer-encoding','upgrade','upgrade-insecure-requests','user-agent','vary','x-cache','x-content-type-options','x-frame-options',':method',':scheme',':status',':authority']);
const URL_HEADERS=new Set(['origin','referer','location','content-location','access-control-allow-origin']);
function mimeType(value){
 const short=text(value).trim().slice(0,200),m=/^([\w.+-]+\/[\w.+-]+)\s*(?:;|$)/.exec(short);
 if(!m)return '';
 const charset=/;\s*charset="?([\w-]{1,20})"?\s*(?:;|$)/i.exec(short);
 return m[1]+(charset?'; charset='+charset[1]:'');
}
function cleanHeaders(headers,note){
 return list(headers).map(h=>{
  const raw=text(h.name),value=text(h.value),key=raw.toLowerCase();
  const name=/^:?[\w!#$%&'*+.^`|~-]{1,100}$/.test(raw)&&!looksSecret(raw)?raw:REMOVED;
  if(!value)return {name,value:''};
  if(URL_HEADERS.has(key))return {name,value:/^(?:\*|null)$/.test(value)?value:maskUrl(value,note)};
  const kept=key==='content-type'?mimeType(value):KEPT_HEADERS.has(key)&&!looksSecret(value)?value:'';
  if(kept)return {name,value:kept};
  if(value!==REMOVED)note('header');
  return {name,value:REMOVED};
 });
}
const queryOf=url=>{const at=url.indexOf('?');return at<0?[]:url.slice(at+1).split('#')[0].split('&').filter(Boolean).map(p=>{const i=p.indexOf('=');return {name:decoded(i<0?p:p.slice(0,i)),value:i<0?'':decoded(p.slice(i+1))}})};
const protocol=x=>/^(?:http\/\d(?:\.\d)?|h2c?|h3(?:-\d+)?|spdy\/\d)$/i.test(text(x))?x:'';
const REASONS=new Set(['OK','Created','Accepted','No Content','Partial Content','Moved Permanently','Found','See Other','Not Modified','Temporary Redirect','Permanent Redirect','Bad Request','Unauthorized','Forbidden','Not Found','Method Not Allowed','Conflict','Gone','Too Many Requests','Internal Server Error','Bad Gateway','Service Unavailable','Gateway Timeout','Internal Redirect']);
const size=x=>amount(x)??-1;
const label=x=>/^[\w .()-]{1,40}$/.test(text(x))&&!looksSecret(x)?x:'';
const isoTime=x=>{const t=when(x);return t===null?'':new Date(t).toISOString()};

function cleanEntry(e,pageIds,removed){
 const note=what=>{removed[what==='header'?'headers':what==='query'?'queryValues':'addressParts']++};
 const {request:q,response:r}=e,url=maskUrl(q.url,note),content=isRecord(r.content)?r.content:{},t=isRecord(e.timings)?e.timings:{};
 removed.cookies+=list(q.cookies).length+list(r.cookies).length;
 if(isRecord(q.postData)&&(text(q.postData.text)||list(q.postData.params).length))removed.bodies++;
 if(text(content.text))removed.bodies++;
 const out={startedDateTime:isoTime(e.startedDateTime),time:amount(e.time)??-1,
  request:{method:methodOf(q),url,httpVersion:protocol(q.httpVersion),headers:cleanHeaders(q.headers,note),queryString:queryOf(url),cookies:[],headersSize:size(q.headersSize),bodySize:size(q.bodySize)},
  response:{status:statusOf(r)??0,statusText:REASONS.has(r.statusText)?r.statusText:'',httpVersion:protocol(r.httpVersion),headers:cleanHeaders(r.headers,note),cookies:[],content:{size:size(content.size),mimeType:mimeType(content.mimeType)},redirectURL:maskUrl(text(r.redirectURL),note),headersSize:size(r.headersSize),bodySize:size(r.bodySize)},
  cache:{},timings:Object.fromEntries(['blocked','dns','connect','ssl','send','wait','receive'].map(k=>[k,size(t[k])]))};
 if(isRecord(q.postData)&&mimeType(q.postData.mimeType))out.request.postData={mimeType:mimeType(q.postData.mimeType),text:''};
 if(amount(r._transferSize)!==null)out.response._transferSize=r._transferSize;
 if(errorCode(e))out.response._error=errorCode(e);
 if(/^[a-z-]{1,20}$/.test(text(e._resourceType)))out._resourceType=e._resourceType;
 if(pageIds.has(e.pageref))out.pageref=pageIds.get(e.pageref);
 return out;
}
export function cleanHar(har){
 const {log}=har,removed={cookies:0,headers:0,queryValues:0,addressParts:0,bodies:0,malformed:0},pageIds=new Map();
 const pages=list(log.pages).map((p,i)=>{
  const id='page_'+(i+1),t=isRecord(p.pageTimings)?p.pageTimings:{};pageIds.set(p.id,id);
  return {startedDateTime:isoTime(p.startedDateTime),id,title:REMOVED,pageTimings:{onContentLoad:size(t.onContentLoad),onLoad:size(t.onLoad)}};
 });
 const entries=[];
 for(const e of log.entries)if(isEntry(e))entries.push(cleanEntry(e,pageIds,removed));else removed.malformed++;
 const creator=isRecord(log.creator)?log.creator:{};
 return {har:{log:{version:'1.2',creator:{name:label(creator.name),version:label(creator.version)},pages,entries}},removed};
}

function body(value,mime,reveal,encoding){
 const s=text(value);if(!s)return null;
 const out={length:s.length,mimeType:mimeType(mime),encoded:encoding==='base64'};
 return reveal&&!out.encoded?{...out,text:s.slice(0,MAX_BODY_PREVIEW),cut:s.length>MAX_BODY_PREVIEW}:out;
}
export function requestDetail(har,index,reveal=false){
 const e=har.log.entries[index];if(!isEntry(e))return null;
 const {request:q,response:r}=e,url=reveal?text(q.url):maskUrl(q.url),content=isRecord(r.content)?r.content:{},post=isRecord(q.postData)?q.postData:{},{p,tlsInside}=timingsOf(e);
 const headers=h=>reveal?list(h).map(x=>({name:text(x.name),value:text(x.value)})):cleanHeaders(h,()=>{});
 return {url,protocol:protocol(r.httpVersion)||protocol(q.httpVersion),query:queryOf(url),requestHeaders:headers(q.headers),responseHeaders:headers(r.headers),
  requestBody:body(post.text||list(post.params).map(p=>text(p.name)+'='+text(p.value)).join('&'),post.mimeType,reveal),
  responseBody:body(content.text,content.mimeType,reveal,content.encoding),
  timings:['blocked','dns','connect','ssl','send','wait','receive'].map(k=>({phase:k,ms:round(p[k])})),tlsInside};
}
