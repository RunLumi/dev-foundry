import {searchMatches,cleanPins} from './navigation-policy.mjs';
const $=s=>document.querySelector(s),search=$('#search'),form=$('#tool-form');
const storageKey='lumi-dev:pinned-slugs:v1';
const cards=[...document.querySelectorAll('[data-search][data-tool-id]')];
const allowed=new Set(cards.map(x=>x.dataset.toolId));
function read(){try{const v=JSON.parse(localStorage.getItem(storageKey)||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/.test(x)).slice(0,24):[]}catch{return []}}
function store(ids){try{localStorage.setItem(storageKey,JSON.stringify(ids));return true}catch{return false}}
if(search){
 const count=$('#count'),empty=$('#no-results'),featured=$('#featured'),pinned=$('#pinned-tools'),pinList=$('#pinned-list'),filter=$('#category-filter');
 function renderPins(){const ids=cleanPins(read(),allowed);pinList.replaceChildren();for(const id of ids){const card=cards.find(x=>x.dataset.toolId===id),a=document.createElement('a');a.href=card.getAttribute('href');a.textContent=card.querySelector('strong').textContent;pinList.append(a)}pinned.hidden=ids.length===0||!!search.value.trim()||filter.value!=='';}
 function update(){const q=search.value.trim(),category=filter.value;let n=0;for(const c of cards){c.hidden=!searchMatches(c.dataset.search,q)||(category!==''&&c.dataset.toolCategory!==category);if(!c.hidden)n++}for(const section of document.querySelectorAll('[data-category]'))section.hidden=![...section.querySelectorAll('[data-tool-id]')].some(c=>!c.hidden);featured.hidden=!!q||!!category;count.textContent=n+' tools';empty.hidden=n!==0;renderPins()}
 search.addEventListener('input',update);filter.addEventListener('change',update);
 search.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();cards.find(x=>!x.hidden)?.focus()}if(e.key==='Escape'){search.value='';filter.value='';update()}});
 document.addEventListener('keydown',e=>{if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!(e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable]'))){e.preventDefault();search.focus()}});
 window.addEventListener('storage',e=>{if(e.key===storageKey)renderPins()});update();
}
if(form){
 const id=form.dataset.tool,button=$('#pin-tool'),status=$('#pin-status');
 function paint(){const pinned=read().includes(id);button.textContent=pinned?'Unpin tool':'Pin tool';button.setAttribute('aria-pressed',String(pinned));}
 button.addEventListener('click',()=>{const pins=read(),next=pins.includes(id)?pins.filter(x=>x!==id):[id,...pins.filter(x=>x!==id)].slice(0,24);if(store(next)){paint();status.textContent='Pinned tool preferences stay in this browser.'}else status.textContent='Browser storage unavailable.'});window.addEventListener('storage',e=>{if(e.key===storageKey)paint()});paint();
}
