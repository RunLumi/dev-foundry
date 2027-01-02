// Reads a Compose file into plain values, the way Docker Compose does: YAML 1.2 with anchors and merge keys,
// then variables, then type casts. Remembers the line of every value. No file or network access.
import {LineCounter,parseAllDocuments,isAlias,isMap,isScalar,isSeq} from 'yaml';

const MAX_NODES=50000,MAX_DEPTH=60;
export const at=path=>path.join('\u0000');
export const show=path=>path.map((p,i)=>typeof p==='number'?`[${p}]`:(i?'.':'')+p).join('');
// Compose writes list positions as ".0" in schema messages.
export const dotted=path=>path.join('.');

// Stands for a text whose variables have no value here. Checks that need the text leave it alone.
export class Unset{constructor(names,source=''){this.names=names;this.source=source}}
export const isUnset=v=>v instanceof Unset;
export const isObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&!isUnset(v);

const syntax={
 TAB_AS_INDENT:['A tab is used for indentation.','YAML allows only spaces there. Replace the tab with spaces.'],
 BAD_ALIAS:['A value starts with * or & but is not a valid alias or anchor.','If you mean the character itself, put the value in quotes.'],
 BAD_INDENT:['The indentation does not match the lines around it.','Keys of the same block must start in the same column.'],
 BLOCK_AS_IMPLICIT_KEY:['There is a second ": " on this line, or the line is indented too far.','Put a value that contains ": " in quotes, or line it up with the key above.'],
 MULTILINE_IMPLICIT_KEY:['A key runs over more than one line.','A colon may be missing at the end of the key, or a line is indented wrongly.'],
 MISSING_CHAR:['Something is not closed, or a colon is missing.','Check the quotes, brackets and colons on this line and the one above.'],
 UNEXPECTED_TOKEN:['YAML does not expect this here.','Check the indentation of this line, and put values that start with @, `, * or % in quotes.'],
 BAD_SCALAR_START:['A value starts with a character that is reserved in YAML.','Put the value in quotes.']
};

