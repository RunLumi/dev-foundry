import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {parse} from 'yaml';
import {checkYaml,directions} from '../src/yaml-check.mjs';
import {read11} from '../src/yaml-11.mjs';
import {yamlExample} from '../src/yaml-example.mjs';
import {yamlVerdict} from '../src/yaml-view.mjs';
import {messages,surprises} from '../scripts/yaml-guide.mjs';
import {catalog,runTool} from '../src/registry.mjs';
import {definitions} from '../src/mcp-protocol.mjs';
import {rankTools} from '../src/palette-policy.mjs';
import {broken,good,words} from './fixtures/yaml-cases.mjs';
const recorded=async name=>JSON.parse(await readFile(new URL('fixtures/'+name,import.meta.url),'utf8'));
const python=await recorded('yaml-pyyaml.json'),ruby=await recorded('yaml-psych.json');
const check=(input,direction)=>checkYaml({input,direction}),json=(input,direction)=>{const r=check(input,direction);assert.equal(r.valid,true,JSON.stringify(r.findings));return JSON.parse(r.json)};
const first=r=>r.findings.find(f=>f.severity==='error');

for(const [name,text] of Object.entries(broken))test('refused like PyYAML: '+name,()=>{
 assert.equal(python.answers[name].ok,false);const r=check(text);
 assert.equal(r.valid,false);assert.equal(r.json,undefined);const f=first(r);
 assert.ok(f.line>=1&&f.line<=text.split('\n').length&&f.column>=1);assert.ok(f.problem&&f.fix);
});
for(const [name,text] of Object.entries(good))test('same data as PyYAML and Ruby: '+name,()=>{
 const data=json(text,'yaml-to-json');
 assert.deepEqual(data,JSON.parse(python.answers[name].json));assert.deepEqual(data,JSON.parse(ruby.answers[name].json));
 const tidy=check(text,'tidy-yaml');assert.deepEqual(json(tidy.yaml,'yaml-to-json'),data);
});
test('old programs read unquoted words as recorded from PyYAML',()=>{
 assert.deepEqual(Object.keys(python.words).sort(),[...words].sort());
 for(const [word,[type,value]] of Object.entries(python.words)){
  const mine=read11(word);assert.equal(mine.type,type,word);
  if(['int','bool'].includes(type))assert.equal(mine.value,value,word);
  if(type==='float')assert.equal(String(Number(mine.value)),String(Number(value)),word);
 }
});
test('each mistake is named in plain words, at its line',()=>{
 const expected={secondColon:[1,/second ": "/],entryBelowValue:[1,/line 2 does not fit/],tab:[2,/tab/],missingSpace:[2,/no space after the colon/],openQuote:[1,/quote is opened/],openBracket:[2,/not closed/],apostrophe:[1,/after the closing quote/],star:[1,/not defined above/],at:[1,/start with @/],percent:[1,/start with %/],windowsPath:[1,/backslash/],listUnderKeys:[2,/list item/],shallowKey:[3,/indentation/],dashIndent:[3,/list item/],template:[1,/template/],missingComma:[1,/comma is missing/]};
 assert.deepEqual(Object.keys(expected).sort(),Object.keys(broken).sort());
 for(const [name,[line,words]] of Object.entries(expected)){const f=first(check(broken[name]));assert.equal(f.line,line,name);assert.match(f.problem,words,name)}
});
test('a repeated key is an error that names both lines',()=>{
 const f=first(check('a: 1\nb: 2\na: 3\n'));assert.equal(f.line,3);assert.match(f.problem,/"a" is already used on line 1/);
 assert.match(first(check('{"a":1,\n"a":2}')).problem,/line 1 in the same object/);
 assert.equal(check('x: {a: 1}\ny: {a: 1}\n').valid,true);
});
const kinds=[
 ['a: no\n',/PyYAML and Ruby, read false/],['NO: Norway\n',/"NO" is text/],['a: 12:30\n',/number 750/],['a: 1.10\n',/becomes 1\.1/],['a: 0755\n',/reads 755, YAML 1\.1 reads 493/],
 ['a: 1234e5\n',/number 123400000/],['a: 1e999\n',/becomes null/],['a: .nan\n',/becomes null/],['a: 0o17\n',/number 15/],['a: 1_000\n',/number in YAML 1\.1/],['a: 12345678901234567890\n',/more digits/],
 ['a: #fff\n',/read as a comment/],['a: “x”\n',/curly quote/],['a:\n\u00a0\u00a0b: 1\n',/invisible character/],['1: a\n"1": b\n',/both become "1"/],['a:1\nb:2\n',/one piece of text/],['- !Ref x\n',/!Ref is a tag/],['[a, b]: 1\n',/used as a key/],['# only\n',/no data/]
];
test('valid values that surprise are warnings, never errors',()=>{for(const [text,words] of kinds){const r=check(text);assert.equal(r.valid,true,text);assert.equal(r.warnings,1,text+JSON.stringify(r.findings));assert.match(r.findings[0].problem,words)}});
test('ordinary files give no warning',()=>{
 for(const text of ['a: 1\n','a: "no"\nb: \'12:30\'\n','v: 1.5\nn: 10\nt: 08:15\n','on: push\njobs: {}\n','url: http://x.y:80\nd: 2026-01-02\n','ports:\n  - "8080:80"\n','a:\nb:  # note\nc: 1\n','a: x#y\n','- a\n- b: |\n    no: {{ x }}\n','{"a": "no", "b": 1.10}\n','%YAML 1.1\n---\na: no\nb: 0755\n'])assert.deepEqual(check(text).findings,[],text);
});
test('the same warning is listed once, with the other lines',()=>{
 const r=check('- no\n- x\n- yes\n- [on, off]\n');assert.equal(r.warnings,1);assert.deepEqual([r.findings[0].line,r.findings[0].alsoLines],[1,[3,4]]);
 const many=check('- no\n'.repeat(60)).findings[0];assert.equal(many.alsoLines.length,20);assert.equal(many.moreLines,39);
});
test('a warning inside an anchor is not repeated by its aliases',()=>{const r=check('a: &x {b: no}\nc: *x\nd:\n  <<: *x\n');assert.equal(r.findings[0].alsoLines,undefined);assert.deepEqual(JSON.parse(r.json).d,{b:'no'})});
test('digits, key order and special names survive',()=>{
 assert.equal(check('id: 12345678901234567890\npi: 3.14159265358979323846\n').json,'{\n  "id": 12345678901234567890,\n  "pi": 3.14159265358979323846\n}');
 assert.equal(check('b: 1\n"10": 2\n"9": 3\n__proto__: 4\nconstructor: 5\n').json.replace(/\s/g,''),'{"b":1,"10":2,"9":3,"__proto__":4,"constructor":5}');
 assert.equal(check('{"b":12345678901234567890,"10":1,"9":1.50}').yaml,'b: 12345678901234567890\n"10": 1\n"9": 1.50\n');
});
test('several documents become one list; empty ones are left out',()=>{const r=check('a: 1\n---\nb: 2\n---\n');assert.equal(r.documents,2);assert.deepEqual(JSON.parse(r.json),[{a:1},{b:2}]);assert.equal(check('a: [\n---\nb: 1\nb: 2\n').errors,2)});
test('JSON to YAML quotes what old or new programs would misread',()=>{
 const values=['no','1.10','12:30','~','null','','0755','1e3','2026-01-02','<<','=','- a','a: b','a #b','#x','*a','&a','!t','|','%','@','`','{a}','[1]','"q"',"it's",' lead','trail ','tab\tx','y','l1\nl2','l1\nl2\n','l1\n\nl2\n','\n','x \ny','\u00a0','\u2028','\ufeff','😀','a\\b','---','k: v\n- x\n'];
 const source=JSON.stringify({list:values,map:Object.fromEntries(values.map((v,i)=>[v||'e',i])),deep:[[[]],{},[{a:[1,{b:null}]}]],n:[1e21,1e-7,-0.5,1.5e10]});
 const yaml=check(source).yaml;
 for(const version of ['1.1','1.2'])assert.deepEqual(parse(yaml,{version,merge:false}),JSON.parse(source),version);
 for(const word of ['no','1.10','12:30','0755','y'])assert.ok(yaml.includes(`- "${word}"`),word);
 assert.ok(yaml.includes('1.0e+21')&&yaml.includes('1.0e-7'));assert.match(check('{"a":"one\\ntwo\\n"}').yaml,/^a: \|\n {2}one\n {2}two\n$/);
});
test('JSON mistakes are explained',()=>{
 for(const [text,line,words] of [['{"a":1,}',1,/comma after the last entry/],['["a",\n"b",]',2,/comma after the last item/],['{"a": 1\n "b": 2}',2,/comma is missing/],['{\n"a": 1 // x\n}',2,/no comments/],['{"a": True}',1,/does not know True/],['{"a": 01}',1,/not a JSON number/],['{"a": "x\ny"}',1,/end of the line/],['{"a": "\\x"}',1,/backslash/],['{"a": [1, 2',1,/never closed/],['{"a":1}\n{"b":2}',2,/after the end/],['{"a" 1}',1,/no colon/],['{"a": }',1,/value is missing/],['{"a":"\t"}',1,/control character/]]){
  const r=check(text);assert.equal(r.valid,false,text);assert.equal(r.format,'JSON');assert.equal(r.errors,1);assert.throws(()=>JSON.parse(text));assert.equal(r.findings[0].line,line,text);assert.match(r.findings[0].problem,words,text);
 }
 const flow=check("{'a': 1, b: [x, y]}");assert.equal(flow.format,'YAML');assert.match(flow.findings[0].problem,/YAML but not JSON/);assert.deepEqual(JSON.parse(flow.json),{a:1,b:['x','y']});
});
test('tidy YAML keeps comments, quotes and the spelling of numbers',()=>{
 assert.equal(check('# top\na:   0755   # mode\nb: {x: 1.10}\nc:\n- \'no\'\n-   1e3\npi: 3.14159265358979323846\n','tidy-yaml').yaml,"# top\na: 0755 # mode\nb: { x: 1.10 }\nc:\n  - 'no'\n  - 1e3\npi: 3.14159265358979323846\n");
 assert.equal(check('a: 1\n---\nb: 2\n','tidy-yaml').yaml,'a: 1\n---\nb: 2\n');
});
test('hostile input is refused quickly',()=>{
 const start=performance.now();
 const laugh='a: &a [x,x,x,x,x,x,x,x,x,x]\n'+[...'bcdefgh'].map((c,i)=>`${c}: &${c} [${Array(10).fill('*'+'abcdefg'[i]).join(',')}]`).join('\n');
 assert.throws(()=>check(laugh),/more than 300,000 values/);assert.throws(()=>check('- '.repeat(5000)+'a'),/nested/);
 assert.throws(()=>check('a: &s "'+'x'.repeat(9000)+'"\nb: ['+Array(900).fill('*s').join(',')+']'),/4 million/);
 assert.match(first(check('['.repeat(50000))).problem,/200 levels/);assert.match(first(check('a: &a\n  b: *a\n')).problem,/contains itself/);assert.match(first(check('a: &a\n  <<: *a\n')).problem,/merged into itself/);
 assert.throws(()=>check('x'.repeat(1_000_001)),/1 million/);assert.throws(()=>check('  \n'),/Paste/);assert.throws(()=>check('a: 1','sideways'),/Unknown direction/);
 assert.ok(performance.now()-start<8000);
});
test('points of the review on 2027-01-02',()=>{
 const one=(text,words)=>{const r=check(text);assert.equal(r.valid,true,text);assert.equal(r.warnings,1,text+JSON.stringify(r.findings));assert.match(r.findings[0].problem,words);return r.json&&JSON.parse(r.json)};
 one('a: &a {x: 1}\nb: &b {x: 2}\nc:\n  <<: *a\n  <<: *b\n',/used twice/);
 assert.equal(check('- +12345678901234567.5\n- .12345678901234567\n- 12345678901234567.\n- 12345678901234567.25e3\n').json.replace(/\s/g,''),'[12345678901234567.5,0.12345678901234567,12345678901234567,12345678901234567.25e3]');
 const tags=check('a: !!float 1\nb: !!bool no\nc: !!int 0x10\nd: !!str 1\n');assert.deepEqual(tags.findings,[]);assert.deepEqual(JSON.parse(tags.json),{a:1,b:false,c:16,d:'1'});assert.match(first(check('a: !!int x\n')).problem,/does not fit/);
 for(const [text,line] of [['server:\n  host:localhost\n  port: 80\n',2],['key:value\nother: 1\n',1],['a: 1\nb:2\nc: 3\n',2],['- name:foo\n  x: 1\n',1]]){const f=first(check(text));assert.match(f.problem,/no space after the colon/,text);assert.equal(f.line,line,text)}
 assert.equal(check('{"a":1} # ok\n').format,'YAML');assert.equal(check('{"a":1} # ok\n').valid,true);
 one('b: 1e-3\n',/text in YAML 1\.1/);one('c: 1.5e3\n',/text in YAML 1\.1/);one('d: 09\n',/reads text/);assert.deepEqual(check('a: 2026-01-02\n').findings,[]);
 one('list:\n  -item\n  -other\n',/not as a list/);assert.deepEqual(check('args:\n  - -v\nx: -abc\n').findings,[]);
 assert.deepEqual(json('a: 1\rb: 2\r\nc: 3'),{a:1,b:2,c:3});
 assert.match(first(check('---\ntitle: Hello\n---\n\n# Heading\n\nSome text: here.\n- item\n')).fix,/front matter/);
 one('a:\tb\n',/tab before/);
});
test('the messages of the guide are what the programs printed',()=>{for(const [py,lib,,,name] of messages){assert.equal(python.answers[name].message,py);assert.equal(ruby.answers[name].message,lib)}for(const [word] of surprises)assert.ok(python.words[word],word)});
test('the example is valid, shows its traps and has no stray problem',()=>{const r=check(yamlExample);assert.equal(r.valid,true);assert.equal(r.warnings,5);assert.equal(yamlVerdict(r),'Valid YAML. 5 things to look at.')});
test('tool, agents and search know the validator',async()=>{
 const tool=catalog.find(t=>t.id==='json-yaml-converter');assert.ok((tool.title+' — Lumi Dev').length<=60);assert.ok(tool.description.length<=160);
 const definition=definitions(catalog).find(t=>t.name===tool.id);assert.deepEqual(definition.inputSchema.required,['input']);assert.deepEqual(definition.inputSchema.properties.direction.enum,directions);
 // Callers of the earlier converter keep their two arguments and result fields.
 assert.equal((await runTool(tool.id,{direction:'yaml-to-json',input:'a: 1'})).json,'{\n  "a": 1\n}');assert.equal((await runTool(tool.id,{direction:'json-to-yaml',input:'{"a":1}'})).yaml,'a: 1\n');
 for(const q of ['yaml validator','json to yaml','yaml formatter'])assert.equal(rankTools(catalog,q)[0].id,tool.id,q);
 assert.ok(rankTools(catalog,'yaml lint',2).some(t=>t.id===tool.id));
});
test('CLI exits 2 for an invalid file',()=>{
 const run=input=>spawnSync(process.execPath,['src/cli.mjs','run','json-yaml-converter','-'],{input:JSON.stringify({input}),encoding:'utf8',cwd:new URL('..',import.meta.url)});
 const bad=run('a: 1\na: 2');assert.equal(bad.status,2);assert.equal(JSON.parse(bad.stdout).valid,false);assert.equal(run('a: 1').status,0);
});
