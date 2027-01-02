function own(o,k){return o!==null&&typeof o==='object'&&Object.hasOwn(o,k)}

function record(o){return o!==null&&typeof o==='object'&&!Array.isArray(o)}

function esc(s){return String(s).replaceAll('~','~0').replaceAll('/','~1')}

function tokens(path){if(typeof path!=='string'||path.length>10000||path!==''&&!path.startsWith('/'))throw Error('Expected JSON Pointer (empty string denotes root)');if(path==='')return [];const a=path.slice(1).split('/');if(a.length>60||a.some(x=>/~(?![01])/.test(x)))throw Error('Invalid or excessively deep JSON Pointer');return a.map(x=>x.replaceAll('~1','/').replaceAll('~0','~'))}

const maxJsonBytes=1_000_000;
const utf8=new TextEncoder();
function checkSize(text){
  // Each UTF-16 code unit needs at most three UTF-8 bytes. Skip encoding small inputs.
  if(text.length>maxJsonBytes ||
     (text.length*3>maxJsonBytes && utf8.encode(text).byteLength>maxJsonBytes))
    throw Error('JSON exceeds 1 MB');
}

function inspect(value){let count=0;function walk(x,d){if(++count>50000||d>60)throw Error('JSON exceeds complexity limit');if(x===null||typeof x==='string'||typeof x==='boolean')return;if(typeof x==='number'){if(!Number.isFinite(x)||Number.isInteger(x)&&!Number.isSafeInteger(x))throw Error('Non-finite or unsafe integer; use strings for large exact numbers');return}if(!x||typeof x!=='object')throw Error('Not a JSON value');if(Array.isArray(x)){for(const v of x)walk(v,d+1)}else for(const k of Object.keys(x))walk(x[k],d+1)}walk(value,0);checkSize(JSON.stringify(value));return value}

function parse(value){if(typeof value==='string'){checkSize(value);value=JSON.parse(value)}return inspect(value)}

function clone(x){return JSON.parse(JSON.stringify(x))}

