// Checks a Compose file the way "docker compose config" does, and explains what to change. Runs locally.
import {readCompose,castValues,at,show,isUnset,isObject} from './compose-read.mjs';
import {checkSchema,checkRules} from './compose-rules.mjs';
import {composeVersion} from './compose-schema.mjs';

const MAX_CHARS=1000000,MAX_FINDINGS=200,sections=['networks','volumes','configs','secrets'];
export function checkCompose(input){
 const short=s=>s.length>400?s.slice(0,400)+'…':s,source=typeof input==='string'?input:JSON.stringify(input);
 if(typeof source!=='string'||source.length>MAX_CHARS)throw Error('Compose file exceeds 1 MB');
 const read=readCompose(source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')),findings=[...read.findings],keys=new Set();
 const lineFor=path=>{for(let p=path;p.length;p=p.slice(0,-1))if(read.where.has(at(p)))return read.where.get(at(p));return 1};
 const report=(path,problem,fix,docker,severity='error')=>{const key=at(path)+problem;if(keys.has(key))return;keys.add(key);findings.push({severity,line:lineFor(path),path:short(show(path)),problem:short(problem),fix:short(fix),...(docker?{docker:short(docker)}:{})})};
 let startOrder=[],services=[];const doc=read.document;
 if(read.broken){}
 else if(!read.root)report([],'The file is empty.','Start with services: and one service below it.','empty compose file');
 else if(!isObject(doc))report([],'A Compose file must start with keys such as services:.',Array.isArray(doc)?'Remove the "- " at the start of the lines.':'Check that you pasted the whole file.');
 else{
  castValues(doc,report);
  // "networks:" one step too far right is read as a service with that name.
  const strayed=isObject(doc.services)?sections.filter(k=>Object.hasOwn(doc.services,k)&&!['image','build','extends'].some(w=>isObject(doc.services[k])&&Object.hasOwn(doc.services[k],w))):[];
  for(const k of strayed)report(['services',k],`"${k}" is indented under services, so Compose reads it as a service.`,`Move ${k}: and the lines below it to the left edge of the file.`,isObject(doc.services[k])&&Object.keys(doc.services[k]).length?`services.${k}.${Object.keys(doc.services[k])[0]} `:`services.${k} `);
  for(const e of checkSchema(doc))if(!(e.path[0]==='services'&&strayed.includes(e.path[1]))){if(e.extra&&e.path[2]==='extends')report(e.at,e.problem,'Compose ignores it. Move it left, next to extends.',undefined,'warning');else report(e.at||e.path,e.problem,e.fix,e.docker.trim())}
  if(Object.hasOwn(doc,'version'))report(['version'],'The version line is obsolete. Compose ignores it.','Delete the line.','the attribute `version` is obsolete, it will be ignored','warning');
  const checked=strayed.length?{...doc,services:Object.fromEntries(Object.entries(doc.services).filter(([k])=>!strayed.includes(k)))}:doc;
  for(const k of strayed)if(!Object.hasOwn(checked,k)&&isObject(doc.services[k]))checked[k]=doc.services[k];
  const rules=checkRules(checked,report,read.tags),list=rules.services;startOrder=rules.startOrder;
  if(!list.length&&!Object.hasOwn(doc,'include')&&(!Object.hasOwn(doc,'services')||isObject(doc.services)))report(Object.hasOwn(doc,'services')?['services']:[],'The file has no services, so there is nothing to start.','Add at least one service under services:.',undefined,'warning');
  const names=v=>Array.isArray(v)?v.filter(x=>typeof x==='string'):isObject(v)?Object.keys(v):[];
  services=list.map(([service,s])=>{const dependsOn=names(s.depends_on);return {service,image:isUnset(s.image)?s.image.source:typeof s.image==='string'?s.image:null,build:Boolean(s.build),dependsOn,missing:dependsOn.filter(d=>!Object.hasOwn(checked.services,d)),profiles:names(s.profiles)}});
 }
 findings.sort((a,b)=>(a.severity==='error'?0:1)-(b.severity==='error'?0:1)||a.line-b.line);
 const errors=findings.filter(f=>f.severity==='error').length;
 // Defaults are often passwords, so the report says only that there is one.
 const variables=[...read.variables.values()].map(({name,default:fallback,required,optional,line})=>({name,hasDefault:Boolean(fallback),required:Boolean(required),whenUnset:required?'refused':fallback?'default':optional?'empty, on purpose':'empty',line}));
 return {valid:errors===0,errors,warnings:findings.length-errors,checkedAgainst:'Docker Compose '+composeVersion,findings:findings.slice(0,MAX_FINDINGS).map(({duplicate,...f})=>f),services,startOrder,variables:variables.slice(0,500)};
}
