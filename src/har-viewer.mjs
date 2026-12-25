// The HAR viewer on /dev-tools/har-analyzer/. All reading happens in har-worker.mjs, on this device.
const PAGE=100;
const $=s=>document.querySelector(s);
const root=$('#har-viewer'),picker=$('#har-file'),status=$('#har-status'),results=$('#har-results'),listing=$('#har-list'),more=$('#har-more'),reveal=$('#har-reveal'),search=$('#har-search'),show=$('#har-show'),sort=$('#har-sort'),count=$('#har-count');
const PHASES={blocked:'Waiting to start',dns:'Finding the server (DNS)',connect:'Connecting',ssl:'Securing the connection (TLS)',send:'Sending',wait:'Waiting for the server',receive:'Downloading'};
let worker=null,sequence=0,pending=new Map(),rows=[],visible=[],shown=0,spanMs=0,open=new Set(),session=0;

function node(tag,className,content){const e=document.createElement(tag);if(className)e.className=className;if(content!==undefined)e.textContent=content;return e}
const number=x=>x.toLocaleString('en-US');
const ms=x=>x===null?'unknown':x>=10000?(x/1000).toFixed(1)+' s':x>=1000?(x/1000).toFixed(2)+' s':Math.round(x)+' ms';
const bytes=x=>x===null?'unknown':x>=1e6?(x/1e6).toFixed(1)+' MB':x>=1000?(x/1000).toFixed(1)+' kB':x+' B';
const plural=(n,word)=>number(n)+' '+word+(n===1?'':'s');
// Nothing is removed while looking: a value that is only hidden shows as dots.
const hiding=x=>reveal.checked?x:x.replaceAll('REMOVED','…');
const isFailed=r=>r.status===0||r.status>=400;

function stop(message){worker?.terminate();worker=null;for(const {reject} of pending.values())reject(Error(message));pending=new Map()}
function ask(action,data={}){
 if(!worker){
  worker=new Worker('/dev-tools/assets/har-worker.mjs',{type:'module'});
  worker.onmessage=({data})=>{const job=pending.get(data.id);pending.delete(data.id);if(data.error)job?.reject(Error(data.error));else job?.resolve(data.result)};
  worker.onerror=()=>close('The file could not be read. It may be too large for the memory of this device.');
 }
 const id=++sequence;return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});worker.postMessage({id,action,...data})});
}
function close(message){session++;root.removeAttribute('aria-busy');$('#har-clean-status').textContent='';stop('Closed');rows=[];visible=[];open=new Set();listing.replaceChildren();$('#har-summary').replaceChildren();results.hidden=true;reveal.checked=false;search.value='';show.value='all';sort.value='start';status.textContent=message}

