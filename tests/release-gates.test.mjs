import test from 'node:test';
import assert from 'node:assert/strict';
import { gates, preflight, evaluate } from '../scripts/release-gates.mjs';
const valid = { commit: 'a'.repeat(40), clean: true, lockTracked: true, node: '22.16.0' };
const pass = () => ({ status: 0 });
const now = () => '2026-12-14T00:00:00.000Z';
test('preflight requires an exact clean candidate, tracked lockfile and Node 22+', () => {
  assert.deepEqual(preflight(valid), []);
  for (const state of [{ commit: null }, { clean: false }, { lockTracked: false }, { node: '20.0.0' }, { node: '' }]) assert.equal(preflight({ ...valid, ...state }).length, 1);
});
test('blocked preflight cannot execute any commands', () => {
  let calls = 0;
  const result = evaluate({ inspect: () => ({ ...valid, lockTracked: false }), execute: () => { calls++; return pass(); }, now });
  assert.equal(calls, 0); assert.equal(result.status, 'blocked'); assert.equal(result.steps.length, 0);
});
test('all gates in order with no release or deployment claim', () => {
  const called = [];
  const result = evaluate({ inspect: () => valid, execute: args => { called.push(args); return pass(); }, now });
  assert.deepEqual(called, gates.map(x => x[1])); assert.equal(result.status, 'automated-passed'); assert.ok(result.steps.every(x => x.status === 'passed')); assert.equal(result.productionVerified, false); assert.equal(result.manualReviewRequired, true);
});
test('fail fast, preserving exit code and failed gate', () => {
  let calls = 0;
  const result = evaluate({ inspect: () => valid, execute: () => ({ status: ++calls === 3 ? 7 : 0 }), now });
  assert.equal(calls, 3); assert.equal(result.status, 'failed'); assert.equal(result.steps.at(-1).exitCode, 7); assert.deepEqual(result.blockers, ['Failed gate: unit']);
});
test('timeout or thrown execution cannot pass', () => {
  for (const execute of [() => ({ status: null, error: 'ETIMEDOUT' }), () => { throw Error('failure'); }, () => ({ status: 0, signal: 'SIGTERM' })]) {
    const result = evaluate({ inspect: () => valid, execute, now }); assert.equal(result.status, 'failed'); assert.equal(result.steps.length, 1);
  }
});
test('changed head or dirty candidate after checks cannot pass', () => {
  for (const change of [{ commit: 'b'.repeat(40) }, { clean: false }, { lockTracked: false }]) {
    let calls = 0; const result = evaluate({ inspect: () => ++calls === 1 ? valid : { ...valid, ...change }, execute: pass, now }); assert.equal(result.status, 'failed'); assert.match(result.blockers[0], /changed/);
  }
});
test('inspection failure cannot certify candidate', () => {
  const result = evaluate({ inspect: () => { throw Error('git failure'); }, execute: pass, now }); assert.equal(result.status, 'failed'); assert.equal(result.productionVerified, false);
});
