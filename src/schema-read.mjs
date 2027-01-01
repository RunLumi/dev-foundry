// Reads a JSON Schema from the tree of json-read.mjs or yaml-check.mjs: finds its draft, its mistakes and the keywords that
// programs silently ignore, and builds the copy that the validator gets. References are followed inside the schema only.
import {nearest} from './compose-rules.mjs';
import {drafts} from './schema-drafts.mjs';

// The name of each draft's rules in the validator. Draft-06 and draft-07 differ only in keywords, which are filtered here.
export const engineDraft={'draft-04':'4','draft-06':'7','draft-07':'7','2019-09':'2019-09','2020-12':'2020-12'};
const FIRST=0,LAST=4;
export const short=(text,max=60)=>{const one=String(text).replace(/\s+/g,' ');return one.length>max?one.slice(0,max)+'…':one};
export const typeNames=['string','number','integer','boolean','object','array','null'];
const typeFixes={int:'integer',int32:'integer',int64:'integer',long:'integer',float:'number',double:'number',decimal:'number',numeric:'number',str:'string',text:'string',date:'string',datetime:'string',uuid:'string',bool:'boolean',dict:'object',map:'object',struct:'object',record:'object',list:'array',tuple:'array',set:'array',none:'null',nil:'null',undefined:'null'};
export const knownFormats=['date','time','date-time','duration','uri','uri-reference','uri-template','email','hostname','ipv4','ipv6','regex','uuid','json-pointer','relative-json-pointer'];

// keyword: [what its value must be, first draft, last draft, the type of data it applies to]
const all=(kind,on)=>[kind,FIRST,LAST,on],from=(draft,kind,on)=>[kind,draft,LAST,on];
export const keywords={
 $schema:all('text'),$id:from(1,'text'),id:['text',0,0],$ref:all('ref'),$comment:from(2,'text'),$anchor:from(3,'text'),$defs:from(3,'schemas'),definitions:all('schemas'),
 $vocabulary:from(3,'any'),$recursiveRef:['ref',3,3],$recursiveAnchor:['flag',3,3],$dynamicRef:from(4,'ref'),$dynamicAnchor:from(4,'text'),
 type:all('type'),enum:all('list'),const:from(1,'any'),
 multipleOf:all('positive','number'),maximum:all('number','number'),minimum:all('number','number'),exclusiveMaximum:all('bound','number'),exclusiveMinimum:all('bound','number'),
 maxLength:all('count','string'),minLength:all('count','string'),pattern:all('regex','string'),format:all('text'),
 contentEncoding:from(2,'text'),contentMediaType:from(2,'text'),contentSchema:from(3,'any'),
 items:all('items','array'),prefixItems:from(4,'schemaList','array'),additionalItems:['schema',0,3,'array'],unevaluatedItems:from(3,'schema','array'),contains:from(1,'schema','array'),
 minContains:from(3,'count','array'),maxContains:from(3,'count','array'),maxItems:all('count','array'),minItems:all('count','array'),uniqueItems:all('flag','array'),
 maxProperties:all('count','object'),minProperties:all('count','object'),required:all('names','object'),properties:all('schemas','object'),patternProperties:all('schemas','object'),
 additionalProperties:all('schema','object'),unevaluatedProperties:from(3,'schema','object'),propertyNames:from(1,'schema','object'),
 dependencies:all('dependencies','object'),dependentRequired:from(3,'nameLists','object'),dependentSchemas:from(3,'schemas','object'),
 allOf:all('schemaList'),anyOf:all('schemaList'),oneOf:all('schemaList'),not:all('schema'),if:from(2,'schema'),then:from(2,'schema'),else:from(2,'schema'),
 title:all('text'),description:all('text'),default:all('any'),examples:from(1,'any'),readOnly:from(2,'flag'),writeOnly:from(2,'flag'),deprecated:from(3,'flag')
};
const wanted={text:'text in quotes',ref:'text in quotes',regex:'text in quotes',list:'a list',bound:'a number',number:'a number',positive:'a number above 0',count:'a whole number that is not negative',flag:'true or false',names:'a list of names',nameLists:'an object with a list of names for each key',schema:'a schema: an object, true or false',schemas:'an object with a schema for each name',schemaList:'a list of schemas with at least one entry',dependencies:'an object',items:'a schema'};
// Editors and code generators add these; they are meant to be ignored by validators.
const notes=new Set(['example','discriminator','xml','externalDocs','markdownDescription','markdownEnumDescriptions','enumDescriptions','enumNames','x-enumNames','defaultSnippets','errorMessage','deprecationMessage','doNotSuggest','allowComments','allowTrailingCommas','tsType','tsEnumNames','javaType','propertyOrder']);

