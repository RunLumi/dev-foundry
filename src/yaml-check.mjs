// The YAML validator: finds errors and silent traps in YAML or JSON, and converts one into the other.
// Follows YAML 1.2 and points out values that programs on YAML 1.1 read differently. No file or network access.
import {LineCounter,parseAllDocuments,isAlias,isMap,isScalar,isSeq,isPair} from 'yaml';
import {read11} from './yaml-11.mjs';
import {readJSON,JSONProblem,MAX_DEPTH} from './json-read.mjs';
import {toJSONText,toYAMLText} from './yaml-tree.mjs';

export const MAX_INPUT=1_000_000;
const MAX_NODES=300_000,MAX_FINDINGS=200,MAX_LINES=20;
export const directions=['auto','yaml-to-json','json-to-yaml','tidy-yaml'];
const nothing={t:'raw',v:'null'};
const short=(text,limit=60)=>{const one=String(text).replace(/\s+/g,' ');return one.length>limit?one.slice(0,limit)+'…':one};

// Collects findings. A warning of the same kind is listed once, with the other lines where it occurs.
function reporter(source,counter){
 const findings=[],kinds=new Map();let errors=0,warnings=0;
 const place=offset=>{const {line,col}=counter.linePos(Math.max(0,Math.min(offset,Math.max(0,source.length-1))));return {line:Math.max(1,line),column:Math.max(1,col)}};
 return {
  findings,place,
  error(offset,problem,fix){errors++;if(findings.length<MAX_FINDINGS)findings.push({severity:'error',...place(offset),problem,fix})},
  warn(kind,offset,problem,fix){
   const at=place(offset),first=kinds.get(kind);
   if(first){if(first.line!==at.line&&first.alsoLines?.at(-1)!==at.line){first.alsoLines??=[];if(first.alsoLines.length<MAX_LINES)first.alsoLines.push(at.line);else first.moreLines=(first.moreLines??0)+1}return}
   warnings++;const finding={severity:'warning',...at,problem,fix};kinds.set(kind,finding);findings.push(finding);
  },
  counts:()=>({errors,warnings})
 };
}