async function load(action,data,name){
 close('Reading '+name+'…');const current=session;root.setAttribute('aria-busy','true');
 try{
  const result=await ask(action,data);if(current!==session)return;
  rows=result.rows;summary(result.summary);results.hidden=false;draw();
  status.textContent=rows.length?'Opened '+name+' on this device.':'This file holds no requests. Reload the page with the network panel open, then export again.';
  $('#har-title').focus({preventScroll:true});$('#har-title').scrollIntoView({block:'start'});
 }catch(e){if(current===session)close(e.message)}
 finally{if(current===session)root.removeAttribute('aria-busy')}
}
function summary(s){
 spanMs=s.spanMs;
 const facts=[['Requests',number(s.requests)],['Failed (400 or higher)',number(s.failed)],['No response',number(s.noResponse)],['Transferred',bytes(s.bytes)+(s.bytes!==null&&s.unknownSizes?' known':'')],['From first to last',ms(s.spanMs)]];
 $('#har-summary').replaceChildren(...facts.map(([k,v])=>{const box=node('div');box.append(node('span','',k),node('strong','',v));return box}));
}
function draw(){
 const words=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean),wanted=show.value;
 visible=rows.filter(r=>(wanted==='all'||(wanted==='failed'?isFailed(r):wanted==='redirect'?r.status>=300&&r.status<400&&r.status!==304:r.type===wanted))&&words.every(w=>(r.method+' '+r.status+' '+r.host+r.path+' '+r.type).toLowerCase().includes(w)));
 const key={slow:'timeMs',large:'bytes'}[sort.value];
 if(key)visible=[...visible].sort((a,b)=>(b[key]??-1)-(a[key]??-1)||a.index-b.index);
 else visible=[...visible].sort((a,b)=>(a.startMs??Infinity)-(b.startMs??Infinity)||a.index-b.index);
 shown=0;listing.replaceChildren();extend();
 count.textContent=plural(visible.length,'request')+(visible.length===rows.length?'':' of '+number(rows.length));
}
function extend(){
 const next=visible.slice(shown,shown+PAGE);listing.append(...next.map(item));shown+=next.length;
 more.hidden=shown>=visible.length;more.textContent='Show '+Math.min(PAGE,visible.length-shown)+' more';
}
function bar(r){
 const track=node('span','har-bar');track.setAttribute('aria-hidden','true');
 if(r.startMs===null||!r.timeMs||!spanMs)return track;
 const total=r.phases.setup+r.phases.wait+r.phases.receive,fill=node('span','har-fill');
 fill.style.left=Math.min(99,100*r.startMs/spanMs)+'%';fill.style.width=Math.max(.6,100*r.timeMs/spanMs)+'%';
 for(const k of ['setup','wait','receive']){const part=node('i','har-'+k);part.style.flexGrow=total?r.phases[k]/total:k==='wait'?1:0;fill.append(part)}
 track.append(fill);return track;
}
function item(r){
 const li=node('li'),button=node('button','har-row'),id='har-detail-'+r.index;button.type='button';button.setAttribute('aria-expanded','false');
 const code=node('span','har-code'+(isFailed(r)?' failed':''),r.status===null?'?':r.status===0?'none':String(r.status));
 const address=node('span','har-address');address.append(node('span','har-path',hiding(r.path)),node('span','har-host',r.host));
 const cells=[[code,'Status '],[node('span','har-method',r.method),''],[address,''],[node('span','har-type',r.type==='fetch'?'XHR/fetch':r.type),''],[node('span','har-size',bytes(r.bytes)),'size '],[node('span','har-time',ms(r.timeMs)),'time ']];
 for(const [cell,label] of cells){if(label)cell.prepend(node('span','sr-only',label));button.append(cell,' ')}
 button.append(bar(r));li.append(button);
 const panel=node('div','har-detail');panel.id=id;panel.hidden=true;button.setAttribute('aria-controls',id);li.append(panel);
 button.addEventListener('click',()=>{if(open.has(r.index)){open.delete(r.index);panel.hidden=true;button.setAttribute('aria-expanded','false')}else{open.add(r.index);expand(r,button,panel)}});
 if(open.has(r.index))expand(r,button,panel);
 return li;
}
function pairs(title,items){
 const box=node('details');box.append(node('summary','',title+' ('+items.length+')'));
 const dl=node('dl','har-pairs');for(const x of items)dl.append(node('dt','',hiding(x.name)),node('dd',!reveal.checked&&x.value==='REMOVED'?'hidden-value':'',!reveal.checked&&x.value==='REMOVED'?'hidden':hiding(x.value)||'(empty)'));
 box.append(dl);return box;
}
function bodyBlock(title,b){
 const box=node('details');box.append(node('summary','',title));
 const facts=(b.mimeType||'type unknown')+', '+plural(b.length,'character')+(b.encoded?', stored as base64':'');
 if(b.text===undefined)box.append(node('p','muted',facts+(b.encoded?'. Not shown as text.':'. Hidden. Turn on "Show hidden values" to read it.')));
 else box.append(node('p','muted',facts+(b.cut?'. The first 20,000 are shown.':'.')),node('pre','',b.text));
 return box;
}
async function expand(r,button,panel){
 button.setAttribute('aria-expanded','true');panel.hidden=false;panel.replaceChildren(node('p','muted','Reading…'));
 const current=session;
 try{
  const d=await ask('detail',{index:r.index,reveal:reveal.checked});if(current!==session||!d)return;
  const address=node('p','har-url');address.append(node('strong','',r.method+' '),hiding(d.url));
  const meaning=r.status===0?'No response was recorded'+(r.error?' ('+r.error+')':'')+'. The request may have been blocked, cancelled, or refused by a cross-origin rule.':'';
  const phases=node('ul','har-phases');for(const t of d.timings)if(t.ms)phases.append(node('li','',PHASES[t.phase]+(t.phase==='ssl'&&d.tlsInside?', part of connecting':'')+': '+ms(t.ms)));
  panel.replaceChildren(address);
  if(meaning)panel.append(node('p','',meaning));
  if(phases.childNodes.length)panel.append(phases);
  if(d.protocol)panel.append(node('p','muted','Protocol: '+d.protocol));
  if(d.query.length)panel.append(pairs('Query values',d.query));
  panel.append(pairs('Request headers',d.requestHeaders),pairs('Response headers',d.responseHeaders));
  if(d.requestBody)panel.append(bodyBlock('Request body',d.requestBody));
  if(d.responseBody)panel.append(bodyBlock('Response body',d.responseBody));
 }catch(e){if(current===session)panel.replaceChildren(node('p','',e.message))}
}
async function saveClean(){
 const button=$('#har-clean'),current=session;button.disabled=true;
 try{
  const {file,removed:x}=await ask('clean');if(current!==session)return;
  const url=URL.createObjectURL(file),a=node('a');a.href=url;a.download='cleaned.har';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
  $('#har-clean-status').textContent='Saved cleaned.har. Left out: '+[plural(x.cookies,'cookie'),plural(x.headers,'header value'),plural(x.queryValues,'query value'),plural(x.addressParts,'address part'),x.bodies===1?'1 body':number(x.bodies)+' bodies'].join(', ')+'. Host names, paths and short names in them stay: open the copy here and read the list before you send it.';
 }catch(e){if(current===session)$('#har-clean-status').textContent=e.message}
 finally{button.disabled=false}
}

