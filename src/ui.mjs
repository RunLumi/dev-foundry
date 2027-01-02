import {serializeResult,previewText,resultNotices,tableSections,tableCSV,MAX_RESULT_CHARS} from './result-view.mjs';
import './palette.mjs';
import './navigation.mjs';
import './offline-ui.mjs';
import {findScenario} from './scenarios.mjs';
import {cidrMap,cidrTitles,cidrHeadings,listColumn} from './cidr-view.mjs';
import {composeView,composeSummary,selectLine} from './compose-view.mjs';
import {yamlView,yamlSummary} from './yaml-view.mjs';
import {schemaView,schemaSummary} from './schema-view.mjs';
const domTools=new Set(['mermaid-editor','architecture-designer','svg-inspector','css-animation']);
const $ = s=>document.querySelector(s);
if($('#har-viewer'))import('./har-viewer.mjs').catch(()=>{$('#har-status').textContent='The viewer could not start. Reload the page.'});
if($('#llm-picker'))import('./llm-picker.mjs').catch(()=>{$('#llm-status').textContent='The picker could not start. Reload the page.'});
if($('#db-viewer'))import('./sqlite-viewer.mjs').catch(()=>{$('#db-status').textContent='The viewer could not start. Reload the page.'});
const form=$('#tool-form');
if(form){
 const tool={id:form.dataset.tool};
 const summary={'docker-compose-visualizer':composeSummary,'json-yaml-converter':yamlSummary,'json-schema-validator':schemaSummary}[tool.id];
 const selected=findScenario(tool.id,new URLSearchParams(location.search).get('scenario'));
 const output=$('#output'),status=$('#status'),run=$('#run'),copy=$('#copy'),download=$('#download');
 let worker,timer,last=null,lastJSON=null,previewURL=null,revision=0;const cancel=$('#cancel'),markdown=$('#markdown'),svgDownload=$('#download-svg');run.disabled=false;
 const scenarioShare=$('#share-scenario');
 const patchDownload=$('#download-patch'),reverseDownload=$('#download-reverse'),documentDownload=$('#download-document');
 if(selected){for(const [key,value] of Object.entries(selected.values)){const field=form.elements.namedItem(key);if(field instanceof HTMLInputElement||field instanceof HTMLTextAreaElement||field instanceof HTMLSelectElement)field.value=String(value)}status.textContent='Public example loaded: '+selected.title;scenarioShare.hidden=false;}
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
 function stop(){clearTimeout(timer);worker?.terminate();worker=null;run.disabled=false;cancel.disabled=true;}function clearResult(){last=null;lastJSON=null;copy.disabled=download.disabled=markdown.disabled=true;svgDownload.hidden=true;patchDownload.hidden=reverseDownload.hidden=documentDownload.hidden=true;if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null}output.replaceChildren();}
 function node(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);return e}
 function show(result,json){patchDownload.hidden=!Array.isArray(result.patch);reverseDownload.hidden=!Array.isArray(result.reversePatch);documentDownload.hidden=!Object.hasOwn(result,'document');markdown.disabled=false;svgDownload.hidden=typeof result.svg!=='string';if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null}output.replaceChildren();if(result.svg){const img=node('img');previewURL=URL.createObjectURL(new Blob([result.svg],{type:'image/svg+xml'}));img.src=previewURL;img.alt='Rendered diagram';img.className='diagram';output.append(img)}if(tool.id==='css-animation'){const stage=node('div');stage.className='animation-stage';const box=node('div','Lumi');box.className='animation-box';stage.append(box);output.append(stage);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)box.animate([{transform:'translateX(0)'},{transform:'translateX('+result.distance+'px)'}],{duration:result.duration,easing:result.easing,iterations:Infinity,direction:'alternate'});}const notices=resultNotices(result);
 for(const group of notices){
  const box=node('section');box.className='result-notice';box.append(node('h3',group.key.replace(/([a-z])([A-Z])/g,'$1 $2')));
  const list=node('ul');for(const item of group.items)list.append(node('li',item));box.append(list);
  if(group.count>group.items.length)box.append(node('p','More notices are available in the full JSON export.'));
  output.append(box);
 }
 const composed=Boolean(summary);
 if(tool.id==='json-yaml-converter')output.append(yamlView(result,node,line=>selectLine(form.elements.namedItem('input'),line),save,text=>{status.textContent=text}));
 if(tool.id==='json-schema-validator')output.append(schemaView(result,node,(field,line)=>selectLine(form.elements.namedItem(field),line)));
 if(tool.id==='docker-compose-visualizer')output.append(composeView(result,node,line=>selectLine(form.elements.namedItem('compose'),line)));
 if(tool.id==='cron-explainer'){const meaning=node('p',result.meaning);meaning.className='result-meaning';output.prepend(meaning)}
 const subnets=tool.id==='cidr-calculator';
 if(subnets){const top=node('p',result.summary);top.className='result-meaning';const parts=[top];if(Array.isArray(result.map)&&result.map.length)parts.push(cidrMap(result.map,node));output.prepend(...parts)}
 const facts=node('div');facts.className=subnets?'facts cidr-facts':'facts';const noticeKeys=new Set([...notices.map(n=>n.key),...(tool.id==='cron-explainer'?['meaning']:subnets?['summary']:tool.id==='api-compatibility'?['coverage']:[])]);const scalars=composed?[]:Object.entries(result).filter(([k,v])=>!noticeKeys.has(k)&&(v===null||typeof v!=='object'));
 for(const [k,v] of scalars.slice(0,30)){const item=node('div');item.append(node('span',previewText(k,100).replace(/([a-z])([A-Z])/g,'$1 $2')),node('strong',previewText(v,300)));facts.append(item)}
 const plan=subnets&&(result.rangesRead>0||result.newSubnets?.length>0);
 if(facts.childNodes.length&&!plan)output.append(facts);
 if(tool.id==='api-compatibility'&&typeof result.coverage==='string'){const coverage=node('p',result.coverage);coverage.className='muted';output.append(coverage)}
 if(scalars.length>30)output.append(node('p','Additional fields are in the full JSON export.'));
 const sections=composed?[]:tableSections(result).filter(s=>!(subnets&&s.key==='map'));
 for(const {key,rows,columns} of sections.slice(0,8)){
  const title=node('h3',subnets?cidrTitles[key]??key:previewText(key,100));const tools=node('div');tools.className='table-actions';
  const csv=node('button','Download CSV');csv.type='button';csv.setAttribute('aria-label','Download '+previewText(key,100)+' CSV');
  csv.addEventListener('click',()=>{if(last!==result)return;try{save(tableCSV(rows,columns),'text/csv;charset=utf-8',tool.id+'-'+key.replace(/[^a-z0-9_-]/gi,'_').slice(0,60)+'.csv');status.textContent='CSV exported. Review sensitive values before sharing.'}catch(e){status.textContent='Export error: '+e.message}});
  tools.append(title,csv);output.append(tools);
  const column=subnets?listColumn[key]:undefined;
  if(column){const list=node('button','Copy list');list.type='button';list.setAttribute('aria-label','Copy list: '+cidrTitles[key]);list.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(rows.map(r=>r[column]).filter(Boolean).join(', '));status.textContent='List copied.'}catch{status.textContent='Clipboard unavailable. Use the CSV.'}});csv.before(list)}
  const shown=columns.slice(0,12),wrap=node('div');wrap.className=subnets?'table-wrap cidr-table':'table-wrap';const table=node('table'),head=node('thead'),tr=node('tr');
  shown.forEach(c=>{const th=node('th',subnets?cidrHeadings[c]??c:previewText(c,100));th.scope='col';tr.append(th)});head.append(tr);table.append(head);const body=node('tbody');
  for(const row of rows.slice(0,40)){const line=node('tr');for(const c of shown){const value=Object.hasOwn(row,c)?row[c]:undefined;line.append(node('td',subnets&&typeof value==='boolean'?(value?'yes':'no'):previewText(value)))};body.append(line)}
  table.append(body);wrap.append(table);output.append(wrap);
  const note=node('p','Preview: '+Math.min(40,rows.length)+' of '+rows.length+' rows, '+shown.length+' of '+columns.length+' columns. CSV includes the full table within export limits; JSON preserves values and types.');note.className='muted';if(!subnets||rows.length>40)output.append(note);
 }
 if(plan)output.append(node('h3',result.network?'The network':'Counts'),facts);
 if(sections.length>8)output.append(node('p','Additional tables are in the full JSON export.'));
 const timeline=result.timeline||result.rounds||result.attemptsByRound;if(Array.isArray(timeline)&&timeline.length>1&&timeline.length<=2000){const numeric=['backlog','expectedCalls','expectedRequests','tokens','allowed','rejected','completed'].filter(k=>timeline.every(row=>Number.isFinite(row[k])));if(numeric.length){const key=numeric[0],vals=timeline.map(x=>x[key]),max=Math.max(1,...vals),chart=node('div');chart.className='chart';chart.setAttribute('role','img');chart.setAttribute('aria-label',key+' from '+vals[0]+' to '+vals.at(-1)+', maximum '+Math.max(...vals));const heading=node('h3',key.replace(/([a-z])([A-Z])/g,'$1 $2')+' over time');chart.append(heading);const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 640 180');svg.setAttribute('aria-hidden','true');const line=document.createElementNS(ns,'polyline');line.setAttribute('points',vals.map((x,i)=>(10+620*i/(vals.length-1))+','+(165-150*x/max)).join(' '));line.setAttribute('fill','none');line.setAttribute('stroke','currentColor');line.setAttribute('stroke-width','2.5');svg.append(line);chart.append(svg,node('p','Start '+vals[0]+' · End '+vals.at(-1)+' · Peak '+Math.max(...vals)));output.append(chart)}}const details=node('details');details.append(node('summary','Raw JSON result'));const preview=json.length<=64000?JSON.stringify(result,null,2):json.slice(0,64000)+'… [preview truncated; use full JSON export]';const pre=node('pre',previewText(preview,64000));details.append(pre);output.append(details);if(!facts.childNodes.length&&output.childNodes.length===1)details.open=true;
 }
 function acceptJSON(json){
  try{if(typeof json!=='string'||json.length>MAX_RESULT_CHARS)throw Error('Invalid or oversized result');const result=JSON.parse(json);if(!result||typeof result!=='object'||Array.isArray(result))throw Error('Invalid result');last=result;lastJSON=json;show(result,json);status.textContent='Complete · '+(summary?summary(result)+' · ':'')+'processed on this device';copy.disabled=download.disabled=false;
   if(summary&&output.getBoundingClientRect().top>innerHeight*.75)$('#result-title').scrollIntoView({block:'start'});}
  catch(e){clearResult();status.textContent='Error: '+e.message}
 }
 async function execute(){if(run.disabled)return;stop();clearResult();const current=++revision;run.disabled=true;cancel.disabled=false;status.textContent='Running locally…';output.replaceChildren();const input=Object.fromEntries(new FormData(form).entries());if(tool.id==='cidr-calculator')input.picture='yes';if(JSON.stringify(input).length>1200000){status.textContent='Input exceeds size limit.';stop();return}if(domTools.has(tool.id)){try{const {runDom}=await import('./dom-tools.mjs');const result=await runDom(tool.id,input);if(current!==revision)return;acceptJSON(serializeResult(result));}catch(e){if(current===revision)status.textContent='Error: '+e.message}finally{if(current===revision)stop()}return}try{worker=new Worker('/dev-tools/assets/worker.mjs',{type:'module'})}catch{stop();status.textContent='Unable to start local execution.';return}worker.onmessage=({data})=>{if(current!==revision)return;stop();if(data.ok){acceptJSON(data.json);}else{status.textContent='Error: '+data.error}};worker.onerror=()=>{if(current!==revision)return;stop();status.textContent='Tool failed to initialize or execute.'};timer=setTimeout(()=>{revision++;stop();status.textContent='Execution timed out after 15 seconds.'},15000);worker.postMessage({id:tool.id,input});}
 form.addEventListener('submit',e=>{e.preventDefault();execute()});
 for(const button of document.querySelectorAll('[data-cron]')){button.disabled=false;button.addEventListener('click',()=>{const target=form.elements.namedItem('expression');target.value=button.dataset.cron;target.dispatchEvent(new Event('input',{bubbles:true}));const title=$('#result-title');title.tabIndex=-1;title.focus({preventScroll:true});title.scrollIntoView({block:'start'});execute()})}
 cancel.addEventListener('click',()=>{revision++;stop();clearResult();status.textContent='Cancelled.'});
 // The button with the id "reset" hides form.reset().
 $('#reset').addEventListener('click',()=>{revision++;stop();HTMLFormElement.prototype.reset.call(form);scenarioShare.hidden=true;clearResult();status.textContent='Default example restored.'});
 copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(lastJSON);status.textContent='Copied. Review for sensitive data before sharing.'}catch{status.textContent='Clipboard unavailable. Use download.'}});
 download.addEventListener('click',()=>{if(last===null)return;const url=URL.createObjectURL(new Blob([lastJSON],{type:'application/json'}));const a=node('a');a.href=url;a.download=tool.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
 function save(content,type,name){const url=URL.createObjectURL(new Blob([content],{type}));const a=node('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 svgDownload.addEventListener('click',()=>{if(typeof last?.svg==='string')save(last.svg,'image/svg+xml',tool.id+'.svg')});
 patchDownload.addEventListener('click',()=>{if(Array.isArray(last?.patch))save(JSON.stringify(last.patch,null,2),'application/json-patch+json','forward.patch.json')});
 reverseDownload.addEventListener('click',()=>{if(Array.isArray(last?.reversePatch))save(JSON.stringify(last.reversePatch,null,2),'application/json-patch+json','reverse.patch.json')});
 documentDownload.addEventListener('click',()=>{if(last&&Object.hasOwn(last,'document'))save(JSON.stringify(last.document,null,2),'application/json','document.json')});
 markdown.addEventListener('click',async()=>{if(lastJSON===null)return;const json=lastJSON;let longest=2;for(const m of json.matchAll(/`+/g))longest=Math.max(longest,m[0].length);if(longest>1000){status.textContent='Use JSON export for this unusually formatted result.';return}const fence='`'.repeat(longest+1);const text='# Lumi Dev: '+tool.id+'\n\n'+location.origin+location.pathname+'\n\n'+fence+'json\n'+json+'\n'+fence+'\n';try{await navigator.clipboard.writeText(text);status.textContent='Report copied. Review before sharing.'}catch{save(text,'text/markdown',tool.id+'.md')}});
 $('#share').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(location.origin+location.pathname);status.textContent='Tool link copied (inputs excluded).'}catch{status.textContent='Copy the URL from your address bar.'}});
}
