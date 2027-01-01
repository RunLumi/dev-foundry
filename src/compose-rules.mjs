// The Compose schema and the consistency rules that Docker Compose applies after it, with plain explanations.
import {composeSchema} from './compose-schema.mjs';
import {at,show,dotted,isUnset,isObject} from './compose-read.mjs';

const deref=s=>s.$ref?deref(composeSchema.$defs[s.$ref.split('/').pop()]):s;
// Joins allOf parts, so that one list of known keys is left.
const flat=new Map();
function flatten(schema){
 schema=deref(schema);if(!schema.allOf)return schema;if(flat.has(schema))return flat.get(schema);
 const parts=[...schema.allOf.map(flatten),schema],out={...schema,type:'object',properties:Object.assign({},...parts.map(p=>p.properties)),patternProperties:Object.assign({},...parts.map(p=>p.patternProperties)),closed:schema.unevaluatedProperties===false};
 delete out.allOf;flat.set(schema,out);return out;
}
const kind=v=>v===null?'null':Array.isArray(v)?'array':isUnset(v)?'unset':typeof v==='object'?'object':typeof v==='string'?'string':typeof v==='boolean'?'boolean':'number';
const fits=(type,v)=>{const k=kind(v);return k==='unset'?!['object','array'].includes(type):type==='integer'?k==='number'&&Number.isInteger(v):type===k};
const typesOf=s=>s.type?[s.type].flat():[];
const branchesOf=s=>s.oneOf?s.oneOf.map(flatten):null;
const goName={object:'mapping'},plain={object:'a block of keys',array:'a list',string:'text',number:'a number',integer:'a whole number',boolean:'true or false',null:'nothing'};
const found={object:'a block of keys',array:'a list',string:'text',number:'a number',boolean:'true or false',null:'empty'};
const listed=words=>words.length<2?words.join(''):words.slice(0,-1).join(', ')+' or '+words.at(-1);
const allowedTypes=s=>[...new Set(s.oneOf?s.oneOf.flatMap(b=>allowedTypes(flatten(b))):typesOf(s))];
// Compose removes repeated entries in these lists before it checks them.
const deduplicated=new Set(['annotations','args','additional_contexts','tags','labels','cap_add','cap_drop','configs','dns','dns_opt','dns_search','environment','env_file','expose','aliases','link_local_ips','ports','profiles','secrets','sysctls','tmpfs','volumes','devices','platforms']);

export function distance(a,b){
 const rows=[...Array(a.length+1)].map((_,i)=>[i]);for(let j=0;j<=b.length;j++)rows[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){rows[i][j]=Math.min(rows[i-1][j]+1,rows[i][j-1]+1,rows[i-1][j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])rows[i][j]=Math.min(rows[i][j],rows[i-2][j-2]+1)}
 return rows[a.length][b.length];
}
const plainName=s=>s.toLowerCase().replaceAll('-','_');
export const nearest=(word,options)=>{if(word.length>40||options.length>300)return;const w=plainName(word),limit=w.length<4?0:w.length<6?1:2;return options.map(o=>[distance(w,plainName(o)),o]).filter(([d])=>d<=limit).sort((a,b)=>a[0]-b[0])[0]?.[1]};
// Where a key would be right, looking at most three levels below a service.
let places;
function placeOf(key){
 if(!places){places=new Map();(function walk(schema,path){
  schema=flatten(schema);for(const s of schema.oneOf?schema.oneOf.map(flatten):[schema])for(const [name,child] of Object.entries(s.properties||{})){if(path.length&&!places.has(name))places.set(name,path);if(path.length<3&&!['pre_start','develop'].includes(name))walk(child,[...path,name])}
 })(composeSchema.$defs.service,[])}
 return places.get(key);
}
const looksLikeService=v=>isObject(v)&&['image','build'].some(k=>Object.hasOwn(v,k));

