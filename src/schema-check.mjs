// The JSON Schema validator: checks JSON or YAML data against a schema and says at which line, why, and what to do.
// The checking itself is done by @cfworker/json-schema. No file or network access.
import {validate} from '@cfworker/json-schema';
import {readData} from './yaml-check.mjs';
import {drafts,draftChoices} from './schema-drafts.mjs';
import {readSchema,findDraft,toValue,engineDraft} from './schema-read.mjs';
import {explain,pathText} from './schema-explain.mjs';

const MAX_ERRORS=200,MAX_WARNINGS=100,MAX_ALSO=20;
const text=value=>typeof value==='string'?value:JSON.stringify(value,null,2);

// Collects the findings. The same mistake at several places is listed once, with the other places.
function collector(){
 const list=[],same=new Map(),listed={error:0,warning:0};let errors=0,warnings=0;
 return {
  list,
  add(finding,key){
   const first=key&&same.get(key);
   finding.severity==='error'?errors++:first||warnings++;
   if(first){first.also??=[];if(first.also.length<MAX_ALSO)first.also.push({line:finding.line,path:finding.path});else first.more=(first.more??0)+1;return}
   if(key)same.set(key,finding);if(listed[finding.severity]++<(finding.severity==='error'?MAX_ERRORS:MAX_WARNINGS))list.push(finding);
  },
  counts:()=>({errors,warnings})
 };
}
function read(input,side,name,out){
 if(input===undefined||input===null||!text(input).trim())throw Error(`Paste ${name} first`);
 const data=readData(text(input));
 for(const f of data.findings)if(f.severity==='error'||/becomes null/.test(f.problem))out.add({side,...f});
 // Numbers are compared as JavaScript holds them.
 for(const tree of data.trees)(function look(node){
  if(node.t==='raw'){if(/^-?\d/.test(node.v)&&(Math.abs(Number(node.v))===Infinity||/^-?\d{16,}$/.test(node.v)&&BigInt(Number(node.v))!==BigInt(node.v)))out.add({severity:'warning',side,...data.place(node.at),problem:'This number has more digits than can be compared exactly. It was rounded.',fix:'Write it as text if it is an ID. Otherwise check this value with the program that uses the schema.'},side+'digits');return}
  if(node.t!=='str')for(const item of node.items.values())look(item);
 })(tree);
 return data;
}
// All errors first. Where they are too many to hold, the first one.
function run(instance,schema,draft,lookup){
 const check=quick=>validate(instance,schema,draft,lookup,quick);
 try{return check(false)}catch(e){if(!(e instanceof RangeError))throw e}
 try{return {...check(true),partial:true}}catch(e){if(e instanceof RangeError)throw Error('This check grows too large: the schema allows several forms on each of many nested levels. Check a smaller part of the data');throw e}
}

export function checkSchema({schema,data,draft='auto'}){
 if(!draftChoices.includes(draft))throw Error('Unknown draft');
 const out=collector(),rules=read(schema,'schema','a schema',out),values=read(data,'data','the data',out);
 const report=(severity,source)=>(at,problem,fix)=>out.add({severity,side:'schema',...source.place(at),problem,fix},severity==='warning'?problem:undefined);
 const result={valid:false,schemaValid:false,draft:null,draftFrom:null,documents:values.trees.length,unchecked:0,complete:true};
 const finish=()=>{const order=f=>f.severity==='warning'?2:f.side==='schema'?0:1;return {...result,...out.counts(),findings:out.list.toSorted((a,b)=>order(a)-order(b)||a.line-b.line||a.column-b.column)}};
 if(rules.errors)return finish();
 const schemaReport={error:report('error',rules),warn:report('warning',rules)};
 if(rules.trees.length!==1){schemaReport.error(0,rules.trees.length?'The schema holds several YAML documents.':'There is no schema here, only comments.','Paste one schema.');return finish()}
 const root=rules.trees[0],found=findDraft(root,draft,schemaReport);
 Object.assign(result,{draft:drafts[found.draft],draftFrom:found.by});
 const ready=readSchema(root,found.draft,schemaReport);result.unchecked=ready.unchecked;
 result.schemaValid=!out.list.some(f=>f.side==='schema'&&f.severity==='error');
 if(!result.schemaValid||values.errors)return finish();
 if(!values.trees.length)throw Error('There is no data here, only comments');
 const infinite=values.findings.filter(f=>/becomes null/.test(f.problem));
 // A form is called by its title, or by the name under which it is referred to.
 const titleOf=form=>{const node=ready.nodes.get(form),title=node?.items?.get?.('title')??ready.nodes.get(ready.lookup[form?.__absolute_ref__])?.items?.get?.('title');return title?.t==='str'?title.v:form?.$ref?.split('/').at(-1).replace(/^#/,'')};
 for(const [index,tree] of values.trees.entries()){
  const instance=toValue(tree),{errors,partial}=run(instance,ready.value,engineDraft[result.draft],ready.lookup);
  if(partial&&errors.length)result.complete=false;
  if(!errors.length)continue;
  // The place of a value, or of its key. What is missing is reported at the object that lacks it.
  const place=(path,onKey)=>{let node=tree,at=tree.at;for(const [i,p] of path.entries()){const next=node?.items?.[p]??node?.items?.get?.(p);if(!next)break;at=onKey&&i===path.length-1&&node.keys?.has(p)?node.keys.get(p):next.at;node=next}return values.place(at)};
  const ruleLine=({holder,key})=>{const node=ready.nodes.get(holder);return node?rules.place(node.keys?.get(key)??node.items?.[key]?.at??node.at).line:undefined};
  for(const f of explain({errors,root:instance,schema:ready.value,lookup:ready.lookup,forbidden:ready.forbidden,titleOf,isYAML:values.format==='YAML',emptyIsNull:values.format==='YAML'&&!infinite.length,draft:found.draft})){
   const schemaLine=ruleLine(f.rule),finding={severity:'error',side:'data',...place(f.path,f.onKey),path:pathText(f.path),...(values.trees.length>1?{document:index+1}:{}),keyword:f.keyword,problem:f.problem,fix:f.fix,...(schemaLine?{schemaLine}:{})};
   if(f.inside)Object.assign(finding,{closestForm:f.closest,inside:f.inside.map(x=>({...place(x.path,x.onKey),path:pathText(x.path),problem:x.problem,fix:x.fix}))});
   // The same rule broken in the same way in many entries of a list is one thing to understand.
   const general=f.path.some(p=>typeof p==='number')&&!f.inside?[f.keyword,schemaLine,f.missing??'',f.path.map(p=>typeof p==='number'?'[]':p).join('/'),f.fix].join('\n'):undefined;
   out.add(finding,general);
  }
 }
 result.valid=out.counts().errors===0;
 return finish();
}
