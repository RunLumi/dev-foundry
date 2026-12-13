import './palette.mjs';
import './navigation.mjs';
import './offline-ui.mjs';
import {findScenario} from './scenarios.mjs';
const domTools=new Set(['mermaid-editor','architecture-designer','svg-inspector','css-animation']);
const $ = s=>document.querySelector(s);
const form=$('#tool-form');
if(form){
 const tool={id:form.dataset.tool};
 const selected=findScenario(tool.id,new URLSearchParams(location.search).get('scenario'));
 const output=$('#output'),status=$('#status'),run=$('#run'),copy=$('#copy'),download=$('#download');
 let worker,timer,last=null,previewURL=null,revision=0;const cancel=$('#cancel'),markdown=$('#markdown'),svgDownload=$('#download-svg');run.disabled=false;
 const scenarioShare=$('#share-scenario');
 const patchDownload=$('#download-patch'),reverseDownload=$('#download-reverse'),documentDownload=$('#download-document');
 if(selected){for(const [key,value] of Object.entries(selected.values)){const field=form.elements.namedItem(key);if(field instanceof HTMLInputElement||field instanceof HTMLTextAreaElement)field.value=String(value)}status.textContent='Public example loaded: '+selected.title;scenarioShare.hidden=false;}
 function invalidate(){revision++;stop();clearResult();scenarioShare.hidden=true;status.textContent='Inputs changed. Run again for an updated result.'}
 form.addEventListener('input',e=>{if(!(e.target instanceof HTMLInputElement&&e.target.type==='file'))invalidate()});
 for(const picker of form.querySelectorAll('[data-import-field]')){
  picker.disabled=false;
  picker.addEventListener('change',async()=>{
   const file=picker.files?.[0];if(!file)return;
   invalidate();const current=revision;
   try{
    if(file.size>1000000)throw Error('File exceeds 1 MB');
    const value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(current!==revision)return;
    const target=form.elements.namedItem(picker.dataset.importField);
    if(!(target instanceof HTMLTextAreaElement))throw Error('Invalid file target');
    target.value=value;target.dispatchEvent(new Event('input',{bubbles:true}));
    status.textContent='Local file loaded. Run when ready.';
   }catch(e){if(current===revision)status.textContent='File error: '+e.message}
   finally{picker.value=''}
  });
 }
 for(const button of form.querySelectorAll('[data-clear-field]')){
  button.disabled=false;button.addEventListener('click',()=>{const target=form.elements.namedItem(button.dataset.clearField);if(!(target instanceof HTMLTextAreaElement))return;target.value='';target.dispatchEvent(new Event('input',{bubbles:true}));target.focus()});
 }
 form.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){e.preventDefault();execute()}});
 scenarioShare.addEventListener('click',async()=>{if(!selected||scenarioShare.hidden)return;const url=new URL(location.pathname,location.origin);url.searchParams.set('scenario',selected.id);try{await navigator.clipboard.writeText(url.href);status.textContent='Public example link copied. Custom inputs excluded.'}catch{status.textContent='Copy the example URL from the address bar.'}});
 function stop(){clearTimeout(timer);worker?.terminate();worker=null;run.disabled=false;cancel.disabled=true;}function clearResult(){last=null;copy.disabled=download.disabled=markdown.disabled=true;svgDownload.hidden=true;patchDownload.hidden=reverseDownload.hidden=documentDownload.hidden=true;if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null}output.replaceChildren();}
 function node(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);return e}
 function show(result){patchDownload.hidden=!Array.isArray(result.patch);reverseDownload.hidden=!Array.isArray(result.reversePatch);documentDownload.hidden=!Object.hasOwn(result,'document');markdown.disabled=false;svgDownload.hidden=typeof result.svg!=='string';if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null}output.replaceChildren();if(result.svg){const img=node('img');previewURL=URL.createObjectURL(new Blob([result.svg],{type:'image/svg+xml'}));img.src=previewURL;img.alt='Rendered diagram';img.className='diagram';output.append(img)}if(tool.id==='css-animation'){const stage=node('div');stage.className='animation-stage';const box=node('div','Lumi');box.className='animation-box';stage.append(box);output.append(stage);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)box.animate([{transform:'translateX(0)'},{transform:'translateX('+result.distance+'px)'}],{duration:result.duration,easing:result.easing,iterations:Infinity,direction:'alternate'});}const facts=node('div');facts.className='facts';for(const [k,v] of Object.entries(result)){if(v===null||typeof v!=='object'){const item=node('div');item.append(node('span',k.replace(/([a-z])([A-Z])/g,'$1 $2')),node('strong',v===null?'—':v));facts.append(item)}}if(facts.childNodes.length)output.append(facts);
 for(const [k,v] of Object.entries(result)){if(!Array.isArray(v)||!v.length||!v.every(x=>x&&typeof x==='object'&&!Array.isArray(x)))continue;const columns=[...new Set(v.slice(0,100).flatMap(x=>Object.keys(x)))].slice(0,20);if(!columns.length)continue;output.append(node('h3',k));const wrap=node('div');wrap.className='table-wrap';const table=node('table'),head=node('thead'),tr=node('tr');columns.forEach(c=>tr.append(node('th',c)));head.append(tr);table.append(head);const body=node('tbody');for(const row of v.slice(0,100)){const line=node('tr');for(const c of columns){const value=row[c];line.append(node('td',value===undefined?'':typeof value==='object'?JSON.stringify(value):value))}body.append(line)}table.append(body);wrap.append(table);output.append(wrap);if(v.length>100)output.append(node('p','First 100 rows shown. Full output is in JSON.'));}
 const timeline=result.timeline||result.rounds||result.attemptsByRound;if(Array.isArray(timeline)&&timeline.length>1){const numeric=['backlog','expectedCalls','expectedRequests','tokens','allowed','rejected','completed'].filter(k=>timeline.every(row=>Number.isFinite(row[k])));if(numeric.length){const key=numeric[0],vals=timeline.map(x=>x[key]),max=Math.max(1,...vals),chart=node('div');chart.className='chart';chart.setAttribute('role','img');chart.setAttribute('aria-label',key+' from '+vals[0]+' to '+vals.at(-1)+', maximum '+Math.max(...vals));const heading=node('h3',key.replace(/([a-z])([A-Z])/g,'$1 $2')+' over time');chart.append(heading);const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 640 180');svg.setAttribute('aria-hidden','true');const line=document.createElementNS(ns,'polyline');line.setAttribute('points',vals.map((x,i)=>(10+620*i/(vals.length-1))+','+(165-150*x/max)).join(' '));line.setAttribute('fill','none');line.setAttribute('stroke','currentColor');line.setAttribute('stroke-width','2.5');svg.append(line);chart.append(svg,node('p','Start '+vals[0]+' · End '+vals.at(-1)+' · Peak '+Math.max(...vals)));output.append(chart)}}const details=node('details');details.append(node('summary','Raw JSON result'));const pre=node('pre',JSON.stringify(result,null,2));details.append(pre);output.append(details);if(!facts.childNodes.length&&output.childNodes.length===1)details.open=true;
 }
 async function execute(){if(run.disabled)return;stop();clearResult();const current=++revision;run.disabled=true;cancel.disabled=false;status.textContent='Running locally…';output.replaceChildren();const input=Object.fromEntries(new FormData(form).entries());if(JSON.stringify(input).length>1200000){status.textContent='Input exceeds size limit.';stop();return}if(domTools.has(tool.id)){try{const {runDom}=await import('./dom-tools.mjs');const result=await runDom(tool.id,input);if(current!==revision)return;last=result;show(last);status.textContent='Complete · processed on this device';copy.disabled=download.disabled=false;}catch(e){if(current===revision)status.textContent='Error: '+e.message}finally{if(current===revision)stop()}return}try{worker=new Worker('/dev/assets/worker.mjs',{type:'module'})}catch{stop();status.textContent='Unable to start local execution.';return}worker.onmessage=({data})=>{if(current!==revision)return;stop();if(data.ok){last=data.result;show(data.result);status.textContent='Complete · processed on this device';copy.disabled=download.disabled=false;}else{status.textContent='Error: '+data.error}};worker.onerror=()=>{if(current!==revision)return;stop();status.textContent='Tool failed to initialize or execute.'};timer=setTimeout(()=>{stop();status.textContent='Execution timed out after 15 seconds.'},15000);worker.postMessage({id:tool.id,input});}
 form.addEventListener('submit',e=>{e.preventDefault();execute()});
 cancel.addEventListener('click',()=>{revision++;stop();clearResult();status.textContent='Cancelled.'});
 $('#reset').addEventListener('click',()=>{revision++;stop();form.reset();scenarioShare.hidden=true;clearResult();status.textContent='Default example restored.'});
 copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(JSON.stringify(last,null,2));status.textContent='Copied. Review for sensitive data before sharing.'}catch{status.textContent='Clipboard unavailable. Use download.'}});
 download.addEventListener('click',()=>{if(last===null)return;const url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:'application/json'}));const a=node('a');a.href=url;a.download=tool.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
 function save(content,type,name){const url=URL.createObjectURL(new Blob([content],{type}));const a=node('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 svgDownload.addEventListener('click',()=>{if(typeof last?.svg==='string')save(last.svg,'image/svg+xml',tool.id+'.svg')});
 patchDownload.addEventListener('click',()=>{if(Array.isArray(last?.patch))save(JSON.stringify(last.patch,null,2),'application/json-patch+json','forward.patch.json')});
 reverseDownload.addEventListener('click',()=>{if(Array.isArray(last?.reversePatch))save(JSON.stringify(last.reversePatch,null,2),'application/json-patch+json','reverse.patch.json')});
 documentDownload.addEventListener('click',()=>{if(last&&Object.hasOwn(last,'document'))save(JSON.stringify(last.document,null,2),'application/json','document.json')});
 markdown.addEventListener('click',async()=>{if(!last)return;const fence='`'.repeat(Math.max(3,...(JSON.stringify(last).match(/`+/g)||[]).map(x=>x.length+1)));const text='# Lumi Dev: '+tool.id+'\n\n'+location.origin+location.pathname+'\n\n'+fence+'json\n'+JSON.stringify(last,null,2)+'\n'+fence+'\n';try{await navigator.clipboard.writeText(text);status.textContent='Report copied. Review before sharing.'}catch{save(text,'text/markdown',tool.id+'.md')}});
 $('#share').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(location.origin+location.pathname);status.textContent='Tool link copied (inputs excluded).'}catch{status.textContent='Copy the URL from your address bar.'}});
}
