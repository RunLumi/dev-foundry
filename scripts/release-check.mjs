import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, renameSync, rmSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { evaluate } from './release-gates.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = join(root, 'artifacts');
const path = join(dir, 'release-check.json');
const temp = path + '.tmp';
function git(args) {
  return spawnSync('git', args, { cwd: root, encoding: 'utf8', timeout: 10000 });
}
function inspect() {
  const head = git(['rev-parse', 'HEAD']);
  const status = git(['status', '--porcelain', '--untracked-files=normal']);
  const lock = git(['ls-files', '--error-unmatch', 'package-lock.json']);
  return { commit: head.status === 0 ? head.stdout.trim() : null, clean: status.status === 0 && status.stdout.trim() === '', lockTracked: lock.status === 0 && existsSync(join(root, 'package-lock.json')), node: process.versions.node };
}
function execute(args) {
  console.log('\n=== npm ' + args.join(' ') + ' ===');
  const npm = process.env.npm_execpath;
  const command = npm ? process.execPath : process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const argv = npm ? [npm, ...args] : args;
  const result = spawnSync(command, argv, { cwd: root, stdio: 'inherit', shell: !npm && process.platform === 'win32', timeout: 20 * 60 * 1000 });
  return { status: result.status, error: result.error?.code || null, signal: result.signal || null };
}
mkdirSync(dir, { recursive: true });
rmSync(path, { force: true });
rmSync(temp, { force: true });
const report = evaluate({ inspect, execute });
writeFileSync(temp, JSON.stringify(report, null, 2) + '\n');
renameSync(temp, path);
console.log('\nEvidence: artifacts/release-check.json');
console.log('Automated status: ' + report.status);
for (const blocker of report.blockers) console.log('BLOCKED: ' + blocker);
console.log('Manual review, owner approval and production smoke tests are still required.');
process.exitCode = report.status === 'automated-passed' ? 0 : 1;
