import {existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const checks=[{name:'Node >= 22',ok:Number(process.versions.node.split('.')[0])>=22},{name:'npm executable',ok:spawnSync(process.platform==='win32'?'npm.cmd':'npm',['--version'],{encoding:'utf8',shell:process.platform==='win32'}).status===0},{name:'package-lock.json',ok:existsSync('package-lock.json')},{name:'node_modules',ok:existsSync('node_modules')},{name:'Cloudflare build output',ok:existsSync('dist/assets/worker.mjs')}];
for(const c of checks)console.log((c.ok?'PASS ':'OPEN ')+c.name);
if(!checks[0].ok||!checks[1].ok)process.exitCode=1;
console.log('Run npm run verify:core first. For full release: npm install, npm test, npm run build, npm run check:static, npx playwright install chromium, npm run test:e2e. A doctor result is not release certification.');