function equal(a,b){if(a===b)return true;if(a===null||b===null||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;const ka=Object.keys(a),kb=Object.keys(b);return ka.length===kb.length&&ka.every(k=>own(b,k)&&equal(a[k],b[k]))}

function index(t,n,add=false){if(add&&t==='-')return n;if(!/^(0|[1-9]\d*)$/.test(t))throw Error('Invalid array index');const i=Number(t);if(!Number.isSafeInteger(i)||i>n||!add&&i===n)throw Error('Array index out of bounds');return i}

function locate(doc,path){let x=doc;for(const t of path){if(Array.isArray(x))x=x[index(t,x.length)];else if(record(x)&&own(x,t))x=x[t];else throw Error('Pointer target does not exist')}return x}

function put(doc,path,value,replace=false){if(!path.length)return value;const p=locate(doc,path.slice(0,-1)),k=path.at(-1);if(Array.isArray(p)){const i=index(k,p.length,!replace);if(replace)p[i]=value;else p.splice(i,0,value)}else if(record(p)){if(replace&&!own(p,k))throw Error('Replace target does not exist');Object.defineProperty(p,k,{value,enumerable:true,writable:true,configurable:true})}else throw Error('Parent is not an array or object');return doc}

function remove(doc,path){if(!path.length)throw Error('Removing the root is unsupported: a JSON document must remain');const p=locate(doc,path.slice(0,-1)),k=path.at(-1);if(Array.isArray(p))p.splice(index(k,p.length),1);else if(record(p)&&own(p,k))delete p[k];else throw Error('Remove target does not exist');return doc}

function applyPatch(document,operations){let doc=clone(inspect(document));inspect(operations);if(!Array.isArray(operations)||operations.length>2000)throw Error('Expected at most 2,000 patch operations');const journal=[];for(let i=0;i<operations.length;i++){const o=operations[i];try{if(!record(o)||!own(o,'op')||!own(o,'path'))throw Error('Operation requires op and path');const p=tokens(o.path);if(['add','replace','test'].includes(o.op)&&!own(o,'value'))throw Error('Operation requires value');switch(o.op){case 'add':doc=put(doc,p,clone(o.value));break;case 'replace':doc=put(doc,p,clone(o.value),true);break;case 'remove':doc=remove(doc,p);break;case 'test':if(!equal(locate(doc,p),o.value))throw Error('Test failed');break;case 'copy':case 'move':{if(!own(o,'from'))throw Error('Operation requires from');const f=tokens(o.from),v=locate(doc,f);if(o.op==='move'){if(f.length===p.length&&f.every((t,j)=>t===p[j]))break;if(f.length<p.length&&f.every((t,j)=>t===p[j]))throw Error('Cannot move a value into its descendant');if(!f.length)throw Error('Moving the root is unsupported');doc=remove(doc,f)}doc=put(doc,p,clone(v));break}default:throw Error('Unsupported operation')}inspect(doc);journal.push({index:i,op:o.op,path:o.path,status:'applied'})}catch(e){throw Error('Operation '+(i+1)+': '+e.message)}}return {document:doc,applied:journal.length,journal}}

function buildPatch(before,after){inspect(before);inspect(after);const patch=[],changes=[];function emit(op,path,oldValue,newValue){if(patch.length>=2000)throw Error('Diff exceeds 2,000 operations');const item={op,path};if(op!=='remove')item.value=clone(newValue);patch.push(item);changes.push({path,change:op==='remove'?'removed':op==='add'?'added':'changed',...(op==='add'?{}:{before:oldValue}),...(op==='remove'?{}:{after:newValue})})}function walk(a,b,path){if(equal(a,b))return;if(Array.isArray(a)&&Array.isArray(b)){const common=Math.min(a.length,b.length);for(let i=0;i<common;i++)walk(a[i],b[i],path+'/'+i);for(let i=a.length-1;i>=b.length;i--)emit('remove',path+'/'+i,a[i]);for(let i=common;i<b.length;i++)emit('add',path+'/'+i,undefined,b[i]);return}if(record(a)&&record(b)){for(const k of Object.keys(a).sort())if(!own(b,k))emit('remove',path+'/'+esc(k),a[k]);for(const k of Object.keys(b).sort())if(!own(a,k))emit('add',path+'/'+esc(k),undefined,b[k]);else walk(a[k],b[k],path+'/'+esc(k));return}emit('replace',path,a,b)}walk(before,after,'');const replay=applyPatch(before,patch);if(!equal(replay.document,after))throw Error('Internal patch verification failed');const reverse=makeReverse(after,before);return {equal:patch.length===0,operations:patch.length,verified:true,patch,reversePatch:reverse,changes,document:replay.document}}

function makeReverse(a,b){const reverse=[];function add(op,path,value){if(reverse.length>=2000)throw Error('Reverse patch exceeds limit');reverse.push({op,path,...(op==='remove'?{}:{value:clone(value)})})}function walk(x,y,p){if(equal(x,y))return;if(Array.isArray(x)&&Array.isArray(y)){const common=Math.min(x.length,y.length);for(let i=0;i<common;i++)walk(x[i],y[i],p+'/'+i);for(let i=x.length-1;i>=y.length;i--)add('remove',p+'/'+i);for(let i=common;i<y.length;i++)add('add',p+'/'+i,y[i]);return}if(record(x)&&record(y)){for(const k of Object.keys(x).sort())if(!own(y,k))add('remove',p+'/'+esc(k));for(const k of Object.keys(y).sort())if(!own(x,k))add('add',p+'/'+esc(k),y[k]);else walk(x[k],y[k],p+'/'+esc(k));return}add('replace',p,y)}walk(a,b,'');if(!equal(applyPatch(a,reverse).document,b))throw Error('Reverse verification failed');return reverse}

function diffTool(v){return buildPatch(parse(v.before),parse(v.after))}

function patchTool(v){return applyPatch(parse(v.document),parse(v.patch))}

function pointerTool(v){const d=parse(v.document),p=tokens(v.pointer);return {pointer:v.pointer,value:locate(d,p),segments:p}}

export {applyPatch,buildPatch,locate,tokens,equal,diffTool,patchTool,pointerTool};
export const dataCatalog=[
  {
    "id": "json-patch",
    "title": "JSON Patch Builder & Validator",
    "category": "Verify",
    "description": "Apply and verify JSON Patch operations locally, including add, remove, replace, move, copy and test.",
    "fields": [
      {
        "key": "document",
        "label": "Original JSON document",
        "kind": "json",
        "value": "{\n  \"user\": {\n    \"name\": \"Ada\",\n    \"roles\": [\n      \"reader\"\n    ]\n  }\n}"
      },
      {
        "key": "patch",
        "label": "JSON Patch operations (RFC 6902)",
        "kind": "json",
        "value": "[\n  {\n    \"op\": \"test\",\n    \"path\": \"/user/name\",\n    \"value\": \"Ada\"\n  },\n  {\n    \"op\": \"add\",\n    \"path\": \"/user/roles/-\",\n    \"value\": \"editor\"\n  }\n]"
      }
    ],
    "notes": "Operations apply sequentially to an isolated copy. Errors stop execution without modifying the input. Root removal and moves from root are unsupported. JavaScript numeric precision applies; unsafe integers are rejected. Duplicate JSON keys use JSON.parse semantics; use unique keys.",
    "status": "working-mvp"
  },
  {
    "id": "json-pointer",
    "title": "JSON Pointer Explorer",
    "category": "Inspect",
    "description": "Resolve RFC 6901 JSON Pointer paths to exact JSON values, including escaped property names and array indices.",
    "fields": [
      {
        "key": "document",
        "label": "JSON document",
        "kind": "json",
        "value": "{\n  \"a/b\": {\n    \"~name\": [\n      \"first\",\n      \"second\"\n    ]\n  }\n}"
      },
      {
        "key": "pointer",
        "label": "JSON Pointer (empty means root)",
        "kind": "text",
        "value": "/a~1b/~0name/1"
      }
    ],
    "notes": "JSON Pointer string syntax, not URI-fragment form. Array indices must be canonical nonnegative integers; the dash append token is not a readable value.",
    "status": "working-mvp"
  }
];
