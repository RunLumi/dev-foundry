// Shows the report of the Compose checker. All text from the file is written as text, never as HTML.
const count=(n,word)=>n+' '+word+(n===1?'':'s');
export const composeSummary=r=>`${count(r.errors,'error')}, ${count(r.warnings,'warning')}`;
export function composeView(result,node,goTo){
 const box=node('div');
 const verdict=node('p',result.errors?`${count(result.errors,'error')}. Docker Compose would refuse this file.`:result.warnings?`No errors. ${count(result.warnings,'warning')} to look at.`:'No errors found.');
 verdict.className='result-meaning';box.append(verdict);
 if(result.findings.length){
  const list=node('ol');list.className='compose-findings';
  for(const f of result.findings.slice(0,100)){
   const item=node('li'),head=node('div');head.className='compose-head';
   const label=node('span',f.severity==='error'?'Error':'Warning');label.className='compose-label '+(f.severity==='error'?'error':'warning');
   const line=node('button','Line '+f.line);line.type='button';line.setAttribute('aria-label','Go to line '+f.line);line.addEventListener('click',()=>goTo(f.line));
   head.append(label,line);if(f.path){const path=node('code',f.path);head.append(path)}
   const problem=node('p',f.problem);problem.className='compose-problem';item.append(head,problem,node('p',f.fix));
   if(f.docker&&f.severity==='error'){const says=node('p','In Docker: ');says.className='muted';says.append(node('code',f.docker));item.append(says)}
   list.append(item);
  }
  box.append(list);
  if(result.errors+result.warnings>100)box.append(node('p','The first 100 are shown. Fix them and check again.'));
 }
 const open=result.variables.filter(v=>(!v.hasDefault||v.required)&&v.whenUnset!=='empty, on purpose');
 if(open.length){
  box.append(node('h3','Variables to set'));const p=node('p');
  open.slice(0,50).forEach((v,i)=>{if(i)p.append(', ');p.append(node('code',v.name),` (line ${v.line}${v.required?', required':''})`)});
  p.append('. Put them in a .env file next to the Compose file. Without a value Compose inserts empty text'+(open.some(v=>v.required)?', or refuses the file for a required one.':'.'));box.append(p);
 }
 if(result.startOrder.length>1){
  box.append(node('h3','Start order'));const steps=node('ol');
  for(const s of result.startOrder.slice(0,30))steps.append(node('li',s.services.slice(0,40).join(', ')+(s.services.length>40?' and more':'')));box.append(steps);
 }
 return box;
}
// Selects one line of the editor and scrolls to it.
export function selectLine(area,line){
 const lines=area.value.split('\n'),at=Math.min(line,lines.length)-1,from=lines.slice(0,at).reduce((n,l)=>n+l.length+1,0);
 area.focus({preventScroll:true});area.setSelectionRange(from,from+lines[at].length);
 const height=parseFloat(getComputedStyle(area).lineHeight)||20;area.scrollTop=Math.max(0,at*height-area.clientHeight/3);
 area.scrollIntoView({block:'center'});
}
