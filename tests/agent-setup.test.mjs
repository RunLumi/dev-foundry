import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {realpathSync} from 'node:fs';
import {resolve} from 'node:path';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';

test('agent setup emits usable absolute client configuration',()=>{
 const result=spawnSync(process.execPath,['scripts/agent-setup.mjs','--json'],{encoding:'utf8'});
 assert.equal(result.status,0,result.stderr);
 const config=JSON.parse(result.stdout).mcpServers['lumi-dev'];
 assert.equal(config.command,realpathSync(process.execPath));
 assert.equal(config.args[0],realpathSync(resolve('src/mcp.mjs')));
});
test('agent setup checks the real MCP server and rejects unknown options',()=>{
 const check=spawnSync(process.execPath,['scripts/agent-setup.mjs','--check'],{encoding:'utf8',timeout:35000});
 assert.equal(check.status,0,check.stderr);
 assert.match(check.stdout,/55 tools discovered/);
 assert.notEqual(spawnSync(process.execPath,['scripts/agent-setup.mjs','--invalid']).status,0);
});
test('agent setup installs and upgrades the skill only in the requested directory',()=>{
 const root=mkdtempSync(resolve(tmpdir(),'lumi-agent-skill-'));
 try{
  const target=resolve(root,'skills');
  const install=()=>spawnSync(process.execPath,['scripts/agent-setup.mjs','--install-skill',target],{encoding:'utf8'});
  assert.equal(install().status,0);
  const skill=resolve(target,'lumi-dev','SKILL.md');
  const apiSkill=resolve(target,'lumi-api-compat','SKILL.md');
  assert.match(readFileSync(skill,'utf8'),/# Lumi Dev/);
  assert.match(readFileSync(apiSkill,'utf8'),/# API compatibility review/);
  assert.equal(install().status,0);
  assert.match(readFileSync(skill,'utf8'),/Workflows/);
 }finally{rmSync(root,{recursive:true,force:true})}
});