function unknownKey(key,value,path,known){
 const top=path.length===0,inService=path.length===2&&path[0]==='services';
 const problem=top?`"${key}" is not a top-level key of a Compose file.`:`Docker Compose does not know "${key}" here.`;
 if(looksLikeService(value))return [problem,top?'It looks like a service. Move it under services: and indent it.':'It looks like a service. Move it left, to the level of the other services.'];
 const close=nearest(key,known);if(close)return [problem,`Did you mean "${close}"?`];
 if(top)return [problem,'Only '+listed(known.filter(k=>k!=='version'&&k!=='jobs'))+' may start at the left edge. To keep your own data, start the key with x-.'];
 const place=inService&&placeOf(key);
 if(place)return [problem,`It belongs under ${place.join('.')}.`];
 if(!known.length||known.length>14)return [problem,'Check the spelling and the indentation, or remove it.'];
 return [problem,'Known keys here: '+known.join(', ')+'.'];
}
function wrongType(value,schema,path){
 const types=allowedTypes(schema),k=kind(value),name=path.at(-1),last=typeof name==='number'?'This entry':`"${name}"`;
 if(k==='null')return [`${last} is empty.`,types.includes('array')&&!types.includes('string')?'Add at least one entry, or delete the line. An empty list is [].':types.includes('object')&&!types.includes('string')?'Add its content, or delete the line. An empty block is {}.':'Give it a value, or delete the line.'];
 const problem=`${last} must be ${listed(types.filter(t=>t!=='null').map(t=>plain[t]))}, not ${found[k]}.`;
 let fix='Check the indentation and the form of this value.';
 if(k==='string'&&!types.includes('string')){
  if(!types.includes('array')&&/^[\w.-]+:\S/.test(value))fix='Put a space after the colon.';
  else if(types.includes('array'))fix='Write it as a list: each entry on its own line, starting with "- ".';
  else fix='Write its keys below it, indented.';
 }else if(['number','boolean'].includes(k)&&types.includes('string'))fix='Put the value in quotes.';
 else if(k==='object'&&types.includes('array'))fix='Write it as a list: start each entry with "- ".';
 else if(k==='object'&&types.includes('string'))fix='Put the value on the same line as the key. If it contains ": ", put it in quotes.';
 else if(k==='array'&&types.includes('object'))fix='Remove the "- " in front of the entries.';
 else if(k==='array')fix='Write a single value without "- " or brackets.';
 return [problem,fix];
}
function typeText(schema){const names=typesOf(schema).map(t=>goName[t]||t).sort();return 'must be a '+(names.length>1?names.slice(0,-1).join(', ')+' or '+names.at(-1):names[0])}

export function checkSchema(value,schema=composeSchema,path=[]){
 schema=flatten(schema);
 const error=(text,docker,where=path)=>({path:where,problem:text[0],fix:text[1],docker:`${dotted(where)} ${docker}`});
 const branches=branchesOf(schema);
 if(branches){
  let best,first;
  for(const branch of branches){
   const errors=checkSchema(value,branch,path);if(!errors.length)return [];
   first??=errors[0];
   if(typesOf(branch).some(t=>fits(t,value))&&(!best||errors.length<best.length))best=errors;
  }
  if(!best)return [error(wrongType(value,schema,path),first.docker.slice(dotted(path).length+1))];
  // Compose names the first form when the chosen one only lacks a key, else the exact fault.
  return best.map(e=>/missing property/.test(e.docker)&&e.path===path?{...e,docker:first.docker}:e);
 }
 const types=typesOf(schema);
 if(types.length&&!types.some(t=>fits(t,value)))return [error(wrongType(value,schema,path),typeText(schema))];
 if(isUnset(value))return [];
 const out=[];
 if(schema.enum&&!schema.enum.includes(value))out.push(error([`"${value}" is not allowed here.`,'Use '+listed(schema.enum)+'.'],`value must be one of ${schema.enum.map(e=>`'${e}'`).join(', ')}`));
 if(schema.pattern&&typeof value==='string'&&!new RegExp(schema.pattern).test(value))out.push(error([`"${value}" is not a valid value for ${path.at(-1)}.`,path.at(-1)==='pull_policy'?'Use always, never, missing, if_not_present, build, daily, weekly or every_12h.':'Use at least two characters: letters, digits, dots, dashes or underscores.'],`'${value}' does not match pattern '${schema.pattern}'`));
 if(typeof value==='number'&&(value<schema.minimum||value>schema.maximum))out.push(error([`${value} is out of range.`,schema.maximum===undefined?`Use ${schema.minimum} or more.`:`Use a value from ${schema.minimum} to ${schema.maximum}.`],value<schema.minimum?`minimum: got ${value}, want ${schema.minimum}`:`maximum: got ${value}, want ${schema.maximum}`));
 if(Array.isArray(value)){
  if(schema.uniqueItems&&!deduplicated.has(path.findLast(p=>typeof p==='string'))){const seen=new Map();for(const [i,v] of value.entries()){if(isUnset(v))continue;const key=JSON.stringify(v);if(seen.has(key)){out.push(error(['This entry is in the list twice.','Remove one of them.'],`items at ${seen.get(key)} and ${i} are equal`,path));out.at(-1).at=[...path,i];break}seen.set(key,i)}}
  if(schema.items)for(const [i,v] of value.entries()){const here=[...path,i],errors=checkSchema(v,schema.items,here);if(typeof v!=='string'&&['environment','labels','args'].includes(path.at(-1)))for(const e of errors){e.docker=`${dotted(path)}.[${i}]: unexpected type`;if(isObject(v)&&path.at(-1)!=='args')e.fix='In a list write name=value. Or drop the "- " and keep name: value.'}out.push(...errors)}
 }
 if(isObject(value)){
  const known=Object.keys(schema.properties||{}),patterns=Object.entries(schema.patternProperties||{}).map(([p,s])=>[new RegExp(p),s]);
  for(const [key,v] of Object.entries(value)){
   const here=[...path,key];
   if(Object.hasOwn(schema.properties||{},key)){out.push(...checkSchema(v,schema.properties[key],here));continue}
   const matches=patterns.filter(([p])=>p.test(key));if(matches.length){for(const [,s] of matches)out.push(...checkSchema(v,s,here));continue}
   if(schema.closed){const e=error(unknownKey(key,v,path,known),'false schema',here);out.push(e)}
   else if(schema.additionalProperties===false){
    const text=!known.length&&patterns.length?[`"${key}" is not a valid name.`,'Use letters, digits, dots, dashes and underscores only.']:unknownKey(key,v,path,known);
    out.push({...error(text,`additional properties '${key}' not allowed`),at:here,extra:true});
   }
  }
  for(const key of schema.required||[])if(!Object.hasOwn(value,key))out.push(error([`"${key}" is missing.`,key==='condition'?'Add condition: service_started, service_healthy or service_completed_successfully.':key==='type'&&path.includes('volumes')?'Add type: bind for a folder, or type: volume for a named volume.':`Add ${key} to this block.`],`missing property '${key}'`));
 }
 return out;
}

