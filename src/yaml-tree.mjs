// The data between the two formats: {t:'map',items:Map}, {t:'seq',items:[]}, {t:'str',v} or {t:'raw',v}, where raw is
// a JSON number, true, false or null, written out so that no digit is lost.
import {read11} from './yaml-11.mjs';
// Data that refers to itself many times can grow without end.
export const MAX_OUTPUT=4_000_000;
function collector(){const parts=[];let size=0;return {add(text){size+=text.length;if(size>MAX_OUTPUT)throw Error('The converted data would exceed 4 million characters');parts.push(text)},text:()=>parts.join('')}}

export function toJSONText(root){
 const out=collector();
 (function write(node,pad){
  if(node.t==='str')return out.add(JSON.stringify(node.v));
  if(node.t==='raw')return out.add(node.v);
  const list=node.t==='seq',items=list?node.items:[...node.items],inner=pad+'  ';
  if(!items.length)return out.add(list?'[]':'{}');
  out.add(list?'[':'{');
  items.forEach((item,i)=>{out.add((i?',\n':'\n')+inner);if(list)write(item,inner);else{out.add(JSON.stringify(item[0])+': ');write(item[1],inner)}});
  out.add('\n'+pad+(list?']':'}'));
 })(root,'');
 return out.text();
}

// Characters that YAML does not print as they are, beyond those that JSON already escapes.
const hidden=/[\u007f-\u009f\u00a0\u2028\u2029\ufeff\ufffe\uffff]/g;
const quoted=text=>JSON.stringify(text).replace(hidden,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
// Plain only where old and new readers agree that it is text.
const plain=/^[A-Za-z_/$][\w ./$+()-]*$/;
const number12=/^[-+]?(?:0o[0-7]+|0x[0-9a-fA-F]+|(?:\.\d+|\d+(?:\.\d*)?)(?:[eE][-+]?\d+)?|\.inf|\.Inf|\.INF)$|^\.(?:nan|NaN|NAN)$/;
const safe=text=>plain.test(text)&&!text.endsWith(' ')&&text.length<=200&&!/^[yn]$/i.test(text)&&read11(text).type==='str'&&!number12.test(text);
const block=text=>/^[^\s#][^\n]*\n/.test(text)&&!/[^\n\t\x20-\x7e\u00a1-\u2027\u202a-\ud7ff\ue000-\ufefe\uff00-\ufffd]|[ \t]\n|\n\n$/.test(text)&&!/[ \t]$/.test(text);

// YAML 1.1 takes 1e21 for text; it needs the point and the sign: 1.0e+21.
const numeral=text=>text.replace(/^(-?\d+)(\.\d+)?[eE]([-+]?)(\d+)$/,(_,whole,part,sign,power)=>whole+(part??'.0')+'e'+(sign||'+')+power);

export function toYAMLText(root){
 const out=collector();
 const text=value=>safe(value)?value:quoted(value);
 // "pad" is the indentation of the entries; the first one continues the current line when "inline" is set.
 (function write(node,pad,inline){
  if(node.t==='raw')return out.add(numeral(node.v)+'\n');
  if(node.t==='str'){
   if(pad===null||!block(node.v))return out.add(text(node.v)+'\n');
   const end=node.v.endsWith('\n');
   return out.add('|'+(end?'':'-')+'\n'+(end?node.v.slice(0,-1):node.v).split('\n').map(line=>line?pad+line:'').join('\n')+'\n');
  }
  const list=node.t==='seq',items=list?node.items:[...node.items],own=pad??'';
  if(!items.length)return out.add(list?'[]\n':'{}\n');
  items.forEach((item,i)=>{
   if(i||!inline)out.add(own);
   const value=list?item:item[1],nested=(value.t==='map'&&value.items.size)||(value.t==='seq'&&value.items.length);
   if(list){out.add('- ');write(value,own+'  ',true);return}
   // A key over 1,024 characters needs the long form.
   if(quoted(item[0]).length>1000){out.add('? '+quoted(item[0])+'\n'+own+': ');write(value,own+'  ',true);return}
   out.add(text(item[0])+':'+(nested?'\n':' '));write(value,own+'  ',false);
  });
 })(root,null,false);
 return out.text();
}
