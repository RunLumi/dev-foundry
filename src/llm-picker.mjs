// The model picker on the memory calculator page. A link to an answer holds the choices after #, which browsers never send.
import {models,computers,capacity,fitModel,quantBits} from './llm-fit.mjs';
const $=id=>document.getElementById(id);
const computer=$('llm-computer'),context=$('llm-context'),ram=$('llm-ram'),only=$('llm-model'),list=$('llm-list'),status=$('llm-status');
const words={fits:'Fits',tight:'Tight',split:'Slow, needs RAM too',no:'Does not fit'};
const lowBits=best=>Boolean(best)&&best.verdict!=='split'&&quantBits(best.file)<4;
// Files under four bits come after the other models that fit.
const rank=best=>!best?4:best.verdict==='split'?3:lowBits(best)?2:best.verdict==='tight'?1:0;
const label=best=>best?words[best.verdict]+(lowBits(best)?', only at '+quantBits(best.file)+' bits':''):words.no;
const count=n=>n>=1000?Math.floor(n/1024)+'K':String(n);
function node(tag,text,className){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e}
function fileTable(files){
 const wrap=node('div',undefined,'table-wrap'),table=node('table',undefined,'llm-table'),head=node('tr'),thead=node('thead'),body=node('tbody');
 for(const h of ['File','Download','Memory needed','Result','Longest context']){const th=node('th',h);th.scope='col';head.append(th)}
 thead.append(head);
 for(const f of files){const tr=node('tr');for(const t of [f.file,f.downloadGB.toFixed(1)+' GB',f.neededGiB.toFixed(1)+' GiB',words[f.verdict],f.longestContext?count(f.longestContext):'–'])tr.append(node('td',t));body.append(tr)}
 table.append(thead,body);wrap.append(table);return wrap;
}
function row(model,fit,tokens,cpu,open){
 const {best,files}=fit,state=best?best.verdict:'no',details=node('details',undefined,'llm-model'),summary=node('summary');details.open=open;
 summary.append(node('strong',model.name),node('span',label(best),'llm-verdict '+state),
  node('span',best?best.file+', '+best.neededGiB.toFixed(1)+' GiB':'Smallest file needs '+files[0].neededGiB.toFixed(1)+' GiB','llm-best'),
  node('span',best?.longestContext?'up to '+count(best.longestContext)+' tokens':'','llm-room'));
 details.append(summary,fileTable(files));
 const notes=[];
 if(fit.context<tokens)notes.push('This model supports at most '+count(model.maxContext)+' tokens, so it is sized for that.');
 if(best&&quantBits(best.file)<4)notes.push('The best file that fits has only '+quantBits(best.file)+' bits for each weight. Expect worse answers than from the 4-bit file.');
 if(state==='split')notes.push('Part of the model runs from ordinary RAM on the processor, which is much slower.');
 if(cpu&&best)notes.push('Without a graphics card the processor does all the work. Prefer small models, or ones with "A3B" or similar in the name.');
 if(model.files[0][2])notes.push('The download includes an '+(model.files[0][2]/1e9).toFixed(1)+' GB or larger lookup table that llama.cpp reads from the disk as needed, so keep it on an SSD. It is not counted as memory. We sized this model from the source of llama.cpp, not from a run.');
 for(const n of notes)details.append(node('p',n));
 const p=node('p'),a=node('a','Files on Hugging Face');a.href='https://huggingface.co/'+model.repo;a.rel='noreferrer';p.append(a);details.append(p);
 const li=node('li');li.append(details);return li;
}
function render(){
 const c=computers.find(x=>x.id===computer.value)||computers[0],tokens=Number(context.value);
 $('llm-ram-field').hidden=c.kind!=='gpu';
 const room=capacity(c,Number(ram.value)),shown=only.value?models.filter(m=>m.id===only.value):models;
 const rows=shown.map(model=>({model,fit:fitModel(model,room,tokens)})).sort((a,b)=>rank(a.fit.best)-rank(b.fit.best));
 list.replaceChildren(...rows.map(r=>row(r.model,r.fit,tokens,c.kind==='cpu',shown.length===1)));
 const good=rows.filter(r=>['fits','tight'].includes(r.fit.best?.verdict)).length;
 const where=c.kind==='mac'?' for the graphics cores':c.kind==='cpu'?' after 4 GB for the system':'';
 status.textContent=shown.length===1?shown[0].name+': '+label(rows[0].fit.best)+'. About '+room.fast.toFixed(1)+' GiB usable'+where+'.':good+' of '+rows.length+' models fit in about '+room.fast.toFixed(1)+' GiB'+where+'.';
}
function link(){
 const p=new URLSearchParams({computer:computer.value,context:context.value});if(only.value)p.set('model',only.value);if(!$('llm-ram-field').hidden)p.set('ram',ram.value);
 return location.origin+location.pathname+'#'+p;
}
function load(){
 const p=new URLSearchParams(location.hash.slice(1));
 for(const [select,key] of [[computer,'computer'],[context,'context'],[only,'model'],[ram,'ram']])if([...select.options].some(o=>o.value===p.get(key)))select.value=p.get(key);
}
for(const s of [computer,context,ram,only]){s.disabled=false;s.addEventListener('change',()=>{render();$('llm-share-status').replaceChildren()})}
addEventListener('hashchange',()=>{if(location.hash.includes('computer=')){load();render()}});
const share=$('llm-share');share.disabled=false;
share.addEventListener('click',async()=>{const url=link(),a=node('a','Link to this answer');a.href=url;let copied=true;try{await navigator.clipboard.writeText(url)}catch{copied=false}$('llm-share-status').replaceChildren(copied?'Copied. ':'Copy this link: ',a)});
load();render();
