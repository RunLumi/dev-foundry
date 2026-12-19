#!/usr/bin/env node
import {realpath,mkdir,cp,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
import {spawnSync} from 'node:child_process';

const root=await realpath(dirname(dirname(fileURLToPath(import.meta.url))));
const node=await realpath(process.execPath);
const version=Number(process.versions.node.split('.')[0]);
if(version<22){console.error('Node 22 or newer is required.');process.exit(1)}
const args=process.argv.slice(2);
const installAt=args[0]==='--install-skill'?args[1]:null;
if((args[0]==='--install-skill'&&(!installAt||args.length!==2))||(args[0]!=='--install-skill'&&(args.length>1||args.some(x=>!['--json','--check'].includes(x))))){console.error('Usage: node scripts/agent-setup.mjs [--json|--check|--install-skill DIRECTORY]');process.exit(1)}
const config={mcpServers:{'lumi-dev':{command:node,args:[join(root,'src/mcp.mjs')]}}};
if(installAt){
 await mkdir(installAt,{recursive:true});
 const skillsRoot=join(root,'skills');
 const skills=(await readdir(skillsRoot,{withFileTypes:true})).filter(entry=>entry.isDirectory());
 for(const skill of skills)await cp(join(skillsRoot,skill.name),join(installAt,skill.name),{recursive:true,force:true});
 console.log(`Installed ${skills.length} Lumi Dev skills to ${installAt}`);
}else if(args[0]==='--check'){
 const init={jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'lumi-setup',version:'1'}}};
 const ready={jsonrpc:'2.0',method:'notifications/initialized'};
 const list={jsonrpc:'2.0',id:2,method:'tools/list',params:{}};
 const check=spawnSync(node,[join(root,'src/mcp.mjs')],{input:[init,ready,list].map(JSON.stringify).join('\n')+'\n',encoding:'utf8',timeout:30000,maxBuffer:3000000,cwd:root});
 try{const messages=check.stdout.trim().split('\n').map(JSON.parse);const tools=messages.find(m=>m.id===2)?.result?.tools;if(check.status!==0||!Array.isArray(tools)||!tools.length)throw Error();console.log(`MCP server ready. ${tools.length} tools discovered.`)}catch{console.error('MCP check failed. Run npm ci and inspect the server locally.');process.exit(1)}
}else if(args[0]==='--json')console.log(JSON.stringify(config,null,2));
else{console.log('Add this server to your MCP client configuration:\n');console.log(JSON.stringify(config,null,2));console.log(`\nInstall all Lumi Dev skills into your client skills directory with:\nnode scripts/agent-setup.mjs --install-skill /path/to/skills\n\nRun node scripts/agent-setup.mjs --check to verify MCP discovery.`)}