const drive=(buffer,c)=>c===':'&&/^[a-z]$/i.test(buffer);
export function parseVolume(spec){
 if(!spec)return {error:'invalid empty volume spec'};
 if(spec.length<3)return {target:spec,type:'volume'};
 const parts=[];let buffer='';
 for(let i=0;i<=spec.length;i++){const c=spec[i];if(c===undefined||(c===':'&&!drive(buffer,c))){if(!buffer)return {error:'empty section between colons'};if(parts.length===2&&c===':')return {error:'too many colons'};parts.push(buffer);buffer=''}else buffer+=c}
 const [source,target]=parts.length===1?['',parts[0]]:parts;
 return {source,target,type:/^[./~]|^\\\\|^[a-z]:/i.test(source)?'bind':'volume'};
}
const isIP=ip=>/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)?ip.split('.').every(n=>Number(n)<256&&(n==='0'||!n.startsWith('0'))):/^[0-9a-f:.]+$/i.test(ip)&&ip.includes(':');
const range=text=>{const m=/^(\d+)(?:-(\d+))?$/.exec(text);if(!m)return null;const from=Number(m[1]),to=Number(m[2]??m[1]);return from<=to&&to<=65535?[from,to]:null};
export function parsePort(value){
 if(typeof value==='number'&&!Number.isInteger(value))return {error:`invalid type float64 for port`,why:'A port must be a whole number.'};
 const text=String(value),slash=text.indexOf('/'),spec=slash<0?text:text.slice(0,slash),protocol=(slash<0?'':text.slice(slash+1)).toLowerCase()||'tcp';
 const parts=spec.split(':'),container=parts.pop(),host=parts.pop()??'',ip=parts.join(':').replace(/^\[(.*)\]$/,'$1');
 if(!container)return {error:`no port specified: ${text}<empty>`,why:'The container port is missing.'};
 const inside=range(container);if(!inside)return {error:`invalid containerPort: ${container}`,why:`"${container}" is not a container port. Ports are numbers up to 65535, without spaces.`};
 const outside=host?range(host):null;if(host&&!outside)return {error:`invalid hostPort: ${host}`,why:`"${host}" is not a host port. Ports are numbers up to 65535, without spaces.`};
 if(outside&&outside[1]-outside[0]!==inside[1]-inside[0]&&inside[0]!==inside[1])return {error:`invalid ranges specified for container and host Ports: ${container} and ${host}`,why:'The two port ranges do not have the same length.'};
 if(!['tcp','udp','sctp'].includes(protocol))return {error:`invalid proto: ${protocol}`,why:`"${protocol}" is not a protocol for ports.`,fix:'Use /tcp or /udp, or leave it out.'};
 if(ip&&!isIP(ip))return {error:`invalid IP address: ${ip}`,why:`"${ip}" is not an IP address.`,fix:'Write address:host port:container port, such as "127.0.0.1:8080:80".'};
 return {ip,host:outside,container:inside,protocol};
}
const duration=/^[+-]?(0|((\d+(\.\d*)?|\.\d+)(ns|us|µs|μs|ms|s|m|h))+)$/;
const size=/^-?\d+(\.\d+)*\s?([kmgtp]i?)?b?$/i;
const names=v=>Array.isArray(v)?v.filter(x=>typeof x==='string'):isObject(v)?Object.keys(v):[];
const bytes=v=>{if(typeof v==='number')return v;const m=/^(\d+(?:\.\d+)?)\s?([kmgtp])?i?b?$/i.exec(v);return m?Math.trunc(Number(m[1])*1024**(m[2]?'kmgtp'.indexOf(m[2].toLowerCase())+1:0)):NaN};
const has=(o,k)=>isObject(o)&&Object.hasOwn(o,k)&&o[k]!==null;
const text=v=>typeof v==='string'?v:'';
const suggest=(name,section)=>{const close=isObject(section)&&nearest(name,Object.keys(section));return close?`Did you mean "${close}"?`:''};

