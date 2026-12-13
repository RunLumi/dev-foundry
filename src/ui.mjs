import {catalog} from './registry.mjs';
const $ = s=>document.querySelector(s);
const search=$('#search');
if(search){const cards=[...document.querySelectorAll('[data-search]')];search.addEventListener('input',()=>{const q=search.value.toLowerCase().trim();let count=0;for(const c of cards){c.hidden=!c.dataset.search.includes(q);if(!c.hidden)count++}$('#count').textContent=count+' tools';for(const s of document.querySelectorAll('[data-category]'))s.hidden=![...s.querySelectorAll('[data-search]')].some(c=>!c.hidden);});}
const form=$('#tool-form');
if(form){
 const tool=catalog.find(t=>t.id===form.dataset.tool);
 const output=$('#output'),status=$('#status'),run=$('#run'),copy=$('#copy'),download=$('#download');
 let worker,timer,last=null;
 function stop(){clearTimeout(timer);worker?.terminate();worker=null;run.disabled=false;}
 function node(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);return e}
 function show(result){output.replaceChildren();const facts=node('div');facts.className='facts';for(const [k,v] of Object.entries(result)){if(v===null||typeof v!=='object'){const item=node('div');item.append(node('span',k.replace(/([a-z])([A-Z])/g,'$1 $2')),node('strong',v===null?'—':v));facts.append(item)}}if(facts.childNodes.length)output.append(facts);
 for(const [k,v] of Object.entries(result)){if(!Array.isArray(v)||!v.length||!v.every(x=>x&&typeof x==='object'&&!Array.isArray(x)))continue;const columns=[...new Set(v.slice(0,100).flatMap(x=>Object.keys(x)))].slice(0,20);if(!columns.length)continue;output.append(node('h3',k));const wrap=node('div');wrap.className='table-wrap';const table=node('table'),head=node('thead'),tr=node('tr');columns.forEach(c=>tr.append(node('th',c)));head.append(tr);table.append(head);const body=node('tbody');for(const row of v.slice(0,100)){const line=node('tr');for(const c of columns){const value=row[c];line.append(node('td',value===undefined?'':typeof value==='object'?JSON.stringify(value):value))}body.append(line)}table.append(body);wrap.append(table);output.append(wrap);if(v.length>100)output.append(node('p','First 100 rows shown. Full output is in JSON.'));}
 const details=node('details');details.append(node('summary','Raw JSON result'));const pre=node('pre',JSON.stringify(result,null,2));details.append(pre);output.append(details);if(!facts.childNodes.length&&output.childNodes.length===1)details.open=true;
 }
 function execute(){stop();last=null;copy.disabled=download.disabled=true;run.disabled=true;status.textContent='Running locally…';output.replaceChildren();const input=Object.fromEntries(new FormData(form).entries());if(JSON.stringify(input).length>1200000){status.textContent='Input exceeds size limit.';stop();return}worker=new Worker('/dev/assets/worker.mjs',{type:'module'});worker.onmessage=({data})=>{stop();if(data.ok){last=data.result;show(data.result);status.textContent='Complete · processed on this device';copy.disabled=download.disabled=false;}else{status.textContent='Error: '+data.error}};worker.onerror=()=>{stop();status.textContent='Tool failed to initialize or execute.'};timer=setTimeout(()=>{stop();status.textContent='Execution timed out after 8 seconds.'},8000);worker.postMessage({id:tool.id,input});}
 form.addEventListener('submit',e=>{e.preventDefault();execute()});
 $('#reset').addEventListener('click',()=>{stop();form.reset();last=null;output.replaceChildren();copy.disabled=download.disabled=true;status.textContent='Example restored.'});
 copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(JSON.stringify(last,null,2));status.textContent='Copied. Review for sensitive data before sharing.'}catch{status.textContent='Clipboard unavailable. Use download.'}});
 download.addEventListener('click',()=>{if(last===null)return;const url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:'application/json'}));const a=node('a');a.href=url;a.download=tool.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
 $('#share').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(location.origin+location.pathname);status.textContent='Tool link copied (inputs excluded).'}catch{status.textContent='Copy the URL from your address bar.'}});
}
