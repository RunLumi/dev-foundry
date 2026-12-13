import test from 'node:test';
import assert from 'node:assert/strict';
import { workflows, validateWorkflows, workflowsFor, relatedTools } from '../src/workflows.mjs';

const ids = [...new Set(workflows.flatMap(w => [...w.steps.map(s => s.tool), ...w.supporting]))];
const catalog = [...ids.map(id => ({ id, category: 'Other' })), { id: 'fallback', category: 'Other' }];

test('five complete workflows reference distinct known tools', () => {
  assert.equal(workflows.length, 5);
  assert.equal(validateWorkflows(catalog), true);
  assert.ok(workflows.every(w => w.steps.length >= 3));
});
test('missing tool fails validation', () => {
  assert.throws(() => validateWorkflows(catalog.filter(t => t.id !== 'har-analyzer')), /Unknown or repeated tool/);
});
test('duplicate workflow or tool fails validation', () => {
  assert.throws(() => validateWorkflows(catalog, [workflows[0], workflows[0]]), /Invalid workflow ID/);
  assert.throws(() => validateWorkflows(catalog, [{ ...workflows[0], supporting: ['json-diff'] }]), /Unknown or repeated tool/);
});
test('invalid workflow id and incomplete jobs fail closed', () => {
  assert.throws(() => validateWorkflows(catalog, [{ ...workflows[0], id: '../unsafe' }]), /Invalid workflow ID/);
  assert.throws(() => validateWorkflows(catalog, [{ ...workflows[0], steps: [{ tool: 'json-diff' }] }]), /Missing task/);
});
test('related tools prioritize actual workflow neighbors', () => {
  const related = relatedTools('har-analyzer', catalog).map(t => t.id);
  assert.deepEqual(related, ['api-compatibility', 'har-comparison', 'http-request-inspector', 'openapi-visualizer']);
  assert.ok(!related.includes('har-analyzer'));
  assert.equal(workflowsFor('json-pointer')[0].id, 'json-data');
});
test('unknown and unrelated tools handle fallback safely', () => {
  assert.deepEqual(workflowsFor('unknown'), []);
  assert.deepEqual(relatedTools('unknown', catalog), []);
  assert.equal(relatedTools('fallback', catalog, 2).length, 2);
  assert.ok(relatedTools('fallback', catalog, 2).every(t => t.id !== 'fallback'));
});