// Joins a service with the one it extends, as Compose does: lists grow, blocks merge, single values are replaced.
// origins remembers from which service each part came, so that a finding can point to its line.
const joined=new Set(['networks','volumes','secrets','configs','ports','depends_on','links','volumes_from','tmpfs','profiles','devices','expose']);
const asMap=(key,v)=>Array.isArray(v)&&v.every(x=>typeof x==='string')?Object.fromEntries(v.map(x=>[x,key==='depends_on'?{condition:'service_started'}:{}])):v;
const mountOf=v=>typeof v==='string'?parseVolume(v).target:isObject(v)?v.target:undefined;
function inherit(base,own,from,to,tags){
 const origins=new Map();
 const origin=(path)=>base.origins.get(at(path))||[...from,...path];
 function join(a,b,path){
  if(path.length===1&&['networks','depends_on'].includes(path[0])&&Array.isArray(a)!==Array.isArray(b)){
   const spots=(v,start)=>Array.isArray(v)?v.forEach((x,i)=>{if(typeof x==='string')origins.set(at([...path,x]),start([...path,i]))}):Object.keys(v).forEach(k=>origins.set(at([...path,k]),start([...path,k])));
   if((isObject(a)||Array.isArray(a))&&(isObject(b)||Array.isArray(b))){spots(a,origin);spots(b,p=>[...to,...p]);a=asMap(path[0],a);b=asMap(path[0],b);if(isObject(a)&&isObject(b))return {...a,...b}}
  }
  if(isObject(a)&&isObject(b)){
   const out={...a};for(const k of Object.keys(a))origins.set(at([...path,k]),origin([...path,k]));
   for(const k of Object.keys(b)){const here=[...path,k],tag=tags.get(at([...to,...here]));out[k]=Object.hasOwn(a,k)&&!tag?join(a[k],b[k],here):b[k];if(!Object.hasOwn(a,k)||tag||typeof b[k]!=='object'||b[k]===null)origins.set(at(here),[...to,...here])}
   for(const k of Object.keys(a))if(tags.get(at([...to,...path,k]))==='!reset')delete out[k];
   return out;
  }
  if(Array.isArray(a)&&Array.isArray(b)&&path.length===1&&joined.has(path[0])){
   const targets=path[0]==='volumes'?new Set(b.map(mountOf)):null,kept=[];
   a.forEach((v,i)=>{if(targets?.has(mountOf(v))||(typeof v==='string'&&b.includes(v)))return;origins.set(at([...path,kept.length]),origin([...path,i]));kept.push(v)});
   b.forEach((v,i)=>origins.set(at([...path,kept.length+i]),[...to,...path,i]));return [...kept,...b];
  }
  origins.set(at(path),[...to,...path]);return b;
 }
 return {value:join(base.value,own,[]),origins};
}

