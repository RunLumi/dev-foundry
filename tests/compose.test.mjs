import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {checkCompose} from '../src/compose.mjs';
import {substitute} from '../src/compose-read.mjs';
import {parsePort,parseVolume,distance} from '../src/compose-rules.mjs';
import {composeSchema,composeVersion} from '../src/compose-schema.mjs';
import {composeExample,composeTemplate} from '../src/compose-example.mjs';
import {messages} from '../scripts/compose-guide.mjs';
import {runTool} from '../src/registry.mjs';
import {cases} from './fixtures/compose-cases.mjs';
const recorded=JSON.parse(await readFile(new URL('fixtures/compose-docker.json',import.meta.url),'utf8'));
const answers=recorded.answers,problems=r=>r.findings.map(f=>f.problem);
// Docker had no value for these variables. The checker lists the variable instead of calling the file wrong.
const needsVariable={unsetWholePort:'PORT',unsetImage:'IMAGE',requiredVariable:'VAR',nestedRequired:'C'};

test('the recorded answers belong to the version that the schema comes from',()=>{
 assert.ok(recorded.tool.endsWith('v'+composeVersion));
 assert.deepEqual(Object.keys(answers).sort(),Object.keys(cases).sort());
 assert.ok(composeSchema.$defs.service);
});
for(const [name,yaml] of Object.entries(cases))test('same verdict as Docker Compose: '+name,()=>{
 const result=checkCompose(yaml);
 if(needsVariable[name]){assert.equal(result.valid,true);assert.ok(result.variables.some(v=>v.name===needsVariable[name]&&!v.hasDefault));return}
 assert.equal(result.valid,answers[name].ok,answers[name].message+' | '+problems(result).join(' | '));
 const quoted=result.findings.filter(f=>f.severity==='error'&&f.docker);
 if(!answers[name].ok&&quoted.length)assert.ok(quoted.some(f=>answers[name].message.includes(f.docker)),answers[name].message+' | '+quoted.map(f=>f.docker).join(' | '));
 for(const f of result.findings){assert.ok(f.line>=1&&f.line<=yaml.split('\n').length);assert.ok(f.problem&&f.fix)}
});
test('findings point to the right line',()=>{
 const line=(yaml,part)=>checkCompose(yaml).findings.find(f=>f.problem.includes(part))?.line;
 assert.equal(line(cases.serviceBesideServices,'"db"'),4);
 assert.equal(line(cases.undefinedVolume,'"data"'),5);
 assert.equal(line(cases.duplicateKey,'already used'),4);
 assert.equal(line(cases.tab,'tab'),3);
 assert.equal(line(cases.volumeExternalDriver,'driver'),8);
 assert.equal(line(cases.portWord,'http'),5);
 assert.equal(line(cases.undefinedVolume.replaceAll('\n','\r\n'),'"data"'),5);
 // The second service gets the faulty key through an anchor, but the fault is in the anchored block.
 assert.equal(line('x-b: &b\n  image: nginx\n  prots: []\nservices:\n  a:\n    <<: *b\n','prots'),3);
});
test('a service that extends another gets its parts, and findings point to where they are written',()=>{
 const r=checkCompose('services:\n  base:\n    image: x\n    depends_on: [db]\n    networks: [one, gone]\n  web:\n    extends: base\n    networks:\n      two:\n    volumes: [lost:/l]\n  db:\n    image: a\nnetworks:\n  one:\n  two:\n');
 assert.deepEqual(r.startOrder.map(s=>s.services),[['db'],['base','web']]);
 assert.deepEqual(r.findings.map(f=>[f.line,f.problem]),[[5,'The network "gone" is not defined.'],[10,'The volume "lost" is not defined.']]);
 assert.equal(checkCompose(cases.mergedOverride).findings[0].line,11);
 assert.equal(checkCompose(cases.extendsProfile).findings[0].line,7);
 assert.equal(checkCompose(cases.extendsBothSources).findings.length,0);
});
test('large files are answered quickly',()=>{
 const start=performance.now(),many=(n,f)=>'services:\n'+Array.from({length:n},(_,i)=>f(i)).join('');
 for(const yaml of [many(1999,i=>` s${i}:\n  image: x\n  depends_on: [s${i+1}]\n`),many(1999,i=>` s${i}:\n  extends: s${i+1}\n`),`services:\n a:\n  image: x\n  depends_on: [${Array.from({length:40000},(_,i)=>'d'+i)}]\n`,`services:\n a:\n  image: x\n  stop_grace_period: "${'1'.repeat(300000)}x"\n  cpus: "${'1'.repeat(300000)}x"\n`])assert.ok(Array.isArray(checkCompose(yaml).findings));
 assert.ok(performance.now()-start<10000);assert.throws(()=>checkCompose(many(2001,i=>` s${i}:\n  image: x\n`)),/2,000/);
});
test('advice names the likely fix',()=>{
 const fix=yaml=>checkCompose(yaml).findings[0].fix;
 assert.equal(fix(cases.typoImage),'Did you mean "image"?');
 assert.equal(fix(cases.unknownKey),'Did you mean "ports"?');
 assert.match(fix(cases.dockerfileOutside),/belongs under build\./);
 assert.match(fix(cases.memoryDirect),/Known keys here/);
 assert.match(fix(cases.serviceBesideServices),/Move it under services/);
 assert.match(fix(cases.serviceNested),/level of the other services/);
 assert.match(fix(cases.volumesInsideServices),/left edge/);
 assert.match(fix(cases.missingSpace),/space after the colon/);
 assert.match(fix(cases.portMapping),/"8080:80"/);
 assert.match(fix(cases.environmentMixed),/name=value/);
 assert.match(fix(cases.undefinedVolume),/\.\/data/);
});
test('warns about files that Docker Compose accepts but cannot run as meant',()=>{
 const warned=(yaml,part)=>{const r=checkCompose(yaml);assert.equal(r.valid,true);assert.ok(problems(r).some(p=>p.includes(part)),problems(r).join('|')||'no warning')};
 warned(cases.samePortTwice,'already used by "a"');
 warned(cases.sameTargetSlash,'mounted at /data');
 warned(cases.restartWord,'not a restart policy');
 warned(cases.networkModeHost,'no effect');
 warned(cases.profileBroken,'when the profile "debug" is on');
 warned(cases.noServices,'no services');
 warned('services:\n  a:\n    image: x\n    depends_on: {b: {condition: service_healthy}}\n  b:\n    image: y\n','no healthcheck');
 warned('services:\n  a:\n    image: x\n    ports: ["80:80"]\n    deploy: {replicas: 2}\n','2 copies');
 for(const ports of ['["80:80/tcp"]','["127.0.0.1:81:80"]'])assert.equal(checkCompose(`services:\n  a:\n    image: x\n    ports: ["80:80/udp", "127.0.0.2:81:80"]\n  b:\n    image: y\n    ports: ${ports}\n`).findings.length,0);
});
test('what an included or extended file may define is never called an error',()=>{
 const r=checkCompose('include: [other.yaml]\nservices:\n  web:\n    image: nginx\n    depends_on: [inc]\n    networks: [n]\n    volumes: ["data:/v"]\n');
 assert.equal(r.valid,true);assert.equal(r.warnings,3);
 assert.equal(checkCompose('services:\n  web:\n    extends: {file: base.yaml, service: web}\n').findings.length,0);
});
test('variables are listed by name, with defaults, and never guessed',()=>{
 const r=checkCompose(cases.defaultVariable+'      P: ${SECRET}\n      Q: ${MUST:?why}\n');
 assert.deepEqual(r.variables.map(v=>[v.name,v.hasDefault,v.whenUnset]),[['PORT',true,'default'],['HOST',true,'default'],['SECRET',false,'empty'],['MUST',false,'refused']]);
 const s=t=>substitute(t,()=>{});
 assert.equal(s('$$HOME $(date) $1').text,'$HOME $(date) $1');
 assert.equal(s('${A:-${B:-c}}-${D:-}').text,'c-');
 assert.deepEqual(s('${A}/$B').unset,['A','B']);
 for(const bad of ['${}','${A B}','${A','x${1}'])assert.equal(s(bad).invalid,true,bad);
});
test('ports and volumes are split as Docker does',()=>{
 assert.deepEqual(parsePort('127.0.0.1:5000-5001:80-81/udp'),{ip:'127.0.0.1',host:[5000,5001],container:[80,81],protocol:'udp'});
 assert.equal(parsePort('[::1]:80:80').ip,'::1');assert.equal(parsePort('80').host,null);
 for(const bad of ['80:','a:80','80:99999','9-8:80','80:80/x','1.2.3:80:80'])assert.ok(parsePort(bad).error,bad);
 assert.deepEqual(parseVolume('C:\\data:/data:ro'),{source:'C:\\data',target:'/data',type:'bind'});
 assert.equal(parseVolume('data:/data').type,'volume');
 assert.equal(distance('imgae','image'),1);
});
test('faults that a second measurement with random damage found',()=>{
 const refused=(yaml,docker)=>{const r=checkCompose(yaml);assert.equal(r.valid,false);assert.ok(r.findings.some(f=>f.docker?.includes(docker)),JSON.stringify(r.findings))};
 const web='services:\n  web:\n    image: nginx\n';
 refused(web+'    volumes:\n      - ""\n','invalid empty volume spec');
 refused(web+'    ports:\n      - 08\n','invalid type float64 for port');
 refused(web+'secrets:\n  s:\n    file: ""\n','secret "s" must declare either');
});
test('the page example has the faults the page describes, the template has none',()=>{
 const r=checkCompose(composeExample);assert.equal(r.errors,3);assert.equal(r.warnings,2);
 assert.deepEqual(r.startOrder.map(s=>s.services),[['db'],['api'],['web']]);
 assert.deepEqual(checkCompose(composeTemplate).findings,[]);
});
test('messages on the page are the words Docker Compose printed',()=>{
 for(const [message,,,name] of messages)assert.ok(answers[name].message.replaceAll('\\"','"').includes(message),message);
});
test('hostile and oversized input ends with an answer',()=>{
 assert.throws(()=>checkCompose('a'.repeat(1000001)),/1 MB/);
 const bomb='x0: &a0 [1,1,1,1,1,1,1,1,1,1]\n'+[1,2,3,4,5,6,7].map(i=>`x${i}: &a${i} [${Array(10).fill('*a'+(i-1)).join(',')}]`).join('\n');
 assert.throws(()=>checkCompose(bomb),/too large/);
 assert.ok(problems(checkCompose('a: &a\n  b: *a\n')).some(p=>/contains itself/.test(p)));
 assert.throws(()=>checkCompose('a: '+'['.repeat(500)+']'.repeat(500)));
 for(const key of ['__proto__','constructor','toString'])assert.equal(checkCompose(`services:\n  web:\n    image: nginx\n    depends_on: [${key}]\n`).valid,false,key);
 assert.equal({}.image,undefined);
 const resetMerge=checkCompose('x-base: &base !reset\n  a: 1\nservices:\n  web:\n    image: nginx\n    <<: *base\n');
 assert.equal(resetMerge.valid,true);
 assert.equal(resetMerge.services.length,1);
 assert.equal(checkCompose('x-a: &a !reset\n  x: 1\nservices:\n  web:\n    image: nginx\n    <<: [*a]\n').valid,true);
 const deepSub='${A:-'.repeat(12000)+'x'+'}'.repeat(12000);
 assert.equal(substitute(deepSub,()=>{}).invalid,true);
 const deepCheck=checkCompose(`services:\n  web:\n    image: nginx\n    environment:\n      A: "${deepSub}"\n`);
 assert.equal(deepCheck.valid,false);
 assert.ok(problems(deepCheck).some(p=>/valid variable/.test(p)));
 const wideSub=Array.from({length:120},(_,i)=>`\${V${i}:-ok}`).join('-');
 assert.equal(substitute(wideSub,()=>{}).invalid,undefined);
});
test('report text does not repeat environment values',()=>{
 const json=JSON.stringify(checkCompose('services:\n  web:\n    image: nginx\n    environment:\n      A: {b: hunter2}\n      C: hunter2${\n      D: ${PW:-hunter2}\n    secrets: [x]\n'));
 assert.ok(!json.includes('hunter2'));
});
test('the shared engine takes YAML text and the earlier JSON input',async()=>{
 const r=await runTool('docker-compose-visualizer',{compose:'{"services":{"web":{"image":"nginx","depends_on":["db"]}}}'});
 assert.equal(r.valid,false);assert.deepEqual(r.services[0].missing,['db']);
});
