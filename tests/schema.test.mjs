import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {checkSchema} from '../src/schema-check.mjs';
import {checkCompose} from '../src/compose.mjs';
import {draftChoices} from '../src/schema-drafts.mjs';
import {exampleSchema,exampleData} from '../src/schema-example.mjs';
import {schemaVerdict,draftNote} from '../src/schema-view.mjs';
import {messages} from '../scripts/schema-guide.mjs';
import {catalog,runTool} from '../src/registry.mjs';
import {definitions} from '../src/mcp-protocol.mjs';
import {rankTools} from '../src/palette-policy.mjs';
import {broken,verdicts} from './fixtures/schema-cases.mjs';
const recorded=async name=>JSON.parse(await readFile(new URL('fixtures/'+name,import.meta.url),'utf8'));
const python=await recorded('schema-python.json'),ajv=await recorded('schema-ajv.json');
const text=v=>typeof v==='string'?v:JSON.stringify(v),check=(schema,data,draft)=>checkSchema({schema,data:text(data),draft});
const errors=r=>r.findings.filter(f=>f.severity==='error'),warnings=r=>r.findings.filter(f=>f.severity==='warning');
const d7='http://json-schema.org/draft-07/schema#';

for(const [name,[schema,data]] of Object.entries(broken))test('refused like Ajv and Python: '+name,()=>{
 assert.ok(ajv.messages[name].length);if(name!=='format')assert.ok(python.messages[name].length);
 const r=check(schema,data);assert.equal(r.valid,false);assert.equal(r.schemaValid,true);assert.equal(r.errors,1,JSON.stringify(r.findings));
 const [f]=r.findings;assert.ok(f.problem&&f.fix&&f.line===1&&f.schemaLine>1);assert.doesNotMatch(f.problem+f.fix,/undefined|NaN|\[object/);
});
test('same verdict as Ajv and Python, with one known exception',()=>{
 for(const [i,[schema,data,fits]] of verdicts.entries()){
  const label=JSON.stringify(schema);assert.equal(check(schema,JSON.stringify(data)).valid,fits,label);assert.equal(python.verdicts[i],fits,label);
  // Ajv 8 applies keywords next to $ref in draft-07, which the standard ignores. The page says so.
  assert.equal(ajv.verdicts[i],schema.$ref&&schema.minLength?false:fits,label);
 }
});
test('the messages in the guide are what the programs print',()=>{
 for(const [py,js,why,fix,name] of messages){assert.ok(python.messages[name].includes(py),py);assert.ok(ajv.messages[name].includes(js),js);assert.ok(why&&fix)}
});
test('the example shows six errors, each at its line and with its rule',()=>{
 const r=check(exampleSchema,exampleData);
 assert.deepEqual(errors(r).map(f=>[f.line,f.schemaLine,f.path]),[[2,6,'id'],[3,9,'customer'],[4,14,'ordered'],[5,15,'status'],[8,24,'items[1].quantity'],[8,26,'items[1].gift']]);
 assert.match(r.findings[1].fix,/There is "mail"\. Rename it to "email"/);assert.match(r.findings[2].fix,/time zone is missing/);assert.match(r.findings[3].fix,/Write "paid"/);
 assert.match(schemaVerdict(r),/6 errors/);assert.match(draftNote(r),/2020-12/);
});
test('YAML works on both sides, and every document is checked',()=>{
 const schema='type: object\nrequired: [name]\nproperties:\n  name: {type: string}\n  port: {type: integer}\n  tls: {type: boolean}\n',r=check(schema,'name: a\nport: 80\n---\nname: 12\nport: "80"\ntls: yes\n---\nport:\n');
 assert.equal(r.documents,3);assert.deepEqual(errors(r).map(f=>[f.line,f.document,f.path,f.schemaLine]),[[4,2,'name',4],[5,2,'port',5],[6,2,'tls',6],[8,3,'',2],[8,3,'port',5]]);
 assert.match(r.findings[1].fix,/Remove the quotes: 80/);assert.match(r.findings[2].fix,/Write true.*YAML 1\.2/);assert.match(r.findings[4].fix,/without a value is null/);
 const shared=check({items:{properties:{n:{type:'integer'}}}},'- &a {n: x}\n- *a\n- {<<: *a}\n');assert.equal(shared.errors,3);assert.deepEqual([shared.findings[0].line,...shared.findings[0].also.map(a=>a.line)],[1,1,1]);
});
test('a text that cannot be read names its side and line',()=>{
 const a=check('{"type": "object",}','{}');assert.deepEqual([a.valid,a.schemaValid,a.findings[0].side,a.errors],[false,false,'schema',1]);assert.match(schemaVerdict(a),/schema has an error/);
 const b=check('{"type": "object"}','{"a": 1,\n "a": 2}');assert.deepEqual([b.valid,b.schemaValid,b.findings[0].side,b.findings[0].line],[false,true,'data',2]);assert.match(schemaVerdict(b),/cannot be read/);
});
const wrong=[
 [{type:'int'},/"int" is not a type/,/"integer"/],[{type:'date'},/not a type/,/"string" with "format": "date"/],[{type:['string','string']},/twice/,/Remove/],[{properties:{a:{required:true}}},/list of names/,/in the object around/],
 [{minimum:1,exclusiveMinimum:true,$schema:d7},/Since draft-06/,/remove "minimum"/],[{items:[{}],$schema:'https://json-schema.org/draft/2020-12/schema'},/prefixItems/,/Rename/],[{pattern:'(?i)a'},/not a valid regular/,/do not exist/],
 [{properties:{a:'string'}},/must be a schema/,/"type": "string"/],[{not:[{}]},/must be a schema/,/Correct/],[{anyOf:{}},/list of schemas/,/in a list/],[{maxLength:'5'},/whole number/,/Remove the quotes/],
 [{$ref:'#/definitions/a',$defs:{a:{}}},/points to nothing/,/#\/\$defs\/a/],[{$ref:'#/$defs/adress',$defs:{address:{}}},/points to nothing/,/#\/\$defs\/address/],[[],/not a schema/,/./]
];
test('mistakes in the schema are errors with a fix, and the data waits',()=>{for(const [schema,problem,fix] of wrong){const r=check(JSON.stringify(schema),1);assert.equal(r.schemaValid,false,JSON.stringify(schema));assert.equal(r.valid,false);assert.match(errors(r)[0].problem,problem);assert.match(errors(r)[0].fix,fix)}});
const silent=[
 [{propertees:{}},/ignored/,/"properties"/],[{type:'string',minimum:3},/no effect/,/minLength/],[{type:'object',email:{type:'string'}},/not a keyword/,/inside "properties"/],[{type:'string',nullable:true},/OpenAPI/,/"null"/],
 [{properties:{email:{}},required:['emial']},/"properties" has "email"/,/same name/],[{properties:{},required:['a'],additionalProperties:false},/No data can fit/,/Add it/],[{minimum:5,maximum:1},/larger than/,/Swap/],
 [{$schema:d7,$defs:{}},/does not exist in draft-07/,/definitions/],[{$schema:d7,$ref:'#/definitions/a',type:'string',definitions:{a:{}}},/next to "\$ref" is ignored/,/allOf/],[{format:'phone'},/not checked/,/pattern/],[{then:{}},/without "if"/,/Add "if"/],[{$schema:'http://json-schema.org/draft-03/schema#'},/before draft-04/,/2020-12/]
];
test('what a validator silently ignores is a warning',()=>{for(const [schema,problem,fix] of silent){const r=check(JSON.stringify(schema),null);assert.equal(r.schemaValid,true,JSON.stringify(r.findings));assert.equal(r.warnings,1,JSON.stringify(r.findings));assert.match(warnings(r)[0].problem,problem);assert.match(warnings(r)[0].fix,fix)}});
test('ordinary schemas give no warning',()=>{for(const schema of [{type:['integer','null'],minimum:1},{$schema:d7,definitions:{a:{type:'string'}},properties:{b:{$ref:'#/definitions/a',description:'x'}}},{'x-note':1,examples:[1],title:'T',default:{}},{$ref:'#/components/schemas/A',components:{schemas:{A:{type:'object'},format:{}}}},{$id:'https://a.example/b',$defs:{c:{$anchor:'z'}},properties:{q:{$ref:'#z'},r:{$ref:'b#/$defs/c'}}}])assert.deepEqual(warnings(check(schema,'{}')),[],JSON.stringify(schema))});
test('the draft comes from the schema, a choice, or the way it is written',()=>{
 const draft=(schema,choice)=>{const r=check(schema,1,choice);return [r.draft,r.draftFrom]};
 assert.deepEqual(draft({}),['2020-12','default']);assert.deepEqual(draft({$schema:d7.replace('http:','https:').slice(0,-1)}),['draft-07','schema']);assert.deepEqual(draft({$schema:d7},'2019-09'),['2019-09','choice']);
 assert.deepEqual(draft({minimum:0,exclusiveMinimum:true}),['draft-04','guess']);assert.deepEqual(draft({definitions:{}}),['draft-07','guess']);
});
test('another file is never loaded, and the result says what was not checked',()=>{
 const r=check({properties:{a:{$ref:'https://example.com/a.json'},b:{type:'string'}}},{a:1,b:'x'});assert.deepEqual([r.valid,r.unchecked,r.warnings],[true,1,1]);assert.match(schemaVerdict(r),/could not be checked/);
});
test('alternatives: the form that was meant, not a list of everything',()=>{
 const pet={oneOf:[{$ref:'#/$defs/Cat'},{$ref:'#/$defs/Dog'}],$defs:{Cat:{type:'object',required:['kind','lives'],properties:{kind:{const:'cat'},lives:{type:'integer'}}},Dog:{type:'object',required:['kind'],properties:{kind:{const:'dog'},tail:{type:'boolean'}}}}};
 assert.match(errors(check(pet,{kind:'bird'}))[0].problem,/"kind" must be "cat" or "dog"/);
 const cat=errors(check(pet,{kind:'cat',lives:'9'}))[0];assert.equal(cat.closestForm,1);assert.match(cat.fix,/Form 1 \("Cat"\)/);assert.match(cat.inside[0].problem,/"lives" must be a whole number/);
 assert.match(errors(check({anyOf:[{type:'string'},{type:'null'}]},5))[0].problem,/must be text or null/);
 assert.equal(errors(check({anyOf:[{type:'object',required:['a']},{type:'null'}]},{}))[0].keyword,'required');
});
test('additionalProperties beside allOf is explained',()=>assert.match(errors(check({allOf:[{properties:{a:{}},additionalProperties:false},{properties:{b:{}}}]},{a:1,b:2}))[0].fix,/unevaluatedProperties/));
test('the same mistake in many entries is listed once, and all are counted',()=>{
 const r=check({items:{properties:{n:{type:'integer'}}}},'['+Array(50).fill('{"n":1.5}').join(',\n')+']');
 assert.equal(r.errors,50);assert.equal(r.findings.length,1);assert.equal(r.findings[0].also.length,20);assert.equal(r.findings[0].more,29);assert.equal(r.findings[0].also[0].line,2);
});
test('odd names and sizes do no harm',()=>{
 const odd=check('{"properties":{"__proto__":{"type":"string"},"constructor":{"type":"string"},"a/b~c %":{"type":"string"}}}','{"__proto__":1,"constructor":2,"a/b~c %":3}');
 assert.deepEqual(errors(odd).map(f=>f.path),['__proto__','constructor','["a/b~c %"]']);assert.equal({}.type,undefined);
 assert.throws(()=>check('','{}'),/Paste a schema first/);assert.throws(()=>check('{}',' '),/Paste the data first/);assert.throws(()=>check({},1,'draft-05'),/Unknown draft/);assert.throws(()=>check('{}','"'+'a'.repeat(1000001)+'"'),/1 million/);
 const start=performance.now(),many=check({items:{type:'object',required:['a','b'],additionalProperties:false,properties:{a:{type:'string'},b:{}}}},'['+Array(40000).fill('{"a":1,"c":2}').join(',')+']');
 assert.equal(many.valid,false);assert.ok(many.errors>=1);assert.ok(performance.now()-start<10000);
});
test('browser, CLI and MCP share one tool',async()=>{
 const tool=catalog.find(t=>t.id==='json-schema-validator');assert.deepEqual(tool.fields.map(f=>f.key),['schema','data','draft']);
 const mcp=definitions(catalog).find(t=>t.name==='json-schema-validator');assert.deepEqual(mcp.inputSchema.required,['schema','data']);assert.deepEqual(mcp.inputSchema.properties.draft.enum,draftChoices);
 assert.deepEqual(await runTool('json-schema-validator',{schema:exampleSchema,data:exampleData}),check(exampleSchema,exampleData));
 const cli=input=>spawnSync(process.execPath,['src/cli.mjs','run','json-schema-validator','-'],{input:JSON.stringify(input),encoding:'utf8'});
 assert.equal(cli({schema:'{}',data:'1'}).status,0);assert.equal(cli({schema:'{"type":"string"}',data:'1'}).status,2);assert.equal(cli({schema:'{"$ref":"a.json"}',data:'1'}).status,3);
 for(const q of ['json schema','yaml schema validator','validate json against schema'])assert.equal(rankTools(catalog,q)[0].id,'json-schema-validator',q);
});
test('a long chain of Compose services fits a small call stack',()=>{
 const yaml='services:\n'+Array.from({length:1999},(_,i)=>` s${i}:\n  image: x\n  depends_on: [s${i+1}]\n`).join('');
 // The file goes in on standard input: a command line holds only 32,767 characters on Windows.
 const run=spawnSync(process.execPath,['--stack-size=400','--input-type=module','-e',`import {checkCompose} from './src/compose.mjs';import {readFileSync} from 'node:fs';console.log(checkCompose(readFileSync(0,'utf8')).startOrder.length)`],{input:yaml.replace('depends_on: [s1999]','command: x'),encoding:'utf8'});
 assert.equal(run.stdout.trim(),'1999',run.stderr.slice(-300));
 const circle=checkCompose('services:\n a:\n  image: x\n  depends_on: [b]\n b:\n  image: x\n  depends_on: [c]\n c:\n  image: x\n  depends_on: [b]\n');assert.match(circle.findings[0].problem,/b → c → b/);
});
const outside={$ref:'https://other.example/y.json'};
test('the draft is not guessed from names of entries or from examples',()=>{
 for(const schema of [{properties:{definitions:{type:'object'},exclusiveMinimum:true}},{default:{items:[]},examples:[{items:[1]}]},{definitions:{},$defs:{}}])assert.equal(check(schema,{}).draft,'2020-12',JSON.stringify(schema));
 assert.equal(check({properties:{t:{items:[{}]}}},{}).draft,'draft-07');
});
test('an entry with a wrong value is not called forbidden as well',()=>{
 const problems=(schema,data)=>errors(check(schema,data)).map(f=>f.keyword);
 assert.deepEqual(problems({properties:{a:{type:'string'}},unevaluatedProperties:false},{a:1}),['type']);
 assert.deepEqual(problems({allOf:[{properties:{a:{},b:{}},required:['c']}],unevaluatedProperties:false},{a:1,b:1}),['required']);
 assert.deepEqual(problems({allOf:[{properties:{a:{type:'string'}}}],unevaluatedProperties:false},{a:1,z:1}),['type','unevaluatedProperties']);
 assert.deepEqual(problems({allOf:[{items:{type:'string'}}],unevaluatedItems:false},[1]),['type']);
 assert.match(errors(check({anyOf:[{required:['k'],properties:{a:{}}},{}],unevaluatedProperties:false},{a:1}))[0].fix,/only in a part that this data does not fit/);
});
test('no error is invented from a part that is not loaded',()=>{
 for(const [schema,data] of [[{allOf:[outside],unevaluatedProperties:false},{b:2}],[{oneOf:[outside,{type:'string'}]},'"s"'],[{not:outside},1],[{if:outside,then:{type:'string'}},1],[{contains:outside,maxContains:1},[1,2]],[{$ref:'#/$defs/q',unevaluatedProperties:false,$defs:{q:{allOf:[outside]}}},{b:1}]]){
  const r=check(schema,data);assert.deepEqual([r.errors,r.valid,r.unchecked],[0,true,2],JSON.stringify(schema));assert.match(schemaVerdict(r),/2 parts/);
 }
 assert.equal(check({allOf:[outside,{type:'string'}]},1).errors,1);
});
test('a form for another kind of data is not the closest one',()=>{
 const f=errors(check({oneOf:[{enum:['push','pull_request']},{type:'array',items:{enum:['push','pull_request']}},{type:'object'}]},['push','pul_request']))[0];assert.equal(f.path,'[1]');assert.match(f.fix,/Did you mean "pull_request"/);
});
test('endless references are a mistake in the schema, deep unions are not',()=>{
 for(const schema of [{$ref:'#'},{anyOf:[{$ref:'#/$defs/a'}],$defs:{a:{allOf:[{$ref:'#'}]}}}])assert.match(errors(check(schema,1))[0].problem,/without an end/);
 const form=c=>({type:'object',properties:{c:{$ref:'#/$defs/n'},t:{const:c}},required:['t']}),schema={$ref:'#/$defs/n',$defs:{n:{anyOf:[form('a'),form('b')]}}},nested=(n,last)=>{let d={t:last};while(n--)d={t:'a',c:d};return d};
 assert.equal(check(schema,nested(8,'b')).valid,true);assert.equal(check(schema,nested(8,'z')).valid,false);assert.throws(()=>check(schema,nested(14,'z')),/too large.*smaller part/);
});
test('errors are never lost behind warnings, and a partial list says so',()=>{
 const many=check({...Object.fromEntries(Array.from({length:210},(_,i)=>['zzz'+i+'qq',1])),required:['a']},{});assert.equal(many.findings[0].keyword,'required');assert.equal(many.warnings,210);assert.equal(many.findings.length,101);
 const part=check({allOf:[{properties:{a:{items:{type:'string'}},b:{type:'string'}}}]},{a:Array(150000).fill(1),b:2});assert.deepEqual([part.valid,part.complete],[false,false]);assert.match(schemaVerdict(part),/too many errors to list/);
});
test('patterns with needless backslashes work, with a warning',()=>{
 const r=check({patternProperties:{'^x\\_':{type:'string'}},propertyNames:{pattern:'^[\\w\\-\\:]+$'}},{x_:1});assert.deepEqual([r.errors,r.warnings,r.schemaValid],[1,2,true]);
});
test('numbers and names at the limits are not misread',()=>{
 assert.match(warnings(check({maximum:9007199254740992},'9007199254740993'))[0].problem,/rounded/);assert.deepEqual(warnings(check({type:'integer'},'9007199254740992')),[]);
 const r=check({properties:{x:{type:'number'}}},'x: .inf\n');assert.doesNotMatch(errors(r)[0].fix,/without a value/);assert.match(warnings(r)[0].problem,/becomes null/);
 assert.equal(check({additionalProperties:{type:'string'}},'{"\\ud800":1}').errors,1);
 assert.match(warnings(check({format:'int32'},1))[0].fix,/OpenAPI/);
});
test('false behind a reference refuses everything, with a reason',()=>{for(const schema of [false,{$ref:'#/$defs/n',$defs:{n:false}},{allOf:[false]}]){const r=check(JSON.stringify(schema),1);assert.equal(r.errors,1);assert.ok(r.findings[0].fix)}});
test('thousands of references and names are quick',()=>{
 const start=performance.now(),n=15000;
 assert.equal(check({properties:Object.fromEntries(Array.from({length:n},(_,i)=>['p'+i,{$ref:'#/$defs/a'}])),$defs:{a:{}}},{}).valid,true);
 assert.equal(check({required:Array.from({length:n},(_,i)=>'name'+i)},Object.fromEntries(Array.from({length:n},(_,i)=>['other'+i,1]))).errors,n);assert.ok(performance.now()-start<10000);
});
