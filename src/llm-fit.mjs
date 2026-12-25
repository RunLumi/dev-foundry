// Which published file of a model fits a computer, and how long a context it leaves room for.
// Sizes follow the memory code of llama.cpp; tests/llm-fit.test.mjs holds what llama.cpp itself reports.
import {models,computers,modelsReadOn} from './llm-models.mjs';
const GiB=2**30,MiB=2**20;
// Macs with 8 GB: two thirds, a cautious assumption.
const macShare=gb=>gb<=8?2/3:.74,SYSTEM_GIB=4;
// llama.cpp leaves 1 GiB of a graphics card free by default.
export const MARGIN_GIB=1;
const bytesPerValue={16:2,8:34/32};
const round=n=>Math.round(n*100)/100;

export function contextBytes(model,tokens,kvBits=16){
 const size=bytesPerValue[kvBits];
 if(!size)throw Error('KV cache bits must be 16 or 8 for a listed model');
 const [cells,values]=model.kv.window||[0,0];
 return (model.kv.full*tokens+values*Math.min(cells,tokens))*size+(model.kv.state||0);
}
// Working buffers: a line just above the highest value measured (662 MiB at 8K tokens, 758 MiB at 40K).
export const bufferBytes=tokens=>640*MiB+tokens/1024*3*MiB;
export const neededGiB=(model,file,tokens,kvBits)=>(file[1]+contextBytes(model,tokens,kvBits)+bufferBytes(tokens))/GiB;

// fast: memory the model should stay within. spare: ordinary memory that can take the rest, slowly.
export function capacity(computer,ramGiB=0){
 if(computer.kind==='mac')return {fast:computer.memoryGiB*macShare(computer.memoryGiB),spare:0};
 if(computer.kind==='cpu')return {fast:Math.max(0,computer.memoryGiB-SYSTEM_GIB),spare:0};
 return {fast:computer.memoryGiB,spare:Math.max(0,ramGiB-SYSTEM_GIB)};
}
function verdict(need,{fast,spare}){
 return need+MARGIN_GIB<=fast?'fits':need<=fast?'tight':need<=fast+spare?'split':'no';
}
// For a context that fits, how far it can grow with the same result; margin is 0 when it already fits only tightly.
function longestContext(model,file,fast,kvBits,margin){
 const step=256;let low=0,high=Math.floor(model.maxContext/step);
 while(low<high){const middle=Math.ceil((low+high)/2);if(neededGiB(model,file,middle*step,kvBits)+margin<=fast)low=middle;else high=middle-1}
 return low*step;
}
export const quantBits=name=>Number(name.match(/\d/)[0]);

export function fitModel(model,room,tokens,kvBits=16){
 const context=Math.min(tokens,model.maxContext);
 const files=model.files.map(file=>{
  const need=neededGiB(model,file,context,kvBits),result=verdict(need,room),alone=result==='fits'||result==='tight';
  return {file:file[0],downloadGB:round((file[1]+(file[2]||0))/1e9),neededGiB:round(need),verdict:result,longestContext:alone?Math.max(context,longestContext(model,file,room.fast,kvBits,result==='fits'?MARGIN_GIB:0)):null};
 });
 const having=v=>files.filter(f=>f.verdict===v),split=having('split'),fits=having('fits').at(-1),upToFour=list=>list.filter(f=>quantBits(f.file)<=4).at(-1);
 // The best quality with room to spare. If that is under four bits, a larger file up to four bits may still fit tightly.
 // Else the smallest that fits, else four bits shared with ordinary memory.
 const best=(fits&&quantBits(fits.file)>=4&&fits)||upToFour(files.filter(f=>f.longestContext))||having('tight')[0]||split.filter(f=>quantBits(f.file)<=4).at(-1)||split[0]||null;
 return {context,best,files};
}

export function modelReport(v){
 const model=models.find(m=>m.id===v.model);
 if(!model)throw Error('Unknown model. Known: '+models.map(m=>m.id).join(', '));
 const number=(name,value,min,max)=>{if(typeof value==='boolean'||value===''||value==null||!Number.isFinite(Number(value))||Number(value)<min||Number(value)>max)throw Error(name+': expected a number between '+min+' and '+max);return Number(value)};
 const tokens=number('context',v.context,1,1e7);
 if(!Number.isInteger(tokens))throw Error('context: expected a whole number');
 const available=number('available',v.available,0,1e6),reserve=number('reserveGiB',v.reserveGiB??0,0,1e6),kvBits=number('kvBits',v.kvBits??16,1,32);
 if(v.batch!==undefined&&Number(v.batch)!==1)throw Error('batch: a listed model is sized for one conversation at a time');
 const {context,best,files}=fitModel(model,{fast:Math.max(0,available-reserve),spare:0},tokens,kvBits);
 const table=model.files[0][2]?['The download includes a lookup table that llama.cpp reads from the disk as needed; it is not counted as memory. This model is sized from the source of llama.cpp, not from a run.']:[];
 return {model:model.name,contextTokens:context,bestFile:best?.file??null,fitsEstimate:Boolean(best),verdict:best?.verdict??'no',neededGiB:best?.neededGiB??null,longestContextTokens:best?.longestContext??null,
  warnings:[...(tokens>model.maxContext?['The model supports at most '+model.maxContext+' tokens; that is used here.']:[]),...(best?.verdict==='tight'?['Tight: less than 1 GiB stays free.']:[]),...(best&&quantBits(best.file)<4?['The best file that fits has only '+quantBits(best.file)+' bits per weight; expect worse answers than from a 4-bit file.']:[]),...table],
  files,source:'https://huggingface.co/'+model.repo+'/tree/'+model.revision,readOn:modelsReadOn,
  assumptions:'File sizes as published; context memory as llama.cpp allocates it for one conversation; working buffers estimated; 1 GiB kept free for "fits". Image input and draft models are not counted. Not a speed estimate.'};
}
export {models,computers,modelsReadOn};
