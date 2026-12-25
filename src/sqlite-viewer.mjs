// The file viewer on /dev-tools/sql-playground/. All reading happens in sqlite-worker.mjs, on this device.
import {quote,PAGE_ROWS,QUERY_ROWS} from './sqlite-file.mjs';
const $=s=>document.querySelector(s);
const root=$('#db-viewer'),picker=$('#db-file'),status=$('#db-status'),results=$('#db-results'),list=$('#db-tables'),grid=$('#db-grid'),search=$('#db-search'),count=$('#db-count'),detail=$('#db-row'),sqlBox=$('#db-sql'),sqlStatus=$('#db-sql-status'),sqlGrid=$('#db-sql-grid');
const runButton=$('#db-run'),cancelButton=$('#db-cancel');
let worker=null,sequence=0,pending=new Map(),session=0,source=null,fileName='',merged=false,edited=false,running=false,structureRun=0,current=null,typing;

function node(tag,className,content){const e=document.createElement(tag);if(className)e.className=className;if(content!==undefined)e.textContent=content;return e}
const number=x=>x.toLocaleString('en-US');
const plural=(n,word)=>number(n)+' '+word+(n===1?'':'s');
const bytes=x=>x>=1e6?(x/1e6).toFixed(1)+' MB':x>=1000?(x/1000).toFixed(1)+' kB':x+' bytes';
const safeName=x=>x.replace(/[^\p{L}\p{N}._-]+/gu,'_').slice(0,80)||'table';