picker.addEventListener('change',()=>{const file=picker.files?.[0];picker.value='';if(file)load('open',{file},file.name)});
$('#har-example').addEventListener('click',()=>load('example',{},'the example'));
$('#har-close').addEventListener('click',()=>{close('File closed.');picker.focus()});
$('#har-clean').addEventListener('click',saveClean);
more.addEventListener('click',()=>{const from=shown;extend();listing.children[from]?.querySelector('button').focus()});
for(const x of [show,sort])x.addEventListener('change',draw);
search.addEventListener('input',draw);
reveal.addEventListener('change',async()=>{const current=session;if(!reveal.checked)listing.replaceChildren();try{const result=await ask('rows',{reveal:reveal.checked});if(current!==session)return;rows=result.rows;draw()}catch(e){if(current===session)status.textContent=e.message}});
let depth=0;
const hasFile=e=>[...(e.dataTransfer?.types||[])].includes('Files');
root.addEventListener('dragenter',e=>{if(hasFile(e)){e.preventDefault();depth++;root.classList.add('dropping')}});
root.addEventListener('dragover',e=>{if(hasFile(e))e.preventDefault()});
root.addEventListener('dragleave',e=>{if(hasFile(e)&&--depth<=0){depth=0;root.classList.remove('dropping')}});
root.addEventListener('drop',e=>{if(!hasFile(e))return;e.preventDefault();depth=0;root.classList.remove('dropping');const file=e.dataTransfer.files[0];if(file)load('open',{file},file.name)});
for(const x of [picker,$('#har-example')])x.disabled=false;
