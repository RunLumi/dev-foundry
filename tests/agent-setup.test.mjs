import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {realpathSync} from 'node:fs';
import {resolve} from 'node:path';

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
 assert.match(check.stdout,/56 tools discovered/);
 assert.notEqual(spawnSync(process.execPath,['scripts/agent-setup.mjs','--invalid']).status,0);
});
