import {rankTools,cleanCatalog} from './palette-policy.mjs';
const dialog=document.querySelector('#tool-launcher'),trigger=document.querySelector('#launcher-open');
if(dialog&&trigger&&typeof dialog.showModal==='function'){
 const input=dialog.querySelector('input'),list=dialog.querySelector('#launcher-results'),status=dialog.querySelector('#launcher-status'),close=dialog.querySelector('#launcher-close');
 let catalog=null,pending=null,returnFocus=null;
 function render(){
  if(!catalog)return;
  const results=rankTools(catalog,input.value);list.replaceChildren();
  for(const t of results){const a=document.createElement('a');a.href='/dev-tools/'+t.id+'/';a.className='launcher-item';const title=document.createElement('strong');title.textContent=t.title;const category=document.createElement('small');category.textContent=t.category;a.append(title,category);const li=document.createElement('li');li.append(a);list.append(li)}
  status.textContent=results.length?results.length+' matching tools':'No matches. Try another keyword.';
 }
 async function load(){
  if(catalog)return;
  if(!pending)pending=(async()=>{const r=await fetch('/dev-tools/catalog.json',{credentials:'omit'});if(!r.ok)throw Error('Catalog unavailable');const c=cleanCatalog(await r.json());if(!c.length)throw Error('Empty catalog');catalog=c;})().finally(()=>{pending=null});
  await pending;
 }
 async function open(){if(dialog.open)return;returnFocus=document.activeElement;dialog.showModal();input.value='';input.focus();list.replaceChildren();status.textContent='Loading tools…';try{await load();if(dialog.open)render()}catch{if(dialog.open)status.textContent='Catalog unavailable. Browse All tools instead.'}}
 trigger.disabled=false;trigger.addEventListener('click',open);close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{if(returnFocus instanceof HTMLElement&&returnFocus.isConnected)returnFocus.focus()});
 input.addEventListener('input',render);
 dialog.addEventListener('keydown',e=>{
  if(e.isComposing)return;const items=[...list.querySelectorAll('a')],index=items.indexOf(document.activeElement);
  if(e.key==='ArrowDown'){e.preventDefault();items[Math.min(index+1,items.length-1)]?.focus()}
  else if(e.key==='ArrowUp'){e.preventDefault();if(index<=0)input.focus();else items[index-1]?.focus()}
  else if(e.key==='Enter'&&document.activeElement===input&&items.length){e.preventDefault();items[0].click()}
 });
 document.addEventListener('keydown',e=>{if(!e.isComposing&&(e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='k'){e.preventDefault();if(dialog.open)dialog.close();else void open()}});
}
