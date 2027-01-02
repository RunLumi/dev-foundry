// Reads strict JSON into the tree of yaml-tree.mjs. Unlike JSON.parse it says where and why a text is not JSON,
// keeps every digit and the order of the keys, and notices keys that are used twice. Each value carries "at", its place in the
// text, and each object "keys", the places of its keys.
export const MAX_DEPTH=200;
export class JSONProblem extends Error{constructor(offset,problem,fix){super(problem);Object.assign(this,{offset,problem,fix})}}
const number=/-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][-+]?\d+)?/y,space=/[ \t\n\r]*/y,word=/[A-Za-z_$][\w$]*/y;

export function readJSON(text,duplicate=()=>{}){
 let at=0;
 const fail=(problem,fix,offset=at)=>{throw new JSONProblem(Math.min(offset,Math.max(0,text.length-1)),problem,fix)};
 const skip=()=>{space.lastIndex=at;space.test(text);at=space.lastIndex;if(text[at]==='/'&&/[/*]/.test(text[at+1]))fail('JSON has no comments.','Remove the comment. YAML allows comments that start with #.')};
 function string(){
  const start=at++;
  for(;;at++){
   const c=text[at];
   if(c===undefined)fail('A quote is opened here and never closed.','Add the closing " at the end of the text.',start);
   if(c==='"')break;
   if(c==='\\'){if(!/^(?:["\\/bfnrt]|u[0-9a-fA-F]{4})/.test(text.slice(at+1,at+6)))fail('A backslash stands before a character that JSON does not know.','Write two backslashes for a real one, such as "C:\\\\new".');at++;continue}
   if(c==='\n'||c==='\r')fail('The text in quotes runs over the end of the line.','Close the quote on the same line, or write \\n for a line break.',start);
   if(c<' ')fail('There is a tab or another control character inside quotes.','Write \\t for a tab.');
  }
  return JSON.parse(text.slice(start,++at));
 }
 function value(depth){
  if(depth>MAX_DEPTH)fail('The data is nested more than '+MAX_DEPTH+' levels deep.','Check a smaller part.');
  skip();const c=text[at];
  const start=at;
  if(c==='"')return {t:'str',v:string(),at:start};
  if(c==='{')return {...object(depth),at:start};
  if(c==='[')return {...list(depth),at:start};
  number.lastIndex=at;const n=number.exec(text);
  if(n){const after=at+n[0].length;if(/[\w.]/.test(text[after]??''))fail('This is not a JSON number.','Numbers have no leading zero, no + sign and no letters. Put other text in double quotes.');at=after;return {t:'raw',v:n[0],at:start}}
  word.lastIndex=at;const w=word.exec(text)?.[0];
  if(['true','false','null'].includes(w)){at+=w.length;return {t:'raw',v:w,at:start}}
  if(w)fail(/^(?:True|False|None|undefined|NaN|Infinity)$/.test(w)?`JSON does not know ${w}.`:'Text must be in double quotes.',/^(?:True|False)$/.test(w)?`Write ${w.toLowerCase()}.`:/^(?:None|undefined|NaN|Infinity)$/.test(w)?'Write null.':'Put it in double quotes.');
  if(c==="'")fail('JSON allows only double quotes.',"Replace ' with \".");
  if(c===undefined)fail('The text ends before the JSON is complete.','Check that every { and [ is closed.');
  fail('A value is missing here.','Write a value, or remove the comma or colon before it.');
 }
 const comma=(close,what)=>{
  skip();if(text[at]===close){at++;return false}
  if(text[at]!==',')fail(text[at]===undefined?`A ${close==='}'?'{':'['} is never closed.`:'A comma is missing before this.',text[at]===undefined?'Add '+close+' at the end.':'Put a comma between the two '+what+'.');
  const here=at++;skip();if(text[at]===close)fail('There is a comma after the last '+(close==='}'?'entry':'item')+'.','Remove the comma.',here);
  return true;
 };
 function list(depth){
  at++;const items=[];skip();if(text[at]===']'){at++;return {t:'seq',items}}
  do items.push(value(depth+1));while(comma(']','items'));
  return {t:'seq',items};
 }
 function object(depth){
  at++;const items=new Map(),lines=new Map();skip();if(text[at]==='}'){at++;return {t:'map',items,keys:lines}}
  do{
   skip();const offset=at;
   if(text[at]!=='"')fail(text[at]==="'"?'JSON allows only double quotes.':text[at]===undefined?'A { is never closed.':'A key must be in double quotes.',text[at]===undefined?'Add } at the end.':'Write the key as "name".');
   const key=string();skip();if(text[at]!==':')fail('There is no colon after the key.','Write "key": value.');at++;
   if(items.has(key))duplicate(offset,key,lines.get(key));
   items.set(key,value(depth+1));lines.set(key,offset);
  }while(comma('}','entries'));
  return {t:'map',items,keys:lines};
 }
 const root=value(0);skip();
 if(at<text.length)fail('There is more text after the end of the JSON.',/[[{"]/.test(text[at])?'Check one object at a time, or put them in one list: [ …, … ].':'Remove it.');
 return root;
}
