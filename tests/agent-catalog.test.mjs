import {test} from 'node:test';
import assert from 'node:assert/strict';
import {agentCatalog} from '../scripts/agent-catalog.mjs';

test('agent catalog documents every browser tool and current MCP and CLI coverage',()=>{
 assert.equal(agentCatalog.length,62);
 assert.equal(agentCatalog.filter(t=>t.mcp).length,55);
 assert.ok(agentCatalog.every(t=>t.browser&&t.id&&t.title));
 assert.ok(agentCatalog.filter(t=>!t.mcp).every(t=>t.reason));
 assert.ok(agentCatalog.filter(t=>t.cli).length>agentCatalog.filter(t=>t.mcp).length);
});