function stop(){worker?.terminate();worker=null;for(const {reject} of pending.values())reject(Error('Stopped'));pending=new Map()}
function ask(action,data={}){
 if(!worker){
  worker=new Worker('/dev-tools/assets/sqlite-worker.mjs',{type:'module'});
  worker.onmessage=({data})=>{const job=pending.get(data.id);pending.delete(data.id);if(data.error)job?.reject(Error(data.error));else job?.resolve(data.result)};
  worker.onerror=()=>close('The database could not be read. It may be too large for the memory of this device.');
 }
 const id=++sequence;return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});worker.postMessage({id,action,...data})});
}
function save(file,name){const url=URL.createObjectURL(file),a=node('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)}
function closeRow(){for(const img of detail.querySelectorAll('img'))URL.revokeObjectURL(img.src);detail.replaceChildren();detail.hidden=true}
function close(message){
 session++;clearTimeout(typing);stop();current=null;edited=false;busy(false);root.removeAttribute('aria-busy');closeRow();
 for(const e of [list,grid,sqlGrid,$('#db-notices'),$('#db-structure-body')])e.replaceChildren();
 results.hidden=true;search.value='';sqlStatus.textContent='';$('#db-sql-csv').hidden=true;status.textContent=message;
}
async function load(next,message){
 close(message);source=next;const now=session;root.setAttribute('aria-busy','true');
 try{
  const db=await ask(next.files?'open':'example',next);if(now!==session)return false;
  fileName=db.name;merged=db.merged;$('#db-title').textContent=db.name==='the example'?'Example database':db.name;
  $('#db-facts').textContent=[bytes(db.bytes),plural(db.tables.filter(t=>t.type==='table').length,'table'),plural(db.tables.filter(t=>t.type==='view').length,'view')].join(' · ');
  $('#db-notices').replaceChildren(...db.notices.map(x=>node('p','db-notice',x)));
  drawTables(db.tables);results.hidden=false;
  status.textContent=next.files?'Opened '+db.name+' on this device. Your file is not changed.':'Opened the example, an invented shop.';
  const start=db.tables.find(t=>t.rows)||db.tables[0];
  sqlBox.value=start?'SELECT * FROM '+quote(start.name)+' LIMIT 100;':'SELECT sqlite_version();';
  if(start)await openTable(start.name);else{$('#db-table').hidden=true;status.textContent='This database has no tables.'}
  if(now!==session)return false;
  $('#db-title').focus({preventScroll:true});$('#db-title').scrollIntoView({block:'start'});return true;
 }catch(e){if(now===session)close(e.message);return false}
 finally{if(now===session)root.removeAttribute('aria-busy')}
}
function openFiles(files){
 files=[...files];if(!files.length)return;
 load({files},'Reading '+files.map(f=>f.name).join(' and ')+'…');
}
function drawTables(tables){
 list.replaceChildren(...tables.map(t=>{
  const li=node('li'),button=node('button');button.type='button';button.dataset.table=t.name;
  button.append(node('span','db-name',t.name),' ',node('span','db-rows',t.type==='view'?'view':t.rows===null?'':number(t.rows)));
  if(t.name===current?.table)button.setAttribute('aria-current','true');
  button.addEventListener('click',()=>{openTable(t.name)});li.append(button);return li;
 }));
}
async function openTable(table){
 clearTimeout(typing);search.value='';current={table,search:'',sort:null,descending:false,offset:0};
 for(const b of list.querySelectorAll('button'))if(b.dataset.table===table)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');
 // The rows of the table before must not stay clickable while this one loads.
 grid.replaceChildren();count.textContent='Reading…';$('#db-previous').disabled=$('#db-next').disabled=true;
 $('#db-table').hidden=false;$('#db-table-name').textContent=table;$('#db-structure').open=false;
 await Promise.all([refresh(),drawStructure(table)]);
}
// Only the newest request may draw: an older answer can arrive after another table was chosen.
async function refresh(change={}){
 const request=current={...current,...change};closeRow();
 try{
  const page=await ask('page',request);if(request!==current)return;
  current.offset=page.offset;current.sort=page.sort;drawGrid(grid,page.columns,page.rows,{caption:request.table,offset:page.offset,sortable:true});
  const last=page.offset+page.rows.length;
  count.textContent=page.total?'Rows '+number(page.offset+1)+' to '+number(last)+' of '+number(page.total):request.search?'No row contains this text.':'This table has no rows.';
  const back=$('#db-previous'),next=$('#db-next'),at=document.activeElement;back.disabled=!page.offset;next.disabled=last>=page.total;
  if(at===next&&next.disabled)back.focus();else if(at===back&&back.disabled)next.focus();
  $('#db-csv').disabled=false;
 }catch(e){if(request!==current)return;grid.replaceChildren();count.textContent=e.message;for(const id of ['#db-previous','#db-next','#db-csv'])$(id).disabled=true}
}
function drawGrid(target,columns,rows,{caption,offset=0,sortable=false}){
 const table=node('table'),head=node('tr'),body=node('tbody');table.append(node('caption','sr-only',caption));
 const corner=node('th','',sortable?'Row':'#');corner.scope='col';head.append(corner);
 for(const name of columns){
  const th=node('th');th.scope='col';
  if(sortable){
   const active=current.sort===name,button=node('button','',name);button.type='button';
   if(active){th.setAttribute('aria-sort',current.descending?'descending':'ascending');button.append(node('span','db-arrow',current.descending?' ↓':' ↑'));button.lastChild.setAttribute('aria-hidden','true')}
   button.addEventListener('click',async()=>{await refresh(!active?{sort:name,descending:false,offset:0}:current.descending?{sort:null,descending:false,offset:0}:{descending:true,offset:0});[...grid.querySelectorAll('th button')].find(b=>b.firstChild.data===name)?.focus()});
   th.append(button);
  }else th.textContent=name;
  head.append(th);
 }
 rows.forEach((row,i)=>{
  const tr=node('tr'),th=node('th');th.scope='row';
  if(sortable){const button=node('button','',number(offset+i+1));button.type='button';button.setAttribute('aria-label','Show row '+(offset+i+1)+' in full');button.addEventListener('click',()=>openRow(offset+i,button));th.append(button)}
  else th.textContent=number(i+1);
  tr.append(th,...row.map(c=>node('td','db-'+c.type,c.type==='blob'?'BLOB, '+plural(c.bytes,'byte'):c.text+(c.length?'…':''))));body.append(tr);
 });
 const thead=node('thead');thead.append(head);table.append(thead,body);target.replaceChildren(table);target.scrollLeft=0;
}
async function openRow(index,button){
 const request=current;
 try{
  const cells=await ask('row',{...request,index});if(request!==current)return;closeRow();
  const heading=node('h4','','Row '+number(index+1)),dl=node('dl','db-pairs'),shut=node('button','','Close row');heading.tabIndex=-1;shut.type='button';
  shut.addEventListener('click',()=>{closeRow();button.focus()});
  for(const c of cells){
   const dd=node('dd','db-'+c.type);
   if(c.type==='blob'){
    dd.append(node('p','','BLOB, '+plural(c.bytes,'byte')+(c.bytes?': '+c.text:'')));
    if(c.image){const img=node('img');img.alt='Picture stored in '+c.name;img.src=URL.createObjectURL(new Blob([c.data],{type:c.image}));dd.append(img)}
    if(c.bytes){const get=node('button','','Download');get.type='button';get.setAttribute('aria-label','Download '+c.name);get.addEventListener('click',()=>save(new Blob([c.data]),safeName(request.table+'-'+c.name+'-'+(index+1))+(c.image?'.'+c.image.slice(6):'.bin')));dd.append(get)}
   }else dd.textContent=c.text+(c.length?'… (the first 20,000 of '+number(c.length)+' characters)':'');
   dl.append(node('dt','',c.name),dd);
  }
  detail.append(heading,dl,shut);detail.hidden=false;heading.focus({preventScroll:true});heading.scrollIntoView({block:'nearest'});
 }catch(e){if(request===current)count.textContent=e.message}
}
async function drawStructure(table){
 const target=$('#db-structure-body'),mine=++structureRun;
 try{
  const s=await ask('structure',{table});if(mine!==structureRun)return;
  const ul=node('ul');
  for(const c of s.columns){const li=node('li');li.append(node('strong','',c.name),' '+[c.type,c.key?'primary key':'',c.required?'not null':'',c.standard!==null?'default '+c.standard:'',c.generated?'generated':''].filter(Boolean).join(', '));ul.append(li)}
  target.replaceChildren(ul);const sql=[s.sql,...s.indexes.map(i=>i.sql)].filter(Boolean).map(x=>x+';').join('\n');if(sql)target.append(node('pre','',sql));
 }catch(e){if(mine===structureRun)target.replaceChildren(node('p','',e.message))}
}
// Buttons at work keep the keyboard focus: they are marked as disabled and ignore the click.
function mark(button,on){if(on)button.setAttribute('aria-disabled','true');else button.removeAttribute('aria-disabled')}
function busy(on){running=on;mark(runButton,on);cancelButton.disabled=!on}
async function query(){
 if(running)return;
 const now=session;busy(true);sqlGrid.replaceChildren();$('#db-sql-csv').hidden=true;sqlStatus.textContent='Running…';
 try{
  const r=await ask('query',{sql:sqlBox.value});if(now!==session)return;
  if(r.columns.length){drawGrid(sqlGrid,r.columns,r.rows,{caption:'Query result'});$('#db-sql-csv').hidden=!r.savable}
  const changed=r.changes?plural(r.changes,'row')+' changed in this copy, not in your file':r.changed?'Tables changed in this copy, not in your file':'';
  sqlStatus.textContent=[r.error?'Error: '+r.error:r.columns.length?plural(r.total,'row')+(r.total>QUERY_ROWS?', the first '+QUERY_ROWS+' are shown':'')+(r.savable?'':'. The result is too large to save as CSV: add a LIMIT'):'Done, no rows returned',r.error&&changed?'statements before the error took effect: '+changed:changed,r.error?'':(r.elapsedMs<1?'under 1':Math.round(r.elapsedMs))+' ms'].filter(Boolean).join(' · ');
  if(!r.changed)return;
  edited=true;drawTables(r.tables);
  if(!r.tables.some(t=>t.name===current?.table)){current=null;closeRow();$('#db-table').hidden=true}
  else await Promise.all([refresh(),drawStructure(current.table)]);
 }catch(e){if(now===session)sqlStatus.textContent='Error: '+e.message}
 finally{if(now===session)busy(false)}
}
async function cancel(){
 const sql=sqlBox.value;if(!await load(source,'Stopping…'))return;
 sqlBox.value=sql;sqlStatus.textContent='Stopped. The database was opened again, without changes made by earlier SQL.';sqlBox.focus();
}
async function exportFile(button,action,data,name,done){
 if(button.getAttribute('aria-disabled'))return;
 const now=session;mark(button,true);
 try{const {file}=await ask(action,data);if(now!==session)return;save(file,name);status.textContent=done}
 catch(e){if(now===session)status.textContent=e.message}
 finally{mark(button,false)}
}
const stem=()=>safeName(fileName==='the example'?'example':fileName.replace(/\.(db3?|sqlite3?|s3db)$/i,''));

picker.addEventListener('change',()=>{const files=[...picker.files];picker.value='';openFiles(files)});
$('#db-example').addEventListener('click',()=>load({},'Opening the example…'));
$('#db-close').addEventListener('click',()=>{close('Database closed.');picker.focus()});
$('#db-copy').addEventListener('click',()=>exportFile($('#db-copy'),'copy',{},stem()+'-copy.db','Saved one .db file'+(merged||edited?', with the changes from '+[merged?'the -wal file':'',edited?'your SQL':''].filter(Boolean).join(' and '):'')+'.'));
$('#db-csv').addEventListener('click',()=>exportFile($('#db-csv'),'tableCsv',current,safeName(stem()+'-'+current.table)+'.csv','Saved every matching row as CSV.'));
$('#db-sql-csv').addEventListener('click',()=>exportFile($('#db-sql-csv'),'queryCsv',{},stem()+'-query.csv','Saved every row of the result as CSV.'));
$('#db-previous').addEventListener('click',()=>refresh({offset:current.offset-PAGE_ROWS}));
$('#db-next').addEventListener('click',()=>refresh({offset:current.offset+PAGE_ROWS}));
search.addEventListener('input',()=>{clearTimeout(typing);typing=setTimeout(()=>refresh({search:search.value,offset:0}),200)});
runButton.addEventListener('click',query);cancelButton.addEventListener('click',cancel);
sqlBox.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){e.preventDefault();query()}});
let depth=0;
const hasFile=e=>[...(e.dataTransfer?.types||[])].includes('Files');
root.addEventListener('dragenter',e=>{if(hasFile(e)){e.preventDefault();depth++;root.classList.add('dropping')}});
root.addEventListener('dragover',e=>{if(hasFile(e))e.preventDefault()});
root.addEventListener('dragleave',e=>{if(hasFile(e)&&--depth<=0){depth=0;root.classList.remove('dropping')}});
root.addEventListener('drop',e=>{if(!hasFile(e))return;e.preventDefault();depth=0;root.classList.remove('dropping');openFiles(e.dataTransfer.files)});
for(const x of [picker,$('#db-example')])x.disabled=false;
