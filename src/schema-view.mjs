// Shows the report of the JSON Schema validator. All text from the files is written as text, never as HTML.
const count=(n,word)=>n+' '+word+(n===1?'':'s');
export const schemaSummary=r=>`${count(r.errors,'error')}, ${count(r.warnings,'warning')}`;
export function schemaVerdict(r){
 const inSchema=r.findings.filter(f=>f.side==='schema'&&f.severity==='error').length;
 if(!r.schemaValid&&inSchema)return 'The schema has '+(inSchema===1?'an error':inSchema+' errors')+'. The data was not checked yet.';
 if(r.errors&&r.findings.some(f=>f.side==='data'&&!f.keyword))return 'The data cannot be read yet. Fix this first.';
 if(r.errors&&!r.complete)return `The data does not fit the schema. There are too many errors to list; ${r.errors===1?'this is the first':'these are the first'}.`;
 if(r.errors)return `The data does not fit the schema: ${count(r.errors,'error')}.`;
 if(r.unchecked)return `No error found, but ${r.unchecked===1?'one part':r.unchecked+' parts'} of the schema could not be checked.`;
 return 'The data fits the schema.'+(r.documents>1?` All ${r.documents} documents were checked.`:'');
}
export function draftNote(r){
 if(!r.draft)return '';
 if(r.draftFrom==='schema')return `Checked by the rules of ${r.draft}, as "$schema" says.`;
 if(r.draftFrom==='choice')return `Checked by the rules of ${r.draft}, as you chose.`;
 if(r.draftFrom==='guess')return `There is no "$schema" line. The schema is written like ${r.draft}, so those rules were used.`;
 return `Checked by the rules of ${r.draft}, the newest, because "$schema" names no known draft.`;
}
export function schemaView(result,node,goTo){
 const box=node('div'),verdict=node('p',schemaVerdict(result));verdict.className='result-meaning';box.append(verdict);
 const note=draftNote(result);if(note)box.append(node('p',note));
 if(!result.findings.length)return box;
 const button=(text,label,side,line)=>{const go=node('button',text);go.type='button';go.setAttribute('aria-label',label);go.addEventListener('click',()=>goTo(side,line));return go};
 const list=node('ol');list.className='compose-findings';
 for(const f of result.findings.slice(0,100)){
  const item=node('li'),head=node('div'),bad=f.severity==='error';head.className='compose-head';
  const label=node('span',bad?'Error':'Warning');label.className='compose-label '+(bad?'error':'warning');head.append(label);
  const lines=[...new Set([f.line,...(f.also??[]).map(a=>a.line)])];
  for(const line of lines)head.append(f.side==='data'?button('Line '+line,'Go to line '+line+' of the data','data',line):button('Schema line '+line,'Go to line '+line+' of the schema','schema',line));
  const places=1+(f.also?.length??0)+(f.more??0);
  if(places>lines.length)head.append(node('span',places+' places'));
  if(f.schemaLine)head.append(button('Rule: schema line '+f.schemaLine,'Go to the rule in line '+f.schemaLine+' of the schema','schema',f.schemaLine));
  const problem=node('p',f.problem);problem.className='compose-problem';item.append(head,problem,node('p',f.fix));
  if(f.inside){const inner=node('ul');for(const x of f.inside)inner.append(node('li',`Line ${x.line}: ${x.problem} ${x.fix}`));item.append(inner)}
  list.append(item);
 }
 box.append(list);
 if(result.findings.length>100||result.findings.length>=200)box.append(node('p','The first 100 are shown. Fix them and check again.'));
 return box;
}