const isNumber=n=>n.t==='raw'&&/^-?\d/.test(n.v),isFlag=n=>n.t==='raw'&&(n.v==='true'||n.v==='false');
// Plain data. The place of each list and object is kept in "nodes".
export function toValue(node,nodes){
 if(node.t==='str')return node.v;
 if(node.t==='raw')return JSON.parse(node.v);
 const out=node.t==='seq'?node.items.map(item=>toValue(item,nodes)):{};
 if(node.t==='map')for(const [key,item] of node.items)put(out,whole(key),toValue(item,nodes));
 nodes?.set(out,node);return out;
}
// Half of a two-part character, as in "\ud83d", cannot be written as an address.
const whole=text=>text.toWellFormed?.()??text;
// A plain assignment would lose a key called __proto__.
const put=(out,key,value)=>Object.defineProperty(out,key,{value,enumerable:true,configurable:true,writable:true});

const names={'http://json-schema.org/draft-04/schema':0,'http://json-schema.org/draft-06/schema':1,'http://json-schema.org/draft-07/schema':2,'https://json-schema.org/draft/2019-09/schema':3,'https://json-schema.org/draft/2020-12/schema':4};
// The draft comes from "$schema". Without it, from what only older drafts write.
export function findDraft(root,chosen,report){
 if(chosen!=='auto')return {draft:drafts.indexOf(chosen),by:'choice'};
 const line=root.t==='map'?root.items.get('$schema'):undefined;
 if(line?.t==='str'){
  const key=line.v.trim().replace(/#$/,''),secure=key.replace(/^https?:/,''),found=Object.keys(names).find(n=>n.replace(/^https?:/,'')===secure);
  if(found)return {draft:names[found],by:'schema'};
  report.warn(line.at,/draft-0[0-3]\b/.test(key)?'This schema is written for a draft before draft-04, which this page does not know.':`"${short(line.v)}" is not the address of a known draft.`,'It is read as 2020-12. Choose another draft above, or write "$schema": "https://json-schema.org/draft/2020-12/schema".');
  return {draft:LAST,by:'default'};
 }
 // Only places where a schema stands count, not the names of entries or example values.
 let oldest=null,newer=false;const seen=new Set();
 (function look(node){
  if(node?.t!=='map'||seen.has(node))return;seen.add(node);
  for(const [key,item] of node.items){
   const kind=Object.hasOwn(keywords,key)?keywords[key][0]:null;if(!kind)continue;
   if(['$defs','prefixItems','unevaluatedItems','unevaluatedProperties','dependentRequired','dependentSchemas','minContains','maxContains','$anchor','$dynamicRef','$recursiveRef'].includes(key))newer=true;
   if(kind==='bound'&&isFlag(item))oldest=0;
   if(oldest!==0&&(key==='items'&&item.t==='seq'||key==='definitions'&&item.t==='map'))oldest=2;
   if(kind==='schema'||kind==='items'||kind==='schemaList')(item.t==='seq'?item.items:[item]).forEach(look);
   if((kind==='schemas'||kind==='dependencies')&&item.t==='map')item.items.forEach(look);
  }
 })(root);
 if(newer)oldest=null;
 return oldest===null?{draft:LAST,by:'default'}:{draft:oldest,by:'guess'};
}

const segments=pointer=>pointer.split('/').slice(1).map(s=>s.replace(/~1/g,'/').replace(/~0/g,'~'));
const BASE='https://schema.invalid/root';
const absolute=(ref,base)=>{try{return new URL(ref,base).href}catch{return null}};

export function readSchema(root,draft,report){
 const nodes=new Map(),built=new Map(),resources=new Map([[BASE,root]]),anchors=new Map(),refs=[],lookup=Object.create(null),forbidden=new Set();
 let unchecked=0,resourceCount=1,dynamic=null,links=0;
 const unknownParts=new Set();
 const name=drafts[draft];
 const skip=(at,problem,fix)=>{unchecked++;report.warn(at,problem,fix)};
 // "false" allows nothing. As "not anything" it is reported with its place.
 const never=node=>{const out={not:true};forbidden.add(out);nodes.set(out,node);return out};

 function unknown(key,node,at){
  const close=nearest(key,Object.keys(keywords).filter(k=>draft>=keywords[k][1]&&draft<=keywords[k][2])),spec=Object.hasOwn(keywords,key)?keywords[key]:null;
  if(key==='nullable')return report.warn(at,'"nullable" belongs to OpenAPI 3.0. JSON Schema ignores it.','Write "type": ["string", "null"], with your own type.');
  if(key==='required')return;
  if(spec){
   const later=draft<spec[1];
   return report.warn(at,`"${key}" does not exist in ${name}, so it is ignored.`,key==='$defs'?'Write "definitions".':key==='id'?'Write "$id".':key==='additionalItems'?'Write "items" next to "prefixItems".':key.startsWith('$recursive')?'Write "$dynamicRef" and "$dynamicAnchor".':later?`It came with ${drafts[spec[1]]}. Change "$schema" if your program knows that draft.`:'Remove it.');
  }
  if(close)return report.warn(at,`"${short(key)}" is not a keyword, so it is ignored.`,`Did you mean "${close}"?`);
  const schemaLike=node.t==='map'&&['type','$ref','properties','enum','anyOf','oneOf','allOf','items'].some(k=>node.items.has(k));
  report.warn(at,`"${short(key)}" is not a keyword, so it is ignored.`,schemaLike?'If it is the name of an entry in your data, put it inside "properties".':'Check the spelling. Programs such as Ajv refuse unknown keywords in strict mode.');
 }

 function checkType(node){
  const one=item=>{
   if(item.t!=='str'){report.error(item.at,'"type" must be the name of a type, or a list of names.','Use one of: '+typeNames.join(', ')+'.');return false}
   if(typeNames.includes(item.v))return true;
   const fix=Object.hasOwn(typeFixes,item.v.toLowerCase())?typeFixes[item.v.toLowerCase()]:typeNames.find(t=>t===item.v.toLowerCase())??nearest(item.v,typeNames);
   report.error(item.at,`"${short(item.v)}" is not a type of JSON Schema.`,item.v.toLowerCase()==='any'?'Leave "type" out to allow everything.':fix?`Write "${fix}"${['date','datetime','uuid'].includes(item.v.toLowerCase())?` with "format": "${item.v.toLowerCase()==='datetime'?'date-time':item.v.toLowerCase()}"`:''}.`:'Use one of: '+typeNames.join(', ')+'.');return false;
  };
  if(node.t!=='seq')return one(node);
  if(!node.items.length){report.error(node.at,'The list of types is empty.','Name at least one type, or leave "type" out.');return false}
  if(!node.items.map(one).every(Boolean))return false;
  const twice=node.items.find((item,i)=>node.items.findIndex(other=>other.v===item.v)<i);
  if(twice)report.error(twice.at,`"${twice.v}" stands twice in the list of types.`,'Remove one of them.');
  return !twice;
 }
 function wrong(key,kind,node){
  let problem=`"${key}" must be ${wanted[kind]}.`,fix='Correct the value.';
  if(key==='required'&&isFlag(node)){problem='"required" must be a list of names. true or false was draft-03.';fix='Write "required": ["name"] in the object around this entry, next to "properties".'}
  else if(kind==='bound'&&isFlag(node)){problem=`Since draft-06 "${key}" is a number, not true or false.`;fix=`Write "${key}" with the limit itself and remove "${key==='exclusiveMinimum'?'minimum':'maximum'}".`}
  else if(kind==='bound'&&draft===0){problem=`In draft-04 "${key}" is true or false, next to "${key==='exclusiveMinimum'?'minimum':'maximum'}".`;fix='Write true, or change "$schema" to a newer draft.'}
  else if(key==='items'&&node.t==='seq'){problem='Since 2020-12 a list of schemas for the first entries is called "prefixItems".';fix='Rename "items" to "prefixItems". An "additionalItems" next to it becomes "items".'}
  else if(['number','positive','count','bound'].includes(kind)&&node.t==='str'&&/^\d+(?:\.\d+)?$/.test(node.v))fix='Remove the quotes.';
  else if(kind==='schemaList'&&node.t==='map')fix='Put it in a list: [ … ].';
  else if(kind==='schemas'&&node.t==='seq')fix='Write { "name": { … } } instead of [ … ].';
  else if(kind==='names'&&node.t==='str')fix=`Write ["${short(node.v,30)}"].`;
  report.error(node.at,problem,fix);
 }
 const isNames=node=>node.t==='seq'&&node.items.every(i=>i.t==='str');
 function fits(kind,node){
  switch(kind){
   case 'any':return true;
   case 'text':case 'ref':case 'regex':return node.t==='str';
   case 'number':return isNumber(node);
   case 'positive':return isNumber(node)&&Number(node.v)>0;
   case 'count':return isNumber(node)&&Number.isInteger(Number(node.v))&&Number(node.v)>=0;
   case 'bound':return draft===0?isFlag(node):isNumber(node);
   case 'flag':return isFlag(node);
   case 'list':return node.t==='seq';
   case 'names':return isNames(node);
   case 'nameLists':return node.t==='map'&&[...node.items.values()].every(isNames);
   case 'schemas':case 'dependencies':return node.t==='map';
   case 'schemaList':return node.t==='seq'&&node.items.length>0;
   case 'items':return node.t!=='seq'||draft<LAST;
   case 'schema':return node.t!=='seq';
   default:return true;
  }
 }
 // Returns the pattern as the validator can use it, or null. Validators such as Ajv read patterns with Unicode rules.
 function checkPattern(text,at){
  const good=p=>{try{new RegExp(p,'u');return true}catch{return false}};
  if(good(text))return text;
  let inClass=false;const plain=text.replace(/\\([\s\S])|[[\]]/g,(all,c)=>{if(!c){inClass=all==='[';return all}return /[A-Za-z0-9^$\\.*+?()[\]{}|/]/.test(c)||c==='-'&&inClass?all:c});
  if(good(plain)){report.warn(at,`The pattern "${short(text)}" has a backslash before a character that needs none.`,`Ajv refuses such a pattern. Write "${short(plain)}".`);return plain}
  let reason='';try{new RegExp(text,'u')}catch(e){reason=short(e.message.split(': ').at(-1),80).toLowerCase()}
  report.error(at,`The pattern "${short(text)}" is not a valid regular expression: ${reason}.`,/\(\?[a-zA-Z]+\)|\(\?P/.test(text)?'JSON Schema uses the regular expressions of JavaScript. (?i) and (?P<name>…) do not exist there.':'Check the brackets, and put a backslash before { or } if you mean the character itself.');return null;
 }

 function schema(node,base,path){
  if(built.has(node))return built.get(node);
  if(isFlag(node)){if(draft===0&&!/^"additional(?:Items|Properties)"$/.test(path??''))report.error(node.at,`${node.v} as a whole schema came with draft-06.`,node.v==='true'?'Write {}.':'Write { "not": {} }.');const out=node.v==='true'?true:never(node);built.set(node,out);return out}
  if(node.t!=='map'){report.error(node.at,path?path+' must be a schema: an object, true or false.':'This is not a schema. A JSON Schema is an object, true or false.',node.t==='str'&&typeNames.includes(node.v)?`Write { "type": "${node.v}" }.`:'Write { … }.');return true}
  const out={};built.set(node,out);nodes.set(out,node);
  const get=key=>node.items.get(key),idKey=draft===0?'id':'$id',id=get(idKey);
  // In old drafts nothing counts next to a reference.
  if(draft<3&&get('$ref')?.t==='str'){
   const others=[...node.items.keys()].filter(k=>Object.hasOwn(keywords,k)&&!['$ref','$comment','title','description','default','examples','definitions','$schema',idKey].includes(k));
   if(others.length)report.warn(node.keys.get(others[0])??node.at,`"${others[0]}" next to "$ref" is ignored in ${name}.`,'Put both in a list: "allOf": [ { "$ref": "…" }, { … } ]. Since 2019-09 both count, and Ajv 8 applies both in every draft.');
   reference(out,node,'$ref',base);
   if(get('definitions')?.t==='map')for(const item of get('definitions').items.values())schema(item,base);
   return out;
  }
  if(id?.t==='str'&&!/^#/.test(id.v)){const url=absolute(id.v,base);if(url){base=url.replace(/#$/,'');if(node!==root)resourceCount++;if(!resources.has(base))resources.set(base,node)}}
  else if(id?.t==='str')anchors.set(base+id.v,node);
  for(const key of ['$anchor','$dynamicAnchor'])if(draft>=3&&get(key)?.t==='str')anchors.set(base+'#'+get(key).v,node);
  for(const [key,item] of node.items){
   const at=node.keys.get(key)??item.at,spec=Object.hasOwn(keywords,key)?keywords[key]:null;
   if(!spec||draft<spec[1]||draft>spec[2]){if(!key.startsWith('x-')&&!notes.has(key)&&!referenced(node,key,base))unknown(key,item,at);continue}
   const [kind]=spec;
   if(kind==='type'){if(checkType(item))out.type=toValue(item);continue}
   if(!fits(kind,item)){wrong(key,kind,item);continue}
   if(kind==='ref'){if(key!=='$ref')dynamic??=at;if(key==='$ref'||!get('$ref'))reference(out,node,key,base);else{unknownParts.add(out);skip(at,`"${key}" next to "$ref" is not followed here.`,'Check this part with the program that uses the schema.')}continue}
   if(kind==='regex'){const pattern=checkPattern(item.v,item.at);if(pattern!==null)out.pattern=pattern;continue}
   if(key==='format'&&!knownFormats.includes(item.v)){const close=nearest(item.v,knownFormats);report.warn(item.at,`The format "${short(item.v)}" is not checked here.`,close?`Did you mean "${close}"?`:/^(?:u?int\d*|float|double|decimal)$/.test(item.v)?'It comes from OpenAPI. Use "minimum" and "maximum" if the size matters.':'Use "pattern" if the form of the text matters.');continue}
   if(['schema','items'].includes(kind)&&item.t!=='seq'){out[key]=schema(item,base,`"${key}"`);continue}
   if(kind==='schemaList'||kind==='items'){out[key]=item.items.map((s,i)=>schema(s,base,`Entry ${i+1} of "${key}"`));continue}
   if(kind==='schemas'||kind==='dependencies'){
    const group={};
    for(const [written,s] of item.items){
     const inner=key==='patternProperties'?checkPattern(written,item.keys.get(written)??s.at):whole(written);if(inner===null)continue;
     if(kind==='dependencies'&&s.t==='seq'){if(isNames(s))put(group,inner,toValue(s));else wrong(key,'nameLists',s);continue}
     put(group,inner,schema(s,base,`"${short(inner)}" in "${key}"`));
    }
    if(!['$defs','definitions'].includes(key)){out[key]=group;nodes.set(group,item)}
    if(key==='dependencies'&&draft>=3)report.warn(at,`"dependencies" was split in two in 2019-09. It is checked here, but some programs ignore it in ${name}.`,'Write "dependentRequired" for lists of names and "dependentSchemas" for schemas.');
    continue;
   }
   const met=new Set(),twice=kind==='names'&&item.items.find(n=>met.size===met.add(n.v).size);
   if(twice)report.error(twice.at,`"${short(twice.v)}" stands twice in "${key}".`,'Remove one of them.');
   if(!['any','text','flag'].includes(kind)||['const','uniqueItems','format'].includes(key))out[key]=toValue(item,nodes);
  }
  traps(node,out,get);
  return out;
 }
 // True when a reference points to this unknown keyword or below it, as in OpenAPI's "components".
 let targets;
 function referenced(node,key,base){
  if(!targets){targets=new Set();(function look(n){if(n.t==='seq')n.items.forEach(look);if(n.t==='map')for(const [k,v] of n.items){if(k==='$ref'&&v.t==='str'){const hash=v.v.indexOf('#/');if(hash>=0){const target=walk(root,decode(v.v.slice(hash+1)),true);target.forEach(t=>targets.add(t))}}else look(v)}})(root)}
  return targets.has(node.items.get(key));
 }
 const decode=text=>{try{return segments(decodeURIComponent(text))}catch{return segments(text)}};
 function walk(node,path,trail=false){
  const seen=[];
  for(const part of path){node=node?.t==='map'?node.items.get(part):node?.t==='seq'&&/^(?:0|[1-9]\d*)$/.test(part)?node.items[part]:undefined;if(!node)break;seen.push(node)}
  return trail?seen:node;
 }
 function reference(out,node,key,base){refs.push({out,text:node.items.get(key).v,at:node.items.get(key).at,base})}
 // Finds the target of each reference. A target outside the usual places is read when it is first needed.
 function resolve({out,text,at,base}){
  const url=absolute(text,base);if(!url){report.error(at,`"${short(text)}" is not a valid reference.`,'Write "#/$defs/name".');return}
  const hash=url.indexOf('#'),file=hash<0?url:url.slice(0,hash),part=hash<0?'':url.slice(hash+1),home=resources.get(file);
  const id='r'+links++;
  const link=target=>{out.$ref=text;Object.defineProperty(out,'__absolute_ref__',{value:id});lookup[id]=target};
  if(!home){
   link(true);unknownParts.add(out);const known=Object.keys(names).includes(file)||/^https?:\/\/json-schema\.org\//.test(file);
   return skip(at,`"${short(text)}" is another file. It is not loaded, so this part is not checked.`,known?'Your data is then checked against everything else in this schema.':'Copy that schema into "'+(draft<3?'definitions':'$defs')+'" and refer to it as "#/'+(draft<3?'definitions':'$defs')+'/name".');
  }
  if(!part)return link(schema(home,file));
  const target=part.startsWith('/')?walk(home,decode(part)):anchors.get(file+'#'+part);
  if(target)return link(schema(target,file));
  const path=decode(part),parent=part.startsWith('/')?walk(home,path.slice(0,-1)):null,last=path.at(-1)??part;
  const other=path[0]==='definitions'?'$defs':path[0]==='$defs'?'definitions':null;
  const moved=other&&walk(home,[other,...path.slice(1)]),close=parent?.t==='map'&&nearest(last,[...parent.items.keys()]);
  link(true);report.error(at,`"${short(text)}" points to nothing in this schema.`,moved?`It is under "${other}": write "#/${other}/${path.slice(1).join('/')}".`:close?`Did you mean "#/${[...path.slice(0,-1),close].join('/')}"?`:parent?.t==='map'&&parent.items.size?'Known there: '+short([...parent.items.keys()].join(', '),120)+'.':'Check the path. It starts at the top of the schema: "#/$defs/name".');
 }

 // Valid schemas that do not do what they seem to do.
 function traps(node,out,get){
  const at=key=>node.keys.get(key)??node.at,types=out.type===undefined?null:[out.type].flat();
  for(const [key,value] of node.items){
   const spec=Object.hasOwn(keywords,key)?keywords[key]:null,on=spec?.[3];if(!on||!types||value===undefined||draft<spec[1]||draft>spec[2])continue;
   if(!types.includes(on)&&!(on==='number'&&types.includes('integer'))){report.warn(at(key),`"${key}" has no effect here: it applies to ${({number:'numbers',string:'text',array:'lists',object:'objects'})[on]}, and "type" is ${types.join(' or ')}.`,key==='minimum'||key==='maximum'?({string:`For the length of text write "${key==='minimum'?'minLength':'maxLength'}".`,array:`For the length of a list write "${key==='minimum'?'minItems':'maxItems'}".`})[types[0]]??'Move it, or correct the type.':'Move it into the part that it is meant for, or correct the type.')}
  }
  if(out.properties&&isNames(get('required')??{})){
   const known=Object.keys(out.properties);
   for(const item of get('required').items)if(!known.includes(item.v)){
    const close=nearest(item.v,known.filter(k=>!out.required?.includes(k)));
    if(close)report.warn(item.at,`"${short(item.v)}" is required, but "properties" has "${close}".`,'Use the same name in both places.');
    else if(forbidden.has(out.additionalProperties)&&!Object.keys(out.patternProperties??{}).some(p=>new RegExp(p,'u').test(item.v)))report.warn(item.at,`"${short(item.v)}" is required, but "additionalProperties": false forbids it. No data can fit.`,'Add it to "properties".');
   }
  }
  for(const [low,high] of [['minimum','maximum'],['minLength','maxLength'],['minItems','maxItems'],['minProperties','maxProperties'],['minContains','maxContains']])if(out[low]>out[high])report.warn(at(low),`"${low}" is larger than "${high}", so no value can fit.`,'Swap or correct the two numbers.');
  if(draft>=2&&!get('if'))for(const key of ['then','else'])if(get(key))report.warn(at(key),`"${key}" without "if" has no effect.`,'Add "if" next to it.');
  if(draft>=3&&!get('contains'))for(const key of ['minContains','maxContains'])if(get(key))report.warn(at(key),`"${key}" without "contains" has no effect.`,'For the length of the list write "'+key.replace('Contains','Items')+'".');
 }

 // The schemas directly inside one schema: [keyword, schema].
 const parts=out=>Object.entries(out).flatMap(([key,v])=>{
  const kind=Object.hasOwn(keywords,key)?keywords[key][0]:'';
  if(key==='$ref')return [[key,lookup[out.__absolute_ref__]]];
  if(kind==='schemas'||kind==='dependencies')return Object.values(v).filter(x=>!Array.isArray(x)).map(x=>[key,x]);
  return ['schema','items','schemaList'].includes(kind)?[v].flat().map(x=>[key,x]):[];
 }).filter(([,x])=>typeof x==='object'&&x!==null);
 const inPlace=['$ref','allOf','anyOf','oneOf','not','if','then','else','dependentSchemas','dependencies'];
 const everySchema=()=>[...built.values()].filter(x=>typeof x==='object'&&!forbidden.has(x));
 // A part that is not known may fit or not. What depends on that is left out, so that no error is invented.
 function leaveOut(){
  const users=new Map();
  for(const out of everySchema())for(const [,x] of parts(out))(users.get(x)??users.set(x,[]).get(x)).push(out);
  const open=new Set(unknownParts),queue=[...open];
  while(queue.length)for(const user of users.get(queue.pop())??[])if(!open.has(user)){open.add(user);queue.push(user)}
  for(const out of everySchema()){
   const direct=parts(out),touched=new Set(direct.filter(([,x])=>open.has(x)).map(([key])=>key)),drop=(shown,...keys)=>{
    const found=keys.filter(k=>Object.hasOwn(out,k));if(!found.length)return;for(const k of found)delete out[k];
    const node=nodes.get(out);skip(node.keys.get(shown)??node.at,`"${shown}" is not checked, because it depends on a part that is not known.`,'Check this part with the program that uses the schema.');
   };
   if(unknownParts.has(out)||inPlace.some(k=>touched.has(k)))for(const k of ['unevaluatedProperties','unevaluatedItems'])drop(k,k);
   for(const k of ['not','oneOf'])if(touched.has(k))drop(k,k);
   if(touched.has('if'))drop('if','if','then','else');
   if(touched.has('contains'))drop('contains','contains','minContains','maxContains');
  }
 }
 // A schema that leads back to itself for the same value can never be finished.
 function findLoop(){
  const state=new Map();
  for(const first of everySchema()){
   if(state.has(first))continue;
   const trail=[{out:first,next:parts(first).filter(([k])=>inPlace.includes(k)).values()}];state.set(first,1);
   while(trail.length){
    const {value:step,done}=trail.at(-1).next.next();
    if(done){state.set(trail.pop().out,2);continue}
    const x=step[1];
    if(state.get(x)===1)return report.error(nodes.get(x).at,'This schema refers to itself for the same value, without an end.','Put the reference under "properties" or "items", so that each step goes one level deeper into the data.');
    if(!state.has(x)){state.set(x,1);trail.push({out:x,next:parts(x).filter(([k])=>inPlace.includes(k)).values()})}
   }
  }
 }

 const value=schema(root,BASE);
 for(let i=0;i<refs.length;i++)resolve(refs[i]);
 findLoop();if(unknownParts.size)leaveOut();
 if(dynamic!==null&&resourceCount>1)skip(dynamic,'This reference can point to different schemas, depending on where the check came from. Here it always means the nearest one.','Check this part with the program that uses the schema.');
 return {value,lookup,nodes,forbidden,unchecked};
}