export function checkRules(doc,sendReport,tags=new Map()){
 const services=isObject(doc.services)?doc.services:{},jobs=isObject(doc.jobs)?doc.jobs:{},included=has(doc,'include');
 const exists=name=>Object.hasOwn(services,name)&&isObject(services[name]);
 if(Object.keys(services).length+Object.keys(jobs).length>2000)throw Error('The file has more than 2,000 services');
 // Every service with what it gets from extends in this file. A base in another file stays unknown.
 const complete=new Map(),circles=new Set();
 const baseOf=name=>{const ext=services[name].extends,base=typeof ext==='string'?ext:isObject(ext)&&!has(ext,'file')?text(ext.service):'';return exists(base)?base:''};
 for(const first of Object.keys(services).filter(exists)){
  const chain=[];
  for(let name=first;name&&!complete.has(name);name=baseOf(name)){if(chain.includes(name)){chain.forEach(n=>circles.add(n));break}chain.push(name)}
  for(const n of chain.reverse()){
   const own=services[n],base=baseOf(n),parent=complete.get(base);
   if(own.extends!==undefined&&!parent)complete.set(n,{value:{...own,unknownBase:true},origins:new Map()});
   else complete.set(n,parent?inherit(parent,own,['services',base],['services',n],tags):{value:own,origins:new Map()});
  }
 }
 const whole=name=>complete.get(name).value;
 const report=(path,...rest)=>{
  const origins=path[0]==='services'&&complete.get(path[1])?.origins;
  if(origins?.size)for(let n=path.length;n>2;n--){const from=origins.get(at(path.slice(2,n)));if(from)return sendReport([...from,...path.slice(n)],...rest)}
  return sendReport(path,...rest);
 };
 const profiles=name=>names(whole(name).profiles);
 const active=name=>!profiles(name).length;
 const need=name=>{
  const s=whole(name),out=new Map();
  for(const [i,d] of names(s.depends_on).entries())if(!out.has(d))out.set(d,['depends_on',isObject(s.depends_on)&&s.depends_on[d]?.required===false,isObject(s.depends_on)?d:i]);
  for(const [i,l] of names(s.links).entries())if(!out.has(l.split(':')[0]))out.set(l.split(':')[0],['links',false,i]);
  for(const k of ['network_mode','ipc','pid','uts','cgroup'])if(text(s[k]).startsWith('service:')&&!out.has(s[k].slice(8)))out.set(s[k].slice(8),[k,false]);
  for(const [i,v] of names(s.volumes_from).entries())if(!v.startsWith('container:')&&!out.has(v.split(':')[0]))out.set(v.split(':')[0],['volumes_from',false,i]);
  return out;
 };
 const wanted=[];
 for(const name of Object.keys(services).filter(exists)){
  const s=whole(name),path=['services',name],on=active(name);
  // Compose looks at a service behind a profile only when the profile is on.
  const problem=(where,what,fix,docker)=>on?report(where,what,fix,docker):report(where,what+` Compose reports it when the profile "${profiles(name)[0]}" is on.`,fix,docker,'warning');
  const missing=(where,label,ref,section,example)=>{
   if(included)return report(where,`The ${label} "${ref}" is not defined in this file.`,'Make sure that an included file defines it. Included files are not read here.',undefined,'warning');
   problem(where,`The ${label} "${ref}" is not defined.`,suggest(ref,doc[section])||`Add it at the left edge of the file: ${section}: with ${example} below it.`,`service "${name}" refers to undefined ${label} ${ref}`);
  };
  // A misspelled image is reported once, as a misspelling.
  if(!has(s,'image')&&!Object.keys(s).some(k=>nearest(k,['image','build']))&&!s.unknownBase&&!has(s,'build')&&!has(s,'provider'))problem(path,`The service "${name}" has no image and no build.`,'Add image: with an image name, or build: . to build it from a Dockerfile.',`service "${name}" has neither an image nor a build context specified`);
  if(s.image==='')problem([...path,'image'],'The image name is empty.','Write an image name such as nginx:1.29.',`service "${name}" has neither an image nor a build context specified`);
  const ext=services[name].extends,base=typeof ext==='string'?ext:isObject(ext)&&!has(ext,'file')?text(ext.service):'';
  if(base&&!exists(base)&&!included)report([...path,'extends'],`The service "${base}" that "${name}" extends is not in this file.`,'Check the name, or add file: with the file that holds it.',`service "${base}" not found`);
  if(circles.has(name))report([...path,'extends'],'The extends entries form a circle.','Extend a service that does not lead back here.','Circular reference');
  for(const [dependency,[key,optional,spot]] of need(name)){
   const where=spot===undefined?[...path,key]:[...path,key,spot],docker=`service "${name}" depends on undefined service "${dependency}"`;
   if(!exists(dependency)){
    if(included)report(where,`The service "${dependency}" is not in this file.`,'Make sure that an included file defines it. Included files are not read here.',undefined,'warning');
    else if(Object.hasOwn(jobs,dependency))problem(where,`"${dependency}" is a job. A service can only depend on services.`,'Depend on a service instead.');
    else{const close=nearest(dependency,Object.keys(services));problem(where,`"${name}" needs the service "${dependency}", which does not exist.`,close?`Did you mean "${close}"?`:'Check the name, or add that service.',docker)}
   }else if(on&&!active(dependency)&&!optional)report(where,`"${name}" needs "${dependency}", which starts only with the profile "${profiles(dependency)[0]}".`,'Start with that profile on, give both services the same profile, or set required: false.',docker);
   else if(isObject(s.depends_on)&&s.depends_on[dependency]?.condition==='service_healthy'&&key==='depends_on'){
    const h=whole(dependency).healthcheck;
    if(!h||h.disable===true)report(where,`"${name}" waits until "${dependency}" is healthy, but "${dependency}" has no healthcheck in this file.`,'Add a healthcheck to it. This is fine only if its image brings one.',undefined,'warning');
   }
  }
  const mode=text(s.network_mode);
  if(mode&&names(s.networks).length)problem([...path,'network_mode'],'network_mode and networks cannot be used together.','Keep one of them.',`service ${name} declares mutually exclusive \`network_mode\` and \`networks\``);
  for(const [i,n] of names(s.networks).entries())if(n!=='default'&&!has2(doc.networks,n))missing([...path,'networks',Array.isArray(s.networks)?i:n],'network',n,'networks',`${n}: {}`);
  for(const [kindName,section] of [['secret','secrets'],['config','configs']])for(const [i,entry] of (Array.isArray(s[section])?s[section]:[]).entries()){const ref=typeof entry==='string'?entry:text(entry?.source);if(ref&&!has2(doc[section],ref))missing([...path,section,i],kindName,ref,section,`${ref}: and its source`)}
  for(const ref of names(s.models))if(!has2(doc.models,ref))missing([...path,'models'],'model',ref,'models',`${ref}: and its model`);
  const mounts=new Map(),targets=new Map();
  for(const [i,entry] of (typeof s.tmpfs==='string'?[s.tmpfs]:Array.isArray(s.tmpfs)?s.tmpfs:[]).entries()){
   if(typeof entry!=='string')continue;const t=entry.split(':')[0],where=Array.isArray(s.tmpfs)?[...path,'tmpfs',i]:[...path,'tmpfs'];
   if(mounts.has(t)&&mounts.get(t)!==entry)problem(where,`${t} is mounted twice.`,'Remove one of the two mounts.',`target ${t} already mounted as services.${name}.tmpfs`);mounts.set(t,entry);
  }
  for(const [i,entry] of (Array.isArray(s.volumes)?s.volumes:[]).entries()){
   if(isUnset(entry)||entry===null)continue;const where=[...path,'volumes',i];let v=entry;
   if(typeof entry==='string'){v=parseVolume(entry);if(v.error){problem(where,`"${entry}" is not a valid volume.`,'Write source:target or source:target:ro. A variable that is empty also leaves a part out.',entry?`invalid spec: ${entry}: ${v.error}`:v.error);continue}}
   else if(!has(v,'target')){report(where,'The volume has no target.','Add target: with the path inside the container.',`is missing a mount target`);continue}
   if(v.type==='volume'&&text(v.source)&&!has2(doc.volumes,v.source)){
    if(included)missing(where,'volume',v.source,'volumes',`${v.source}:`);
    else problem(where,`The volume "${v.source}" is not defined.`,suggest(v.source,doc.volumes)||`For a folder next to this file write ./${v.source}. For a named volume add volumes: with ${v.source}: below it, at the left edge of the file.`,`service "${name}" refers to undefined volume ${v.source}`);
   }
   if(v.type==='bind'&&isObject(entry)&&!v.source)problem([...where],'The folder to mount is missing.','Add source: with a path such as ./data.','field Source must not be empty');
   let t=text(v.target);while(t.length>1&&t.endsWith('/'))t=t.slice(0,-1);
   if(t&&mounts.has(t))problem(where,`${t} is already mounted as tmpfs.`,'Remove one of the two mounts.',`target ${t} already mounted as services.${name}.tmpfs`);
   if(t&&targets.has(t))report(where,`Two volumes are mounted at ${t}.`,'Compose keeps only the last one. Remove the other or change its path.',undefined,'warning');else if(t)targets.set(t,i);
  }
  const test=s.healthcheck?.test;
  if(Array.isArray(test)&&test.length&&typeof test[0]==='string'&&!['CMD','CMD-SHELL','NONE'].includes(test[0]))problem([...path,'healthcheck','test'],'A healthcheck list must start with CMD, CMD-SHELL or NONE.','Put "CMD" in front, as in ["CMD", "curl", "-f", "http://localhost"].','healthcheck.test must start either by "CMD", "CMD-SHELL" or "NONE"');
  for(const p of [['healthcheck','interval'],['healthcheck','timeout'],['healthcheck','start_period'],['healthcheck','start_interval'],['stop_grace_period']]){const v=p.reduce((o,k)=>isObject(o)?o[k]:undefined,s);if(typeof v==='string'&&!duration.test(v))report([...path,...p],`"${v}" is not a duration.`,'Write a number with a unit and no space, such as 30s or 1m30s.')}
  for(const p of [['mem_limit'],['mem_reservation'],['memswap_limit'],['shm_size'],['deploy','resources','limits','memory'],['deploy','resources','reservations','memory']]){
   const v=p.reduce((o,k)=>isObject(o)?o[k]:undefined,s);
   if(typeof v==='string'&&!size.test(v))report([...path,...p],`"${v}" is not a size.`,'Write a number with a unit, such as 512M or 2G.');
   else if(p[0]!=='memswap_limit'&&(typeof v==='number'?v<0:/^-\d+$/.test(text(v))))report([...path,...p],'A size cannot be negative.','Remove the line to have no limit.',`invalid value ${v}: must not be negative`);
  }
  for(const part of ['limits','reservations']){const v=s.deploy?.resources?.[part]?.cpus;if(typeof v==='string'&&!/^\+?(\d+(\.\d*)?|\.\d+)$/.test(v))report([...path,'deploy','resources',part,'cpus'],`"${v}" is not a number of CPUs.`,'Write a number such as "0.5".')}
  if(typeof s.mem_swappiness==='number'&&(s.mem_swappiness<-1||s.mem_swappiness>100))report([...path,'mem_swappiness'],'mem_swappiness must be from 0 to 100.','Write a percentage.','mem_swappiness must be a percentage');
  if(Array.isArray(s.extra_hosts))for(const [i,h] of s.extra_hosts.entries())if(typeof h==='string'&&!/[:=]/.test(h))report([...path,'extra_hosts',i],`"${h}" has no address.`,'Write name:address, such as "host.docker.internal:host-gateway".',`invalid additional host, missing IP: ${h}`);
  for(const [key,side,limit,read] of [['mem_limit','limits','memory',bytes],['mem_reservation','reservations','memory',bytes],['cpus','limits','cpus',Number],['pids_limit','limits','pids',Number]]){
   const group=s.deploy?.resources?.[side];if(!has(s,key)||!isObject(group)||isUnset(s[key])||isUnset(group[limit]))continue;
   const a=read(s[key]),b=has(group,limit)?read(group[limit]):0;
   if(a&&!Number.isNaN(a)&&!Number.isNaN(b)&&Math.fround(a)!==Math.fround(b))problem([...path,key],has(group,limit)?`${key} and deploy.resources.${side}.${limit} have different values.`:`${key} is set, but deploy.resources.${side} has no ${limit}.`,`Keep only deploy.resources.${side}.${limit}, or give both the same value.`,`services.${name}: can't set distinct values on '${key}' and 'deploy.resources.${side}.${limit}'`);
  }
  for(const p of [['scale'],['deploy','replicas']]){const v=p.length===1?s.scale:s.deploy?.replicas;if(typeof v==='number'&&v<0)problem([...path,...p],'The number of copies cannot be negative.','Use 0 or more.',`services.${name}.${p.join('.')}: must be greater than or equal to 0`)}
  const replicas=[s.scale,s.deploy?.replicas].find(n=>typeof n==='number');
  if(typeof s.scale==='number'&&typeof s.deploy?.replicas==='number'&&s.scale!==s.deploy.replicas)problem([...path,'scale'],'scale and deploy.replicas have different values.','Keep one of them.',`services.${name}: can't set distinct values on 'scale' and 'deploy.replicas'`);
  if(replicas>1&&text(s.container_name))problem([...path,'container_name'],`${replicas} copies cannot share one container_name.`,'Remove container_name, or run a single copy.',`services.${name}: can't set container_name and`);
  const build=isObject(s.build)?s.build:{};
  for(const [i,entry] of (Array.isArray(build.secrets)?build.secrets:[]).entries()){const ref=typeof entry==='string'?entry:text(entry?.source);if(ref&&!has2(doc.secrets,ref))missing([...path,'build','secrets',i],'build secret',ref,'secrets',`${ref}: and its source`)}
  const contexts=build.additional_contexts,pairs=Array.isArray(contexts)?contexts.map((c,i)=>[i,text(c).slice(text(c).indexOf('=')+1)]):isObject(contexts)?Object.entries(contexts):[];
  for(const [spot,v] of pairs)if(text(v).startsWith('service:')){const other=v.slice(8),where=[...path,'build','additional_contexts',spot];
   if(!exists(other)){if(!included)problem(where,`The service "${other}" does not exist.`,'Check the name.',`service "${name}" declares unknown service "${other}" as additional contexts`)}
   else if(!has(whole(other),'build')&&!whole(other).unknownBase)problem(where,`The service "${other}" has no build, so it cannot be a build context.`,'Use docker-image:// with its image name instead.',`service "${name}" declares non-buildable service "${other}" as additional contexts`)}
  if(has(build,'dockerfile')&&has(build,'dockerfile_inline'))problem([...path,'build','dockerfile_inline'],'dockerfile and dockerfile_inline cannot be used together.','Keep one of them.',`service "${name}" declares mutually exclusive dockerfile and dockerfile_inline`);
  if(names(build.platforms).length&&text(s.platform)&&!build.platforms.includes(s.platform)&&!build.platforms.some(isUnset))problem([...path,'platform'],`build.platforms does not include "${s.platform}".`,'Add it to the list, or change platform.',`service.build.platforms MUST include service.platform "${s.platform}"`);
  if(Array.isArray(s.develop?.watch))for(const [i,w] of s.develop.watch.entries())if(!w?.target&&!['rebuild','restart',undefined].includes(w?.action))problem([...path,'develop','watch',i],`The watch action "${w.action}" needs a target.`,'Add target: with the path inside the container.',`services.${name}.develop.watch: target is required for non-rebuild actions`);
  for(const [where,list] of [[['gpus'],s.gpus],[['deploy','resources','reservations','devices'],s.deploy?.resources?.reservations?.devices]])if(Array.isArray(list))for(const [i,d] of list.entries())if(has(d,'count')&&has(d,'device_ids'))report([...path,...where,i],'count and device_ids cannot be used together.','Keep one of them.','"count" and "device_ids" attributes are exclusive');
  if(typeof s.restart==='string'&&!/^(no|always|unless-stopped|on-failure(:\d+)?|)$/.test(s.restart))report([...path,'restart'],`"${s.restart}" is not a restart policy.`,'Use "no", always, on-failure or unless-stopped. Compose reads the file, but Docker refuses to create the container.',undefined,'warning');
  for(const [i,entry] of (Array.isArray(s.ports)?s.ports:[]).entries()){
   if(isUnset(entry)||entry===null)continue;const where=[...path,'ports',i];let port;
   if(isObject(entry)){
    if(!has(entry,'target')){report(where,'The port has no target.','Add target: with the port inside the container.','is missing a target port');continue}
    const host=['string','number'].includes(typeof entry.published)?range(String(entry.published)):null,inside=range(String(entry.target));
    if(typeof entry.host_ip==='string'&&!isIP(entry.host_ip))report([...where,'host_ip'],`"${entry.host_ip}" is not an IP address.`,'Write an address such as 127.0.0.1.',`invalid ip address: ${entry.host_ip}`);
    port={ip:text(entry.host_ip),host,container:inside,protocol:text(entry.protocol)||'tcp'};
   }else{port=parsePort(entry);if(port.error){report(where,port.why,port.fix||'Write "host port:container port", such as "8080:80".',port.error);continue}}
   if(!port.host)continue;
   if(on)wanted.push({name,where,...port});
   if(on&&replicas>1&&port.host[0]===port.host[1])report(where,`${replicas} copies of "${name}" cannot all use host port ${port.host[0]}.`,'Leave out the host port, or give a range with one port for each copy.',undefined,'warning');
  }
  if(mode==='host'&&(s.ports||[]).length)report([...path,'ports'],'With network_mode: host the ports list has no effect.','Remove the list. The service uses the ports of the host directly.',undefined,'warning');
 }
 for(const [name,job] of Object.entries(jobs)){
  if(Object.hasOwn(services,name))report(['jobs',name],`"${name}" is both a service and a job.`,'Give one of them another name.',`"${name}" is declared both as a service and a job`);
  if(isObject(job)&&!included)for(const [i,d] of names(job.depends_on).entries())if(!exists(d)&&!Object.hasOwn(jobs,d)&&job.depends_on[d]?.required!==false)report(['jobs',name,'depends_on',Array.isArray(job.depends_on)?i:d],`The job "${name}" needs "${d}", which does not exist.`,'Check the name.',`job "${name}" depends on undefined service or job "${d}"`);
 }
 const anyIP=ip=>!ip||ip==='0.0.0.0'||ip==='::';
 for(const [i,b] of wanted.entries()){const a=wanted.slice(0,i).find(a=>a.protocol===b.protocol&&a.host[0]<=b.host[1]&&b.host[0]<=a.host[1]&&a.host[0]===a.host[1]&&b.host[0]===b.host[1]&&(anyIP(a.ip)||anyIP(b.ip)||a.ip===b.ip)&&!(a.name===b.name&&a.container[0]===b.container[0]));if(a)report(b.where,`Host port ${b.host[0]} is already used by "${a.name}".`,'Only one container can use it. Change the first number of the pair.',undefined,'warning')}
 for(const [section,keys] of [['secrets',['file','environment']],['configs',['file','environment','content']]])if(isObject(doc[section]))for(const [name,v] of Object.entries(doc[section])){
  if(!isObject(v))continue;const set=keys.filter(k=>Object.hasOwn(v,k)),where=[section,name];
  if(set.length>1)report(where,`"${name}" has more than one source: ${listed(set).replace(' or ',' and ')}.`,'Keep one of them.',`${section}.${name}: ${keys.join('|')} attributes are mutually exclusive`);
  else if(section==='secrets'&&set.length&&v[set[0]]===''&&!v.external)report([...where,set[0]],`"${set[0]}" is empty.`,'Give it a value.',`secret "${name}" must declare either \`file\` or \`environment\``);
  else if(!set.length&&!Object.hasOwn(v,'external')&&!Object.hasOwn(v,'driver'))report(where,`"${name}" has no source.`,`Add ${listed(keys.map(k=>k+':'))}, or external: true.`,`${section}.${name}: one of ${keys.join('|')} must be set`);
 }
 if(isObject(doc.volumes))for(const [name,v] of Object.entries(doc.volumes)){if(!isObject(v)||!(v.external===true||isObject(v.external)))continue;const extra=Object.keys(v).find(k=>!['external','name'].includes(k)&&!k.startsWith('x-'));if(extra)report(['volumes',name,extra],`An external volume cannot have "${extra}".`,'Docker Compose does not create external volumes. Remove this key, or remove external.',`volumes.${name}: conflicting parameters "external" and "${extra}" specified`)}
 const startOrder=order(Object.keys(services).filter(n=>exists(n)&&active(n)),n=>[...need(n).keys()].filter(d=>exists(d)&&active(d)),report);
 return {startOrder,services:[...complete].map(([name,c])=>[name,c.value])};
}
const has2=(section,name)=>isObject(section)&&Object.hasOwn(section,name);