const template=['This is a placeholder of a template, such as Helm or Jinja, not YAML yet.','Fill in the template first, for example with "helm template", and check its output. Or put the whole value in quotes.'];
const noSpace=/^(?:- +)?[^\s:"'{[]+:[^\s/]/,missingSpace=line=>['There is no space after the colon.','Write "'+short(line.replace(/:/,': '),40)+'".'];
// An open quote is reported where it starts, not where the parser gave up.
function startOf(error,source){
 const quote=/closing.*(['"])quote/i.exec(error.message)?.[1];
 return quote?Math.max(0,source.lastIndexOf(quote,error.pos[0]-1)):error.pos[0];
}
// Says in plain words what a parser error means, from its code and the line it is on.
function explain(error,source,lines,line){
 const text=lines[line-1]??'',trimmed=text.trim(),next=lines.slice(line).findIndex(l=>l.trim()&&!l.trim().startsWith('#'));
 if(/\{\{|\{%/.test(text))return template;
 if(/^[ \t]*[\u00a0\u2000-\u200b\u202f\u3000]/.test(text))return ['The line starts with an invisible character that is not a normal space.','Delete the space before the text and type it again. Such characters come from web pages and documents.'];
 if(error.code==='TAB_AS_INDENT'||/^ *\t/.test(text))return ['A tab is used for indentation.','YAML allows only spaces there. Replace the tab with spaces.'];
 if(/^-[^\s-]/.test(trimmed)&&!/^-[\d.]/.test(trimmed))return ['There is no space after the dash.','Write "- '+short(trimmed.slice(1),30)+'", with a space.'];
 if(error.code==='BAD_DQ_ESCAPE')return ['A backslash in double quotes starts a special character, and this one does not exist.','Use single quotes, as in \'C:\\data\', or write two backslashes.'];
 if(error.code==='BAD_ALIAS')return ['A value starts with * or & but is not a valid alias or anchor.','If you mean the character itself, put the value in quotes.'];
 if(error.code==='BAD_SCALAR_START'){const c=source[error.pos[0]];return [`A value cannot start with ${c&&c.trim()?c:'this character'}.`,'Put the value in quotes.']}
 if(/closing.*quote/i.test(error.message))return ['A quote is opened here and not closed, or the next lines of the text are not indented.','Add the closing quote at the end of the value. If the text runs over several lines, indent them.'];
 if(/Comments must be separated/.test(error.message))return ['There is no space before the #.','Put a space before a comment, or the whole value in quotes if the # belongs to it.'];
 if(/Missing ,/.test(error.message)||error.code==='BLOCK_IN_FLOW')return ['A comma is missing between the brackets.','Put a comma after each entry of a { } or [ ].'];
 if(/block-seq-ind on same line/.test(error.message))return ['A list cannot start on the same line as its key.','Put each item on its own line below the key, or write [a, b].'];
 if(/directives-end/.test(error.message))return ['The lines that start with % must be followed by a line with ---.','Add --- below them.'];
 const before=source.slice(0,error.pos[0]).trimEnd();
 if(error.code==='UNEXPECTED_TOKEN'&&/["']$/.test(before)&&before.length>source.lastIndexOf('\n',error.pos[0]-1))return ['Text goes on after the closing quote.','Put the whole value in one pair of quotes. Inside single quotes write \'\' for an apostrophe.'];
 if(/sufficiently indented and end with|Expected flow (?:map|sequence) to end/.test(error.message))return ['A { or [ is not closed before this point, or its closing line is not indented.','Add the missing } or ], and indent every line between the brackets.'];
 if(error.code==='BLOCK_AS_IMPLICIT_KEY'||error.code==='MULTILINE_IMPLICIT_KEY'){
  if(noSpace.test(trimmed))return missingSpace(trimmed);
  if(/:\s.*:(?:\s|$)/.test(text.replace(/"[^"]*"|'[^']*'/g,'""')))return ['There is a second ": " on this line.','Put the value in quotes if the colon belongs to it.'];
  if(/^-\s/.test(trimmed))return ['This list item does not line up with the lines around it.','Put all dashes of one list in the same column, and do not mix list items and keys in one block.'];
  return ['The indentation does not match'+(next>=0?': line '+(line+next+1)+' does not fit below line '+line+'.':'.'),'Start the entries of one block in the same column. A key that already has a value cannot have entries below it.'];
 }
 if(error.code==='BAD_INDENT')return ['The indentation does not match the lines around it.','Start the entries of one block in the same column.'];
 if(error.code==='MISSING_CHAR'&&/map keys? need/i.test(error.message))return noSpace.test(trimmed)?missingSpace(trimmed):['This line is neither a "key: value" pair nor part of the value above.','Add the colon and a space, or indent the line if it continues the text above.'];
 if(/flow/.test(error.message)&&/[\]}]/.test(text))return ['A closing } or ] has no opening one, or something between the brackets is wrong.','Check the brackets and commas on this line. Put the value in quotes if the bracket belongs to it.'];
 if(error.code==='UNEXPECTED_TOKEN'&&!source.slice(source.lastIndexOf('\n',error.pos[0]-1)+1,error.pos[0]).trim())return ['This line does not belong to the block above it.','Start the entries of one block in the same column, and do not mix list items and keys in one block.'];
 return ['YAML does not expect this here.','Check the indentation, quotes and colons on this line and the one above.'];
}

const versionLike=/^[1-9]\d*\.[1-9]\d*0$|^[1-9]\d*\.0\d*0$/;
// Values that are valid but often not what the writer meant.
function checkWord(word,value,offset,report,isKey){
 const old=read11(word),w='"'+short(word)+'"',quote=`Write "${short(word)}" with the quotes if it is text`;
 if(typeof value==='string'){
  if(old.type==='bool')return report.warn('bool',offset,`${w} is text in YAML 1.2. Programs on YAML 1.1, such as PyYAML and Ruby, read ${old.value}.`,`${quote}, or ${old.value} if you mean yes or no.`);
  if(old.type==='int'&&word.includes(':'))return report.warn('clock',offset,`${w} is text in YAML 1.2. Programs on YAML 1.1 read the number ${old.value}, because they count in groups of sixty.`,quote+'.');
  if(old.type==='int'||old.type==='float')return report.warn('number11',offset,`${w} is text in YAML 1.2 and a number in YAML 1.1.`,`${quote}, or write the number in plain digits.`);
  if(/^[“”„‘’«]/.test(word))return report.warn('curly',offset,'The value starts with a curly quote, which YAML treats as part of the text.','Replace it with a straight quote: " or \'.');
  if(/^[\u00a0\u2000-\u200b\u202f\u3000]/.test(word))return report.warn('space',offset,(isKey?'The key':'The value')+' starts with an invisible character that is not a normal space. It became part of the text.','Delete the space before it and type it again.');
  return;
 }
 if(typeof value!=='number'&&typeof value!=='bigint')return;
 if(/^[-+]?0\d/.test(word)&&!word.includes('.'))return report.warn('zero',offset,`The zero in front of ${w} is lost: YAML 1.2 reads ${value}${old.type==='int'&&old.value!==String(value)?`, YAML 1.1 reads ${old.value} (octal)`:old.type==='str'?', YAML 1.1 reads text':''}.`,quote+', such as a postcode or an ID. For a file mode, check what your program expects.');
 if(typeof value==='number'&&!Number.isFinite(value))return report.warn('infinite',offset,/inf|nan/i.test(word)?`JSON has no value for ${w}; it becomes null.`:`${w} is read as a number too large to hold; it becomes null.`,/inf|nan/i.test(word)?'Use a number or text if the file is converted to JSON.':quote+', such as a commit ID.');
 if(/^\d+e\d+$/i.test(word))return report.warn('exponent',offset,`${w} is read as the number ${value}.`,quote+', such as a commit ID.');
 if(old.type==='str'&&/^[-+]?[\d.]+e[-+]?\d+$/i.test(word))return report.warn('number11',offset,`${w} is the number ${value} in YAML 1.2 and text in YAML 1.1.`,'Write '+(/^-?\d+$/.test(String(value))?value:`it with a point and a sign, such as 1.5e+3`)+', which every program reads the same way.');
 if(/^0[ox]/.test(word)&&old.value!==String(value))return report.warn('number11',offset,`${w} is the number ${value} in YAML 1.2 and text in YAML 1.1.`,`Write ${value}, which every program reads the same way.`);
 if(isKey)return;
 if(versionLike.test(word))return report.warn('version',offset,`${w} is a number, so it becomes ${value}.`,quote+', such as a version.');
 if(typeof value==='bigint'&&(value>9007199254740991n||value<-9007199254740991n))report.warn('big',offset,`${w} has more digits than JavaScript and many JSON readers keep.`,quote+', such as an ID.');
}

// Digits are copied from the source when a JavaScript number cannot hold them.
function numberText(value,source){
 if(typeof value==='bigint')return String(value);
 if(!Number.isFinite(value))return 'null';
 source=source.replace(/^\+/,'').replace(/^(-?)0+(?=\d)/,'$1').replace(/^(-?)\./,'$10.').replace(/\.(?=$|[eE])/,'');
 if(/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][-+]?\d+)?$/.test(source)&&source.replace(/[eE].*/,'').replace(/^-?[0.]*/,'').replace('.','').length>15)return source;
 return Object.is(value,-0)?'-0':String(value);
}

// Turns one parsed document into the tree, reporting what it meets.
function convertDocument(doc,source,report,isWorkflow){
 const anchors=new Map(),targets=new Map(),open=new Set();let count=0;
 (function link(node,depth){
  if(depth>MAX_DEPTH)throw Error('The data is nested more than '+MAX_DEPTH+' levels deep');
  if(isAlias(node)){targets.set(node,anchors.get(node.source));return}
  if(isPair(node)){link(node.key,depth);link(node.value,depth);return}
  if(!node)return;
  if(node.anchor)anchors.set(node.anchor,node);
  if(isMap(node)||isSeq(node))node.items.forEach(item=>link(item,depth+1));
 })(doc.contents,0);
 const resolve=(node,offset)=>{
  const found=targets.get(node);
  if(!found)report.error(offset,`"*${short(node.source,40)}" points to an anchor that is not defined above this line.`,'If the star belongs to the value, as in "*.js", put the value in quotes. Otherwise define the anchor first.');
  return found;
 };
 const isMerge=pair=>isScalar(pair.key)&&pair.key.source==='<<'&&pair.key.type==='PLAIN';
 // A file that declares %YAML 1.1 is read by those rules, so there is no difference to report.
 const old=doc.directives?.yaml?.explicit&&doc.directives.yaml.version==='1.1';
 // Checks run only where a value is written, not again for each alias that repeats it.
 // Each value carries its place in the text; an alias has the place where it is used.
 const convert=(node,offset,repeated)=>({...read(node,offset,repeated),at:node?.range?node.range[0]:offset});
 function read(node,offset,repeated){
  if(++count>MAX_NODES)throw Error('The data has more than '+MAX_NODES.toLocaleString('en')+' values, also counting repeated ones');
  if(node?.range)offset=node.range[0];
  if(!node)return nothing;
  if(isAlias(node)){
   const found=resolve(node,offset);if(!found)return nothing;
   if(open.has(found)){report.error(offset,`The anchor &${short(node.source,40)} contains itself.`,'The line that uses it must not be inside the block it repeats.');return nothing}
   return convert(found,offset,true);
  }
  if(isScalar(node)){
   const word=node.source??'';let {value}=node;
   const standard=/^tag:yaml\.org,2002:(int|float|bool|null)$/.exec(node.tag??'')?.[1];
   if(standard&&typeof value==='string'){const read=read11(word);if(read.type===standard||standard==='float'&&read.type==='int')return {t:'raw',v:['NaN','Infinity','-Infinity'].includes(read.value)?'null':read.value};report.error(offset,`"${short(word)}" does not fit the tag !!${standard}.`,'Correct the value or remove the tag.');return nothing}
   if(!repeated&&source[offset-1]==='\t')report.warn('tab',offset,'There is a tab before this value. YAML 1.2 allows it, but PyYAML and others refuse the file.','Use a space.');
   if(node.type==='PLAIN'&&!repeated&&/^-[A-Za-z]/.test(word)&&!source.slice(source.lastIndexOf('\n',offset-1)+1,offset).trim()&&node!==doc.contents)report.warn('dash',offset,`"${short(word,40)}" is read as text, not as a list.`,'Put a space after each dash: "- item".');
   if(node.type==='PLAIN'&&!node.tag&&!repeated&&!old)checkWord(word,value,offset,report,false);
   if(value!==null&&typeof value==='object')return {t:'str',v:word};
   return typeof value==='string'?{t:'str',v:value}:typeof value==='number'||typeof value==='bigint'?{t:'raw',v:numberText(value,word)}:{t:'raw',v:value===true?'true':value===false?'false':'null'};
  }
  open.add(node);
  try{return isSeq(node)?{t:'seq',items:node.items.map(item=>convert(isPair(item)?null:item,offset,repeated))}:mapping(node,offset,repeated)}
  finally{open.delete(node)}
 }
 function keyText(key,offset,repeated){
  if(isAlias(key))key=resolve(key,offset);
  if(!key)return {name:'null',type:'null'};
  if(!isScalar(key)){
   if(source.startsWith('{{',key.range[0])||source[key.range[0]-1]==='{'&&isMap(key)){report.error(offset,...template);return null}
   if(!repeated)report.warn('key',offset,'A list or a mapping is used as a key. JSON allows only text there.','Use a short text as the key.');
   return {name:toJSONText(convert(key,offset,repeated)).replace(/\n\s*/g,' '),type:'collection'};
  }
  // GitHub workflows start with the key "on", which GitHub reads correctly.
  if(key.type==='PLAIN'&&!key.tag&&!repeated&&!old&&!(isWorkflow&&key.source==='on'))checkWord(key.source??'',key.value,offset,report,true);
  const v=key.value;return {name:typeof v==='number'||typeof v==='bigint'?numberText(v,key.source??''):String(v),type:typeof v};
 }
 function mapping(node,offset,repeated){
  const items=new Map(),keys=new Map(),seen=new Map(),merged=new Set();let merges=0;
  for(const pair of node.items){
   const keyAt=pair.key?.range?.[0]??offset;
   if(isMerge(pair)){if(merges++&&!repeated)report.warn('merge',keyAt,'The merge key << is used twice in one block. Programs do not agree on which one wins; here it is the first.','Write one line: <<: [*first, *second].');for(const [name,value] of mergeSource(pair.value,keyAt,repeated))if(!items.has(name)){items.set(name,value);merged.add(name)}continue}
   const key=keyText(pair.key,keyAt,repeated);if(!key)continue;
   const earlier=seen.get(key.name);
   if(earlier&&!repeated){
    if(earlier.type===key.type)report.error(keyAt,`The key "${short(key.name,40)}" is already used on line ${report.place(earlier.at).line} in the same block.`,'Keep one of them, or join their contents. Many programs silently keep only the last one.');
    else report.warn('samekey',keyAt,`Two different keys both become "${short(key.name,40)}" in JSON, and only the last one stays.`,'Rename one of them.');
   }
   if(!earlier)seen.set(key.name,{at:keyAt,type:key.type});
   const empty=pair.value===null||isScalar(pair.value)&&pair.value.value===null&&!pair.value.source;
   if(empty&&!repeated&&pair.key?.range){
    const comment=/^["']?\s*:[ \t]+(#[^\s#!][^\n]*)/.exec(source.slice(pair.key.range[1],pair.key.range[1]+200));
    if(comment)report.warn('comment',keyAt,`The value of "${short(key.name,40)}" is empty, because "${short(comment[1],30)}" is read as a comment.`,'Put a value that starts with # in quotes.');
   }
   if(merged.delete(key.name))items.delete(key.name);
   keys.set(key.name,keyAt);items.set(key.name,convert(pair.value,keyAt,repeated));
  }
  return {t:'map',items,keys};
 }
 function mergeSource(value,offset,repeated){
  const out=new Map();
  for(let part of isSeq(value)?value.items:[value]){
   if(isAlias(part)){part=resolve(part,offset);if(!part)continue;if(open.has(part)){report.error(offset,'This block is merged into itself.','The line with << must not be inside the block it repeats.');continue}}
   if(isSeq(value)===false&&isSeq(part)){for(const [k,v] of mergeSource(part,offset,true))if(!out.has(k))out.set(k,v);continue}
   if(!isMap(part)){report.error(offset,'The merge key << needs a mapping.','Point it to an anchor on a mapping, as in <<: *defaults.');continue}
   for(const [k,v] of convert(part,offset,repeated||part!==value).items)if(!out.has(k))out.set(k,v);
  }
  return out;
 }
 return convert(doc.contents,doc.contents?.range?.[0]??0,false);
}

const numberTags=tags=>tags.map(tag=>tag&&typeof tag==='object'&&/:(?:int|float)$/.test(tag.tag)?{...tag,stringify:node=>node.source??String(node.value)}:tag);
const parse=(source,counter)=>{const docs=parseAllDocuments(source,{lineCounter:counter,prettyErrors:false,uniqueKeys:false,intAsBigInt:true,logLevel:'silent',customTags:numberTags});return Array.isArray(docs)?docs:[]};
const isEmpty=doc=>!doc.contents||isScalar(doc.contents)&&doc.contents.value===null&&!doc.contents.source&&!doc.contents.tag;
const joined=trees=>trees.length===1?trees[0]:{t:'seq',items:trees};

function readYAML(source,report,counter){
 const lines=source.split('\n');
 const all=parse(source,counter);
 for(const doc of all){
  // Later errors in a document usually follow from the first one.
  const error=doc.errors.toSorted((a,b)=>a.pos[0]-b.pos[0])[0];
  if(error?.code==='RESOURCE_EXHAUSTION')throw Error('The data is nested too deeply to check');
  if(error){
   const [problem,fix]=explain(error,source,lines,report.place(error.pos[0]).line);
   report.error(startOf(error,source),problem,fix+(doc!==all[0]&&/^---[ \t]*\n/.test(source)&&isMap(all[0].contents)?' If this is a Markdown file with front matter, paste only the part between the two --- lines.':''));continue
  }
  for(const warning of doc.warnings)if(warning.code==='TAG_RESOLVE_FAILED'&&!/tag:yaml\.org,2002:(?:int|float|bool|null)$/.test(warning.message)){const tag=short(warning.message.replace(/^Unresolved tag: /,''),40);report.warn('tag',warning.pos[0],`${tag} is a tag that only some programs know, such as CloudFormation or Home Assistant. The converted copy has the value without the tag.`,'Nothing to do if your program knows it.')}
 }
 const docs=all.filter(doc=>!isEmpty(doc)),trees=[];
 for(const doc of docs){
  if(doc.errors.length)continue;
  const root=doc.contents;
  if(isScalar(root)&&root.type==='PLAIN'&&typeof root.value==='string'&&(/^-\S/.test(root.source)||/^[^\s:]+:\S/.test(root.source)||/\s/.test(root.source)&&docs.length===1))
   report.warn('text',root.range[0],'The whole text is read as one piece of text, not as keys and values.','Put a space after every colon and after the dash of a list item: "name: value", "- item".');
  trees.push(convertDocument(doc,source,report,isMap(root)&&root.items.some(p=>isScalar(p.key)&&p.key.value==='jobs')));
 }
 if(!docs.length)report.warn('empty',0,'There is no data here, only comments or empty documents.','Paste the file that you want to check.');
 return {trees,all};
}
// Same data with even indentation. Comments, quotes and the spelling of numbers stay.
function tidy(all,trees){
 const docs=all.filter((doc,i)=>!isEmpty(doc)||doc.commentBefore||doc.comment||i<all.length-1);
 const text=docs.map(doc=>doc.toString({lineWidth:0})).map((t,i)=>i&&!t.startsWith('---')&&!t.startsWith('%')?'---\n'+t:t).join('');
 const silent=reporter(text,new LineCounter()),again=readYAML(text,silent,new LineCounter());
 if(silent.counts().errors||toJSONText(joined(again.trees))!==toJSONText(joined(trees)))throw Error('This file cannot be tidied without changing its data. Convert it instead');
 return text;
}

// Text that starts like this is meant as JSON, also when it has a mistake.
const startsAsJSON=/^\s*(?:\[|\{(?![{%]))/,surelyJSON=/^\s*[[{][\s[{]*"/;
// The data of a text with the place of every value, for tools that check it further: {format, findings, trees, place}.
export const readData=input=>inspect({input,direction:'auto'},true);
export const checkYaml=input=>inspect(input,false);
function inspect({input,direction='auto'},forTool){
 if(!directions.includes(direction))throw Error('Unknown direction');
 let source=String(input??'');if(source.length>MAX_INPUT)throw Error('The text is longer than 1 million characters');
 source=source.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');if(!source.trim())throw Error('Paste YAML or JSON first');
 const finish=(format,report,trees,converted)=>{
  const {errors,warnings}=report.counts();
  report.findings.sort((a,b)=>a.line-b.line||a.column-b.column);
  if(forTool)return {format,findings:report.findings,errors,trees:errors?[]:trees,place:report.place};
  return {valid:errors===0,format,documents:trees.length,errors,warnings,findings:report.findings,...(errors||!trees.length?{}:converted())};
 };
 const asJSON=()=>{
  const counter=new LineCounter();counter.addNewLine(0);for(const m of source.matchAll(/\n/g))counter.addNewLine(m.index+1);
  const report=reporter(source,counter);
  try{const tree=readJSON(source,(offset,key,first)=>report.error(offset,`The key "${short(key,40)}" is already used on line ${report.place(first).line} in the same object.`,'Keep one of them. Most programs silently keep only the last one.'));return {report,tree}}
  catch(e){if(!(e instanceof JSONProblem))throw e;report.error(e.offset,e.problem,e.fix);return {report,problem:e}}
 };
 let json=null;
 if(direction==='json-to-yaml'||direction!=='yaml-to-json'&&startsAsJSON.test(source)){
  json=asJSON();
  if(json.tree)return finish('JSON',json.report,[json.tree],()=>({yaml:toYAMLText(json.tree)}));
  if(direction==='json-to-yaml'||direction==='auto'&&surelyJSON.test(source)&&source[json.problem.offset]!=='#')return finish('JSON',json.report,[]);
 }
 const counter=new LineCounter(),report=reporter(source,counter);let read;
 try{read=readYAML(source,report,counter)}catch(e){if(json)return finish('JSON',json.report,[]);if(e instanceof RangeError)throw Error('The data is nested too deeply to check');throw e}
 if(json&&report.counts().errors)return finish('JSON',json.report,[]);
 if(json&&read.all[0]?.contents?.flow){const text=json.problem.problem;report.warn('notjson',json.problem.offset,'This is YAML but not JSON: '+(text.startsWith('JSON')?text:text[0].toLowerCase()+text.slice(1)),json.problem.fix)}
 return finish('YAML',report,read.trees,()=>direction==='tidy-yaml'?{yaml:tidy(read.all,read.trees)}:{json:toJSONText(joined(read.trees))});
}
