import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const run=(args,input)=>spawnSync(process.execPath,['src/cli.mjs',...args],{input:input===undefined?undefined:JSON.stringify(input),encoding:'utf8',timeout:20000});
test('CLI lists tools',()=>{const x=run(['list']);assert.equal(x.status,0);assert.ok(JSON.parse(x.stdout).length>=50)});
test('CLI same calculator',()=>{const x=run(['run','cidr-calculator'],{cidr:'10.0.0.1/24'});assert.equal(x.status,0);assert.equal(JSON.parse(x.stdout).network,'10.0.0.0')});
test('CLI breaking change exit code',()=>{const x=run(['run','api-compatibility'],{before:{openapi:'3.0.3',paths:{'/x':{get:{responses:{}}}}},after:{openapi:'3.0.3',paths:{}}});assert.equal(x.status,2);assert.equal(JSON.parse(x.stdout).breaking,1)});

import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('CLI direct local comparison',()=>{const dir=mkdtempSync(join(tmpdir(),'lumi-'));try{const a=join(dir,'old.json'),b=join(dir,'new.json');writeFileSync(a,JSON.stringify({openapi:'3.0.3',paths:{'/x':{get:{responses:{'200':{description:'OK'}}}}}}));writeFileSync(b,JSON.stringify({openapi:'3.0.3',paths:{}}));const x=run(['compare',a,b]);assert.equal(x.status,2,x.stderr);assert.equal(JSON.parse(x.stdout).breaking,1)}finally{rmSync(dir,{recursive:true,force:true})}});
