// Turns the validator's flat list of errors into one plain finding for each mistake in the data.
import {nearest as closest} from './compose-rules.mjs';
import {short} from './schema-read.mjs';

const has=(o,k)=>typeof o==='object'&&o!==null&&Object.hasOwn(o,k);
export const typeOf=v=>v===null?'null':Array.isArray(v)?'array':typeof v;
const article=t=>({string:'text',number:'a number',integer:'a whole number',boolean:'true or false',object:'an object { … }',array:'a list [ … ]',null:'null'})[t];
const or=list=>list.length<2?list.join(''):list.slice(0,-1).join(', ')+' or '+list.at(-1);
const literal=v=>typeof v==='object'&&v!==null?short(JSON.stringify(v),60):typeof v==='string'?'"'+short(v,40)+'"':String(v);
const shown=v=>{const t=typeOf(v);return t==='array'?'a list':t==='object'?'an object':t==='string'?(v?'the text '+literal(v):'empty text'):t==='number'?'the number '+v:literal(v)};
const choices=list=>list.length>12?list.slice(0,12).map(literal).join(', ')+` and ${list.length-12} more`:or(list.map(literal));
const many=(n,word,plural=word+'s')=>n+' '+(n===1?word:plural);

const parts=pointer=>pointer.split('/').slice(1).map(s=>decodeURIComponent(s).replace(/~1/g,'/').replace(/~0/g,'~'));
export const pathText=path=>path.map((p,i)=>typeof p==='number'?`[${p}]`:/^[\p{L}_$][\p{L}\p{N}_$-]*$/u.test(p)?(i?'.':'')+p:`[${JSON.stringify(short(p,40))}]`).join('');

