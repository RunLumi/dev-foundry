export const gates = Object.freeze([
  ['locked-install', ['ci']],
  ['core', ['run', 'verify:core']],
  ['unit', ['test']],
  ['build', ['run', 'build']],
  ['static', ['run', 'check:static']],
  ['browser-install', ['exec', '--', 'playwright', 'install', 'chromium']],
  ['browser', ['run', 'test:e2e']]
]);

export function preflight(state) {
  const errors = [];
  if (!/^[a-f0-9]{40}$/.test(state.commit || '')) errors.push('Cannot identify exact Git commit');
  if (!state.clean) errors.push('Commit or remove working-tree changes before checking a release');
  if (!state.lockTracked) errors.push('Generate, review and commit package-lock.json first');
  if (Number(String(state.node || '').split('.')[0]) < 22 || !/^\d+\.\d+\.\d+$/.test(state.node || '')) errors.push('Node.js 22+ required');
  return errors;
}

export function evaluate({ inspect, execute, now = () => new Date().toISOString() }) {
  const report = { schemaVersion: 1, startedAt: now(), commit: null, status: 'blocked', steps: [], blockers: [], manualReviewRequired: true, productionVerified: false };
  try {
    const before = inspect();
    report.commit = before.commit || null;
    report.node = before.node || null;
    report.blockers = preflight(before);
    if (!report.blockers.length) {
      report.status = 'failed';
      for (const [id, args] of gates) {
        const startedAt = now();
        let result;
        try { result = execute(args); } catch { result = { status: null, error: 'execution-error' }; }
        const passed = result.status === 0 && !result.error && !result.signal;
        report.steps.push({ id, command: ['npm', ...args], startedAt, finishedAt: now(), status: passed ? 'passed' : 'failed', exitCode: Number.isInteger(result.status) ? result.status : null, error: result.error || null, signal: result.signal || null });
        if (!passed) { report.blockers.push('Failed gate: ' + id); break; }
      }
      if (!report.blockers.length) {
        const after = inspect();
        if (after.commit !== before.commit || !after.clean || !after.lockTracked) report.blockers.push('Candidate changed during verification; commit and rerun');
        else report.status = 'automated-passed';
      }
    }
  } catch { report.status = 'failed'; report.blockers.push('Verification could not complete'); }
  report.finishedAt = now();
  return report;
}
