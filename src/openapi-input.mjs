import {compareOpenAPI} from './openapi.mjs';
async function parseSpec(value){
 if(typeof value!=='string')return value;
 if(value.length>1000000)throw Error('Specification exceeds 1 MB');
 try{return JSON.parse(value)}catch{}
 const yaml=await import('yaml');
 const doc=yaml.parseDocument(value,{uniqueKeys:true});
 if(doc.errors.length)throw Error('Invalid JSON/YAML specification');
 yaml.visit(doc,{Alias(){throw Error('YAML aliases are not supported')}});
 const parsed=doc.toJS({maxAliasCount:0});
 const encoded=JSON.stringify(parsed);
 if(typeof encoded!=='string'||encoded.length>1000000)throw Error('Invalid or oversized YAML document');
 return JSON.parse(encoded);
}
export async function compareSpecFiles(input){return compareOpenAPI({before:await parseSpec(input.before),after:await parseSpec(input.after)})}