const examples={date:'2026-01-31',time:'14:30:00Z','date-time':'2026-01-31T14:30:00Z',duration:'P3DT4H',uri:'https://example.com/page','uri-reference':'/page','uri-template':'/users/{id}',email:'ada@example.com',hostname:'example.com',ipv4:'192.0.2.1',ipv6:'2001:db8::1',uuid:'123e4567-e89b-12d3-a456-426614174000','json-pointer':'/a/0','relative-json-pointer':'1/a',regex:'^[a-z]+$'};
function formatFix(format,v){
 if(format==='date-time'){
  if(/^\d{4}-\d\d-\d\d[Tt ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?$/.test(v)&&!/\d\d:\d\d:\d\d/.test(v))return 'The seconds and the time zone are missing. Write it like 2026-01-31T14:30:00Z.';
  if(/^\d{4}-\d\d-\d\d[Tt]\d\d:\d\d:\d\d(?:\.\d+)?$/.test(v))return `The time zone is missing. Write "${short(v)}Z" for UTC, or end it with an offset such as +02:00.`;
  if(/^\d{4}-\d\d-\d\d$/.test(v))return 'The time is missing. Write it like 2026-01-31T14:30:00Z, or use the format "date" in the schema.';
  if(/^\d{4}-\d\d-\d\d \d/.test(v))return 'Put a T between the date and the time, and end with Z or an offset.';
 }
 if(format==='uri'&&/^[\w-]+(?:\.[\w-]+)+(?:\/|$)/.test(v))return `Start with the scheme: "https://${short(v)}".`;
 return examples[format]?`Write it like ${examples[format]}.`:'Correct the value.';
}

export function explain({errors,root,schema,lookup,forbidden,titleOf,isYAML,emptyIsNull,draft}){
 // Looking for similar names is slow; after many findings nobody reads them one by one.
 let guesses=500;const nearest=(word,options)=>guesses-->0?closest(word,options):undefined;
 // While the name of an entry is explained, the name stands in for the value.
 let standIn=null;
 const valueAt=path=>standIn?standIn.name:path.reduce((v,p)=>v?.[p],root);
 const instance=pointer=>{let v=root;const path=[];for(const p of parts(pointer)){const key=Array.isArray(v)?Number(p):p;path.push(key);v=has(v,key)?v[key]:undefined}return path};
 // The schema object that holds the failed keyword, reached through references as the validator did.
 function ruleAt(location){
  let node=schema,holder=schema,key=null,above=null,aboveKey=null;
  for(let p of parts(location)){
   if(node===undefined||node===null)break;
   if(p==='dependantRequired'&&!has(node,p))p='dependentRequired';// the validator misspells it
   if(p==='$ref'&&typeof node.$ref==='string'){node=lookup[node.__absolute_ref__];continue}
   above=holder;aboveKey=key;holder=node;key=p;node=node[p];
  }
  return {holder,key,above,aboveKey,value:node};
 }
 // Every name that the schema gives to entries of one object, also through references and combined schemas.
 const cache=new Map();
 const namesIn=s=>{if(!cache.has(s))cache.set(s,collect(s,new Set(),new Set()));return cache.get(s)};
 function collect(s,out,seen){
  if(typeof s!=='object'||s===null||seen.has(s)||seen.size>500)return out;seen.add(s);
  for(const k of Object.keys(s.properties??{}))out.add(k);
  if(s.__absolute_ref__)collect(lookup[s.__absolute_ref__],out,seen);
  for(const k of ['allOf','anyOf','oneOf'])for(const inner of s[k]??[])collect(inner,out,seen);
  for(const k of ['then','else'])collect(s[k],out,seen);
  for(const inner of Object.values(s.dependentSchemas??{}))collect(inner,out,seen);
  return out;
 }

 // The list comes in order: each error is followed by the errors inside it.
 function nest(list){
  const out=[];
  for(let i=0;i<list.length;){
   const error=list[i++],place=error.keywordLocation,base=place.slice(0,place.lastIndexOf('/')+1),inside=[];
   const prefixes=error.keyword==='if'?[base+'then/',base+'else/']:[place+'/'];
   while(i<list.length&&prefixes.some(p=>list[i].keywordLocation.startsWith(p)))inside.push(list[i++]);
   // Entries that do not fit "contains" are no mistakes of their own.
   if(['minContains','maxContains'].includes(error.keyword))while(out.length&&out.at(-1).error.keywordLocation.startsWith(base+'contains/'))out.pop();
   out.push({error,inside});
  }
  return out;
 }
 const findings=list=>settle(nest(list).flatMap(one));
 // "unevaluated…" also refuses an entry when the part that names it failed for another reason. That reason is the mistake.
 function settle(list){
  if(!list.some(f=>f.byParts))return list;
  const inside=(f,path)=>f.path.length>=path.length&&path.every((p,i)=>f.path[i]===p);
  return list.filter(f=>!f.byParts||!list.some(other=>!other.byParts&&inside(other,f.path.slice(0,-1))));
 }
 const partsOf=s=>{const all=[],seen=new Set();(function look(x){if(typeof x!=='object'||x===null||seen.has(x))return;seen.add(x);all.push(x);if(x.__absolute_ref__)look(lookup[x.__absolute_ref__]);for(const k of ['allOf','anyOf','oneOf'])for(const y of x[k]??[])look(y);for(const k of ['if','then','else'])look(x[k]);for(const y of Object.values(x.dependentSchemas??{}))look(y)})(s);return all};
 const namedInParts=(holder,name)=>partsOf(holder).some(s=>typeof name==='number'?s.items!==undefined||s.contains!==undefined||name<(s.prefixItems?.length??0):has(s.properties,name)||s.additionalProperties!==undefined||Object.keys(s.patternProperties??{}).some(p=>new RegExp(p,'u').test(name)));
 function one({error,inside}){
  const {keyword}=error;
  if(keyword==='anyOf'||keyword==='oneOf')return alternatives(error,inside);
  if(keyword==='contains')return [leaf(error)];
  if(keyword==='propertyNames'){
   const name=error.error.slice('Property name "'.length,-'" does not match schema.'.length),path=[...instance(error.instanceLocation),name];
   standIn={name};const reason=findings(inside)[0];standIn=null;
   return [{path,onKey:true,rule:ruleAt(error.keywordLocation),problem:`The name "${short(name)}" is not allowed.`,fix:reason&&reason.keyword!=='not'?'For names the schema says: '+reason.hint:'Rename the entry.',keyword}];
  }
  return inside.length?findings(inside):[leaf(error)];
 }

 const rootMiss=(f,path)=>f.path.length===path.length&&['type','enum','const'].includes(f.keyword);
 function alternatives(error,inside){
  const path=instance(error.instanceLocation),rule=ruleAt(error.keywordLocation),value=valueAt(path),total=rule.value.length,prefix=error.keywordLocation+'/',groups=new Map();
  for(const e of inside){const n=Number(e.keywordLocation.slice(prefix.length).split('/')[0]);if(!groups.has(n))groups.set(n,[]);groups.get(n).push(e)}
  const common={path,rule,keyword:error.keyword},subject=called(path),title=n=>{const t=titleOf(rule.value[n]);return t?` ("${short(t,40)}")`:''};
  if(groups.size<total){
   const fits=[...Array(total).keys()].filter(n=>!groups.has(n)).map(n=>n+1);
   return [{...common,problem:`${subject} fits forms ${fits.length>6?fits.slice(0,6).join(', ')+' and more':fits.join(' and ')} of "oneOf", but only one may fit.`,fix:'In the schema, make the forms exclude each other, for example with "const" or "required", or use "anyOf".',hint:'must fit exactly one form'}];
  }
  const forms=[...groups].map(([n,list])=>({n,list:findings(list)}));
  // All forms refuse the value itself: say together what would be right.
  if(forms.every(f=>f.list.some(x=>rootMiss(x,path)))){
   const first=forms.map(f=>f.list.find(x=>rootMiss(x,path))),types=[...new Set(first.filter(x=>x.keyword==='type').flatMap(x=>x.expected))],values=first.filter(x=>x.keyword!=='type').flatMap(x=>x.expected);
   if(!values.length)return [{...common,...typeProblem(path,value,types),keyword:'type',expected:types}];
   if(!types.length)return [{...common,...valueProblem(path,value,values),keyword:'enum',expected:values}];
   const allowed=`${choices(values)}, or ${or(types.map(article))}`;
   return [{...common,problem:`${subject} must be ${allowed}, but it is ${shown(value)}.`,fix:'Write one of them.',hint:'must be '+allowed}];
  }
  // Forms for other kinds of data do not help. If one form is left, its errors are the answer.
  const otherKind=x=>x.path.length===path.length&&(x.keyword==='type'||['enum','const'].includes(x.keyword)&&!x.expected.some(v=>typeOf(v)===typeOf(value)));
  const near=forms.filter(f=>!f.list.some(otherKind));
  const left=near.length?near:forms;if(left.length===1)return left[0].list;
  // A wrong fixed value, such as another "kind", means that another form was intended.
  const score=f=>f.list.reduce((n,x)=>n+(['const','enum'].includes(x.keyword)?100:x.keyword==='additionalProperties'?2:3),0);
  const best=left.toSorted((a,b)=>score(a)-score(b)||a.n-b.n)[0];
  const marks=left.map(f=>f.list.filter(x=>['const','enum'].includes(x.keyword)&&x.path.length===path.length+1));
  const mark=marks[0][0];
  if(mark&&marks.every(m=>m.some(x=>x.path.at(-1)===mark.path.at(-1)))){
   const values=[...new Set(marks.flatMap(m=>m.find(x=>x.path.at(-1)===mark.path.at(-1)).expected))];
   return [{...common,path:mark.path,...valueProblem(mark.path,valueAt(mark.path),values),keyword:'enum',expected:values}];
  }
  return [{...common,problem:`${subject} fits none of the ${total} allowed forms.`,fix:`Form ${best.n+1}${title(best.n)} comes closest. For it, correct this:`,hint:'must fit one of '+total+' forms',closest:best.n+1,inside:best.list.slice(0,5).map(({path,problem,fix,onKey})=>({path,problem,fix,onKey}))}];
 }

 const called=path=>path.length?'"'+pathText(path)+'"':'The data';
 function typeProblem(path,value,types){
  const wanted=or(types.filter(t=>t!=='integer'||!types.includes('number')).map(article)),is=typeOf(value);let fix='Correct the value, or the type in the schema.';
  if(typeof value==='string'&&types.some(t=>t==='number'||t==='integer')&&/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)&&(types.includes('number')||!value.includes('.')))fix=`Remove the quotes: ${value}.`;
  else if(typeof value==='string'&&types.includes('boolean')&&/^(?:true|false)$/i.test(value))fix=`Write ${value.toLowerCase()} without quotes.`;
  else if(typeof value==='string'&&types.includes('boolean')&&isYAML&&/^(?:yes|no|on|off)$/i.test(value))fix=`Write ${/^(?:yes|on)$/i.test(value)}. In YAML 1.2 "${value}" is text.`;
  else if(types.includes('string')&&['number','boolean'].includes(is))fix='Put the value in double quotes.';
  else if(value===null)fix=(emptyIsNull?'In YAML an entry without a value is null. ':'')+'Give it a value, leave the entry out if it is not required, or allow "null" in the schema.';
  else if(is==='number'&&types.includes('integer'))fix='Write a whole number, or use "number" in the schema.';
  else if(types.includes('array')&&is!=='object')fix=isYAML?'Write it as a list: [ … ], or one "- item" on each line.':'Put it in a list: [ … ].';
  return {problem:`${called(path)} must be ${wanted}, but it is ${shown(value)}.`,fix,hint:'must be '+wanted};
 }
 function valueProblem(path,value,allowed){
  const texts=allowed.filter(v=>typeof v==='string'),plain=typeof value==='string'?value.trim().toLowerCase():null;
  const same=plain===null?undefined:texts.find(t=>t.toLowerCase()===plain),close=same??(typeof value==='string'?nearest(value,texts):undefined),twin=allowed.find(v=>typeof v!==typeof value&&['number','string','boolean'].includes(typeof v)&&String(v)===String(value));
  const only=allowed.length===1;
  return {problem:`${called(path)} must be ${only?literal(allowed[0]):choices(allowed)}, but it is ${shown(value)}.`,fix:same?`Write "${same}". Capital letters and spaces count.`:close?`Did you mean "${close}"?`:twin!==undefined?(typeof twin==='string'?'Put the value in double quotes.':'Remove the quotes.'):only?'Write exactly this value.':'Use one of these values.',hint:'must be '+(only?literal(allowed[0]):choices(allowed))};
 }

 function refused(path,rule){
  const key=rule.aboveKey,holder=rule.above,name=path.at(-1),said=called(path),byParts=key?.startsWith('unevaluated')&&namedInParts(holder,name);
  if(byParts)return {path,onKey:typeof name==='string',byParts,rule:{holder,key},keyword:key,problem:`${said} is not allowed here.`,fix:'The schema names it only in a part that this data does not fit. Remove it, or change the data so that the part fits.',hint:'must not be there'};
  if(key==='additionalProperties'||key==='unevaluatedProperties'){
   const value=valueAt(path.slice(0,-1)),known=Object.keys(holder.properties??{}),open=known.filter(k=>!has(value,k)),close=nearest(String(name),open);
   const elsewhere=key==='additionalProperties'&&namesIn(schema).has(name)&&(namesIn(holder).has(name)||!known.includes(name)&&combined(name,holder));
   return {path,onKey:true,rule:{holder,key},keyword:key,problem:`${said} is not allowed here.`,fix:close?`Did you mean "${close}"?`:elsewhere?'The schema names it in another part, but "additionalProperties" sees only the "properties" beside it. '+(draft>=3?'Remove it there and write "unevaluatedProperties": false in the outer schema.':'Name it there too, or remove "additionalProperties".'):(known.length?'Allowed: '+short(known.join(', '),160)+'. ':'')+'Remove it, or add it to "properties" in the schema.',hint:'must not be there'};
  }
  if(['items','additionalItems','unevaluatedItems'].includes(key)){const size=(holder.prefixItems??(Array.isArray(holder.items)?holder.items:[])).length;return {path,rule:{holder,key},keyword:key,problem:`${said} is one entry too many.`,fix:size?`The list may have ${many(size,'entry','entries')}.`:'The list must be empty.',hint:'must not be there'}}
  return {path,onKey:typeof name==='string',rule:{holder,key},keyword:'false',problem:`${said} is not allowed here.`,fix:'The schema forbids it with false. Remove it, or change the schema.',hint:'must not be there'};
 }
 // Does another schema for the same object, joined by allOf and the like, know this name?
 function combined(name,holder){
  let found=false;const seen=new Set();
  (function look(s,inGroup){
   if(found||typeof s!=='object'||s===null||seen.has(s)||seen.size>2000)return;seen.add(s);
   if(Array.isArray(s.allOf)&&s.allOf.some(x=>contains(x,holder))&&namesIn(s).has(name)){found=true;return}
   for(const v of Object.values(s))if(typeof v==='object')look(v);
   if(s.__absolute_ref__)look(lookup[s.__absolute_ref__]);
  })(schema);
  return found;
 }
 const contains=(s,holder)=>s===holder||s?.__absolute_ref__&&lookup[s.__absolute_ref__]===holder;

 function leaf(error){
  const path=instance(error.instanceLocation),rule=ruleAt(error.keywordLocation),{keyword}=error,value=valueAt(path),limit=rule.value,said=called(path);
  const say=(problem,fix,hint,more)=>({path,rule,keyword,problem,fix,hint:hint??'must fit the schema',...more});
  const quoted=()=>/"([\s\S]*)"/.exec(error.error)?.[1]??'';
  switch(keyword){
   case 'type':{const types=[limit].flat();return say(...Object.values(typeProblem(path,value,types)),{expected:types})}
   case 'const':return say(...Object.values(valueProblem(path,value,[limit])),{expected:[limit]});
   case 'enum':return limit.length?say(...Object.values(valueProblem(path,value,limit)),{expected:limit}):say(`${said} has no allowed value, because the list "enum" is empty.`,'Add the allowed values to the schema.',undefined,{expected:[]});
   case 'required':{
    const name=quoted(),known=namesIn(schema),spare=guesses>0?Object.keys(value).filter(k=>!known.has(k)):[],close=nearest(name,spare)??spare.find(k=>k.toLowerCase()===name.toLowerCase());
    return say(`"${short(name)}" is missing${path.length?' in "'+pathText(path)+'"':''}.`,close?`There is "${close}". Rename it to "${name}".`:'Add it, or take it out of "required" in the schema.',`must have "${short(name)}"`,{missing:name});
   }
   case 'dependentRequired':case 'dependencies':{const m=/^Instance has "([\s\S]*)" but does not have "([\s\S]*)"\.$/.exec(error.error);return say(`"${short(m?.[2]??'')}" is missing${path.length?' in "'+pathText(path)+'"':''}. It is required as soon as "${short(m?.[1]??'')}" is there.`,`Add it, or remove "${short(m?.[1]??'')}".`,undefined,{missing:m?.[2]})}
   case 'not':return forbidden.has(rule.holder)?rule.above&&rule.holder!==schema?refused(path,rule):say('The schema allows no data at all.','It is false, or not anything. Change the schema.'):say(`${said} is exactly what the schema excludes with "not".`,'Change the value, or the part under "not" in the schema.','must not fit the part under "not"');
   case 'minimum':case 'exclusiveMinimum':{const open=keyword==='exclusiveMinimum'||rule.holder.exclusiveMinimum===true,must=open?`more than ${limit}`:`at least ${limit}`;return say(`${said} must be ${must}, but it is ${value}.`,'Write a larger number, or change the limit in the schema.','must be '+must)}
   case 'maximum':case 'exclusiveMaximum':{const open=keyword==='exclusiveMaximum'||rule.holder.exclusiveMaximum===true,must=open?`less than ${limit}`:`at most ${limit}`;return say(`${said} must be ${must}, but it is ${value}.`,'Write a smaller number, or change the limit in the schema.','must be '+must)}
   case 'multipleOf':return say(`${said} must be a multiple of ${limit}, but it is ${value}.`,/^0\.0*1$/.test(String(limit))?`Use at most ${many(String(limit).length-2,'decimal place')}.`:'Correct the number.','must be a multiple of '+limit);
   case 'minLength':return say(`${said} must have at least ${many(limit,'character')}, but it has ${[...value].length}.`,value?'Write a longer text.':'It is empty. Give it a value.',`must have at least ${many(limit,'character')}`);
   case 'maxLength':return say(`${said} must have at most ${many(limit,'character')}, but it has ${[...value].length}.`,'Shorten the text.',`must have at most ${many(limit,'character')}`);
   case 'pattern':return say(`${said} does not match the pattern ${short(limit,80)}. It is ${shown(value)}.`,value!==value.trim()&&new RegExp(limit,'u').test(value.trim())?'Remove the spaces at the start or end.':'Correct the text, or the pattern in the schema.','must match the pattern '+short(limit,80));
   case 'format':return say(`${said} must be ${/^(?:[aeio])/.test(limit)?'an':'a'} "${limit}", but it is ${shown(value)}.`,formatFix(limit,value),`must be written as "${limit}"`);
   case 'minItems':return say(`${said} must have at least ${many(limit,'entry','entries')}, but it has ${value.length}.`,'Add what is missing.');
   case 'maxItems':return say(`${said} must have at most ${many(limit,'entry','entries')}, but it has ${value.length}.`,'Remove what is too much.');
   case 'uniqueItems':{const [a,b]=error.error.match(/\d+/g)??[];return say(`${said} has the same entry twice: [${a}] and [${b}].`,'Remove one of them.',undefined,{path:[...path,Number(b)]})}
   case 'contains':return say(`${said} has no entry of the kind that the schema asks for.`,'Add one that fits the part under "contains" in the schema.');
   case 'minContains':return say(`${said} needs at least ${many(limit,'entry','entries')} that fit "contains" in the schema.`,'Add what is missing.');
   case 'maxContains':return say(`${said} may have at most ${many(limit,'entry','entries')} that fit "contains" in the schema.`,'Remove what is too much.');
   case 'minProperties':return say(`${said} must have at least ${many(limit,'entry','entries')}, but it has ${Object.keys(value).length}.`,'Add what is missing.');
   case 'maxProperties':return say(`${said} must have at most ${many(limit,'entry','entries')}, but it has ${Object.keys(value).length}.`,'Remove what is too much.');
   default:return say(`${said} does not fit "${keyword}" in the schema.`,'Compare it with that part of the schema.');
  }
 }
 return findings(errors);
}
