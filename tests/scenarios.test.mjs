import test from 'node:test';
import assert from 'node:assert/strict';
import {scenarios,findScenario} from '../src/scenarios.mjs';
import {catalog,runTool} from '../src/registry.mjs';
test('public fixtures have unique safe ids and full form inputs',()=>{assert.equal(new Set(scenarios.map(s=>s.tool+'/'+s.id)).size,scenarios.length);for(const s of scenarios){assert.match(s.id,/^[a-z0-9-]+$/);const tool=catalog.find(t=>t.id===s.tool);assert.ok(tool);assert.deepEqual(Object.keys(s.values).sort(),tool.fields.map(f=>f.key).sort());assert.ok(tool.fields.every(f=>f.kind!=='secret'));assert.equal(findScenario(s.tool,s.id),s)}});
for(const s of scenarios)test('reproducible scenario '+s.id,async()=>{const x=await runTool(s.tool,s.values);for(const [key,value] of Object.entries(s.expected)){if(typeof value==='number')assert.ok(Math.abs(x[key]-value)<1e-6,key+': '+x[key]);else assert.equal(x[key],value,key)}if(s.id==='join-example')assert.deepEqual(x.results[0].rows,[['Ada',75]])});