// "$$" is a plain dollar sign; "$(...)" and "$1" are left alone by Compose.
const variable=/\$(?:(\$)|([_a-z][_a-z0-9]*)|\{)/gi;
export function substitute(text,seen,level=0){
 if(level>MAX_DEPTH)return {invalid:true};
 let out='',last=0,unset=[];variable.lastIndex=0;
 for(let m;(m=variable.exec(text));){
  out+=text.slice(last,m.index);
  if(m[1]){out+='$'}
  else if(m[2]){seen({name:m[2]});unset.push(m[2])}
  else{
   let depth=1,i=variable.lastIndex;for(;i<text.length&&depth;i++){if(text[i]==='$'&&text[i+1]==='{'){depth++;i++}else if(text[i]==='}')depth--}
   const inner=depth?null:/^([_a-z][_a-z0-9]*)(?:(:?[-+?])([\s\S]*))?$/i.exec(text.slice(variable.lastIndex,i-1));
   if(!inner)return {invalid:true};
   const [,name,operator,rest='']=inner;variable.lastIndex=i;
   if(operator?.endsWith('?')){seen({name,required:true});unset.push(name)}
   else if(operator?.endsWith('-')){const at=variable.lastIndex,within=[],nested=substitute(rest,v=>within.push(v),level+1);variable.lastIndex=at;if(nested.invalid)return nested;seen({name,default:true});within.forEach(seen);if(nested.unset?.length)unset.push(...nested.unset);else out+=nested.text}
   else if(operator){seen({name,optional:true})}
   else{seen({name});unset.push(name)}
  }
  last=variable.lastIndex;
 }
 return {text:out+text.slice(last),unset};
}

export function readCompose(source){
 const lines=new LineCounter(),findings=[],where=new Map(),variables=new Map();let nodes=0;
 const lineOf=offset=>lines.linePos(offset).line;
 const documents=parseAllDocuments(source,{lineCounter:lines,uniqueKeys:true,prettyErrors:false,logLevel:'silent'});
 const tags=new Map();let merging=0;
 // Inside a merged block, keys that the mapping sets itself keep their own line.
 const place=(path,line)=>{const key=at(path);if(!merging||!where.has(key))where.set(key,line)};
 const result={findings,variables,where,tags,document:null,lines:source.split('\n').length};
 for(const error of (Array.isArray(documents)?documents:[]).flatMap(d=>d.errors)){
  const line=lineOf(Math.min(error.pos[0],Math.max(0,source.length-1)));
  if(error.code==='DUPLICATE_KEY'){findings.push({severity:'error',line,path:'',problem:'This key is already used in the same block.',fix:'Keep one of them, or join their contents.',duplicate:true});continue}
  const [problem,fix]=syntax[error.code]||['This is not valid YAML.','Check the indentation, quotes and colons on this line and the one above.'];
  findings.push({severity:'error',line,path:'',problem,fix});result.broken=true;break;
 }
 if(result.broken)return result;
 const live=(Array.isArray(documents)?documents:[]).filter(d=>d.contents!==null&&!(isScalar(d.contents)&&d.contents.value===null));
 if(live.length>1)findings.push({severity:'warning',line:lineOf(live[1].range[0]),path:'',problem:'The file holds more than one YAML document. Only the first one is checked here.',fix:'Docker Compose merges them. Check each part on its own.'});
 const doc=live[0];if(!doc)return result;
 const anchors=new Map(),open=new Set();
 const fail=(line,problem,fix,docker,path='')=>findings.push({severity:'error',line,path,problem,fix,...(docker?{docker}:{})});
 function target(node,line){const found=anchors.get(node.source);if(!found)fail(line,`The anchor "${node.source}" is not defined above this line.`,'Define it first with &'+node.source+', or put the value in quotes if the star belongs to it.',`unknown anchor '${node.source}' referenced`);return found}
 function convert(node,path,line,depth){
  if(++nodes>MAX_NODES||depth>MAX_DEPTH)throw Error('The file is too large or too deeply nested to check');
  if(node?.range)line=lineOf(node.range[0]);
  if(isAlias(node)){const found=target(node,line);if(!found)return null;if(open.has(found)){fail(line,`The anchor "${node.source}" contains itself.`,'Check the indentation: the line that uses it must not be inside the anchored block.','cycle detected',show(path));return new Unset([])}return convert(found,path,line,depth+1)}
  if(node?.anchor)anchors.set(node.anchor,node);
  if(['!reset','!override'].includes(node?.tag))tags.set(at(path),node.tag);
  if(node?.tag==='!reset')return undefined;
  if(isMap(node)||isSeq(node)){open.add(node);try{return isMap(node)?mapping(node,path,line,depth):node.items.map((item,i)=>{const next=[...path,i];place(next,item?.range?lineOf(item.range[0]):line);const v=convert(item,next,line,depth+1);return v===undefined?null:v})}finally{open.delete(node)}}
  return scalar(node,path,line);
 }
 function mapping(node,path,line,depth){
  const out=Object.create(null),merges=[];
  for(const pair of node.items){
   const keyLine=pair.key?.range?lineOf(pair.key.range[0]):line;let key=isAlias(pair.key)?target(pair.key,keyLine)?.value:isScalar(pair.key)?pair.key.value:undefined;
   if(key==='<<'&&pair.key.type==='PLAIN'){merges.push([pair.value,keyLine]);continue}
   if(typeof key!=='string'){fail(keyLine,`The key ${key===undefined||key===null?'here':key} is not text.`,typeof key==='number'&&typeof path.at(-1)!=='undefined'&&path.includes('ports')?'Write the port pair in quotes and without a space, such as "8080:80".':'Put it in quotes.',`non-string key in ${path.map(p=>typeof p==='number'?`[${p}]`:p).join('.').replaceAll('.[','[')}: ${key}`,show(path));key=String(key)}
   const next=[...path,key];place(next,keyLine);
   const value=pair.value===null?null:convert(pair.value,next,keyLine,depth+1);
   if(value!==undefined)out[key]=value;
  }
  for(const [value,mergeLine] of merges)for(let source of isSeq(value)?value.items:[value]){
   if(isAlias(source))source=target(source,mergeLine);if(!source)continue;
   if(open.has(source)){fail(mergeLine,'This block is merged into itself.','Check the indentation: the line with << must not be inside the anchored block.','cycle detected',show(path));continue}
   if(!isMap(source)){fail(mergeLine,'The merge key << needs a mapping.','Point it to an anchor on a mapping, such as <<: *common.','map merge requires map or sequence of maps as the value',show(path));continue}
   if(source.tag==='!reset')continue;
   let base;merging++;try{base=convert(source,path,mergeLine,depth+1)}finally{merging--}
   if(!base)continue;
   for(const key of Object.keys(base)){if(!Object.hasOwn(out,key))out[key]=base[key]}
  }
  return out;
 }
 function scalar(node,path,line){
  const value=node?.value??null;
  if(typeof value==='number'&&/^0\d*[89]\d*$/.test(node.source||'')&&path.at(-2)==='ports')fail(line,`The port ${node.source} starts with a zero.`,`Write ${value}.`,'invalid type float64 for port',show(path));
  if(typeof value!=='string')return typeof value==='bigint'?Number(value):value;
  const seen=v=>{const old=variables.get(v.name);if(!old)variables.set(v.name,{...v,line});else{old.required||=v.required;if(old.default===undefined&&v.default!==undefined)old.default=v.default}};
  const done=substitute(value,seen);
  if(done.invalid){fail(line,'A "${" is not followed by a valid variable.','Write ${NAME} or ${NAME:-default}. For a real dollar sign write $$.',`invalid interpolation format for ${path.map(p=>typeof p==='number'?`[${p}]`:p).join('.')}`,show(path));return new Unset([])}
  return done.unset.length?new Unset(done.unset,value):done.text;
 }
 result.document=convert(doc.contents,[],1,0);result.root=true;
 return result;
}

const service=['services.*','jobs.*'],any='*';
const casts=[
 ...['cpu_count','cpu_period','cpu_quota','cpu_rt_period','cpu_rt_runtime','cpu_shares','oom_score_adj','pids_limit','ulimits.*','ulimits.*.hard','ulimits.*.soft','healthcheck.retries','ports.*.target','deploy.replicas','deploy.update_config.parallelism','deploy.rollback_config.parallelism','deploy.restart_policy.max_attempts','deploy.placement.max_replicas_per_node','scale'].map(p=>[p,'integer']),
 ...['cpu_percent','cpus','deploy.update_config.max_failure_ratio','deploy.rollback_config.max_failure_ratio'].map(p=>[p,'number']),
 ...['init','networks.*.use_service_name_alias','oom_kill_disable','privileged','read_only','volumes.*.read_only','volumes.*.volume.nocopy','depends_on.*.required','depends_on.*.restart','healthcheck.disable','stdin_open','tty'].map(p=>[p,'boolean'])
].flatMap(([p,type])=>service.map(s=>[(s+'.'+p).split('.'),type])).concat(['networks.*.external','networks.*.internal','networks.*.attachable','networks.*.enable_ipv4','networks.*.enable_ipv6','volumes.*.external','secrets.*.external','configs.*.external'].map(p=>[p.split('.'),'boolean']));

// Compose turns text into a number or a boolean at these places, and refuses text that is neither.
export function castValues(document,report){
 for(const [pattern,type] of casts){
  (function walk(parent,i,path){
   if(parent===null||typeof parent!=='object'||isUnset(parent))return;
   const keys=pattern[i]===any?(Array.isArray(parent)?parent.keys():Object.keys(parent)):Object.hasOwn(parent,pattern[i])?[pattern[i]]:[];
   for(const key of keys){
    const value=parent[key],here=[...path,key];
    if(i<pattern.length-1){walk(value,i+1,here);continue}
    if(typeof value!=='string')continue;
    if(type==='boolean'){
     const word=value.toLowerCase();
     if(['true','y','yes','on'].includes(word))parent[key]=true;else if(['false','n','no','off'].includes(word))parent[key]=false;
     else{report(here,'This must be true or false.','Write true or false.',`error while interpolating ${dotted(here)}: failed to cast to expected type`);parent[key]=new Unset([])}
     if(!['true','false'].includes(word)&&!isUnset(parent[key]))report(here,`YAML 1.2 reads "${value}" as text. Compose still accepts it.`,`Write ${parent[key]}.`,`"${value}" for boolean is not supported by YAML 1.2`,'warning');
    }else{
     const ok=type==='integer'?/^[+-]?\d[\d_]*$/.test(value):/^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i.test(value);
     if(ok)parent[key]=Number(value.replaceAll('_',''));else{report(here,'This must be a '+(type==='integer'?'whole number':'number')+'.','Write digits only.',`error while interpolating ${dotted(here)}: failed to cast to expected type`);parent[key]=new Unset([])}
    }
   }
  })(document,0,[]);
 }
}
