// Shows the report of the YAML checker. All text from the file is written as text, never as HTML.
const count=(n,word)=>n+' '+word+(n===1?'':'s');
const PREVIEW=64000;
export const yamlSummary=r=>`${count(r.errors,'error')}, ${count(r.warnings,'warning')}`;
export function yamlVerdict(r){
 if(r.errors)return `${count(r.errors,'error')}. This is not valid ${r.format}.`;
 return `Valid ${r.format}. `+(r.warnings?count(r.warnings,'thing')+' to look at.':'Nothing to fix.');
}
export function yamlView(result,node,goTo,save,say){
 const box=node('div'),verdict=node('p',yamlVerdict(result));verdict.className='result-meaning';box.append(verdict);
 if(result.findings.length){
  const list=node('ol');list.className='compose-findings';
  for(const f of result.findings.slice(0,100)){
   const item=node('li'),head=node('div');head.className='compose-head';
   const label=node('span',f.severity==='error'?'Error':'Warning');label.className='compose-label '+(f.severity==='error'?'error':'warning');head.append(label);
   for(const line of [f.line,...(f.alsoLines??[])]){const go=node('button','Line '+line);go.type='button';go.setAttribute('aria-label','Go to line '+line);go.addEventListener('click',()=>goTo(line));head.append(go)}
   if(f.moreLines)head.append(node('span','and '+f.moreLines+' more'));
   const problem=node('p',f.problem);problem.className='compose-problem';item.append(head,problem,node('p',f.fix));list.append(item);
  }
  box.append(list);
  if(result.errors+result.warnings>100)box.append(node('p','The first 100 are shown. Fix them and check again.'));
 }
 const kind=result.json!==undefined?'JSON':'YAML',text=result.json??result.yaml;
 if(text===undefined){if(result.errors)box.append(node('p','The converted copy appears here once the errors are fixed.'));return box}
 const bar=node('div'),copy=node('button','Copy '+kind),load=node('button','Download '+kind);bar.className='table-actions';copy.type=load.type='button';
 // The name must differ from the buttons of the report above.
 copy.id='copy-converted';load.id='download-converted';
 copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(text);say(kind+' copied.')}catch{say('Clipboard unavailable. Use download.')}});
 load.addEventListener('click',()=>save(text,kind==='JSON'?'application/json':'application/yaml',kind==='JSON'?'converted.json':'converted.yaml'));
 bar.append(node('h3',result.format===kind?'Tidy '+kind:'As '+kind),copy,load);box.append(bar);
 if(result.documents>1&&kind==='JSON')box.append(node('p',`The file holds ${result.documents} YAML documents. JSON has no such thing, so they are one list here.`));
 const pre=node('pre',text.length>PREVIEW?text.slice(0,PREVIEW)+'\n… [shortened here; the copy and the download are complete]':text);pre.className='yaml-converted';pre.tabIndex=0;pre.setAttribute('aria-label','Converted '+kind);box.append(pre);
 return box;
}