// Services by start step. Reports the first dependency circle.
function order(list,needs,report){
 const level=new Map();let circle;
 // A list instead of recursion: a chain of 2,000 services overflows a small call stack.
 const visit=first=>{
  const trail=[{name:first,rest:needs(first).values(),level:0}],open=new Map([[first,0]]);
  while(trail.length){
   const top=trail.at(-1),{value:next,done}=top.rest.next();
   if(done){trail.pop();open.delete(top.name);level.set(top.name,top.level);const above=trail.at(-1);if(above)above.level=Math.max(above.level,top.level+1)}
   else if(level.has(next))top.level=Math.max(top.level,level.get(next)+1);
   else if(open.has(next)){circle??=[...trail.slice(open.get(next)).map(t=>t.name),next];top.level=Math.max(top.level,1)}
   else{open.set(next,trail.length);trail.push({name:next,rest:needs(next).values(),level:0})}
  }
 };
 for(const n of list)if(!level.has(n))visit(n);
 if(circle){report(['services',circle[0]],`These services wait for each other: ${circle.join(' → ')}.`,'Remove one of the dependencies.','dependency cycle detected');return []}
 const steps=[];for(const n of list)(steps[level.get(n)]??=[]).push(n);
 return steps.map((services,i)=>({step:i+1,services}));
}
