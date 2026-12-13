import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import {publicPath} from '../src/local-policy.mjs';
import {scenarios} from '../src/scenarios.mjs';
const dir=new URL('../dist/',import.meta.url);
const hash=b=>createHash('sha256').update(b).digest('hex');
const crc32=b=>{let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0};
function chunk(type,body){const t=Buffer.from(type),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(body.length);crc.writeUInt32BE(crc32(Buffer.concat([t,body])));return Buffer.concat([len,t,body,crc])}
function icon(size){
 const stride=1+size*3,raw=Buffer.alloc(size*stride),header=Buffer.alloc(13);header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=2;
 function segment(x,y,ax,ay,bx,by){const dx=bx-ax,dy=by-ay,t=Math.min(1,Math.max(0,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));return Math.hypot(x-ax-t*dx,y-ay-t*dy)}
 const lines=[[.35,.32,.22,.5],[.22,.5,.35,.68],[.65,.32,.78,.5],[.78,.5,.65,.68],[.55,.28,.45,.72]];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const px=(x+.5)/size,py=(y+.5)/size,d=Math.min(...lines.map(l=>segment(px,py,...l))),a=Math.min(1,Math.max(0,(.034-d)*size+.5)),i=y*stride+1+x*3;[55,89,189].forEach((v,k)=>raw[i+k]=Math.round(v+(255-v)*a))}
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
export async function buildOffline(){
 for(const size of [192,512])await writeFile(new URL('icon-'+size+'.png',dir),icon(size));
 const manifest={id:'/dev/',name:'Lumi Dev — Engineering Toolbox',short_name:'Lumi Dev',description:'Free local-first engineering tools',start_url:'/dev/',scope:'/dev/',display:'standalone',background_color:'#f7f8fb',theme_color:'#3759bd',icons:[192,512].map(n=>({src:'/dev/icon-'+n+'.png',sizes:n+'x'+n,type:'image/png',purpose:'any maskable'}))};
 await writeFile(new URL('manifest.webmanifest',dir),JSON.stringify(manifest,null,2));
 const files=[];
 async function walk(prefix=''){for(const item of await readdir(new URL(prefix,dir),{withFileTypes:true})){const path=prefix+item.name;if(item.isDirectory())await walk(path+'/');else if(item.isFile()&&!['_headers','_redirects','sw.js','offline-release.json','404.html'].includes(path)){if(!/^(assets\/|[a-z0-9-]+\/index\.html$|index\.html$|icon|manifest\.webmanifest$|catalog\.json$|scenarios\.json$|sitemap\.xml$)/.test(path))continue;const bytes=await readFile(new URL(path,dir));files.push({path:publicPath(path),bytes:bytes.length,sha256:hash(bytes)})}}}
 await walk();files.sort((a,b)=>a.path.localeCompare(b.path));const size=files.reduce((n,x)=>n+x.bytes,0);
 if(size>60*1024*1024)throw Error('Offline bundle exceeds 60 MiB budget');
 const publicScenarios={};for(const s of scenarios)(publicScenarios['/dev/'+s.tool+'/']??=[]).push(s.id);
 const policy=await readFile(new URL('../src/local-policy.mjs',import.meta.url),'utf8');
 const template=await readFile(new URL('../src/sw-template.js',import.meta.url),'utf8');
 const release=hash(JSON.stringify(files)+JSON.stringify(publicScenarios)+policy+template).slice(0,24);
 const source='const RELEASE='+JSON.stringify(release)+';\nconst ASSETS='+JSON.stringify(files)+';\nconst PUBLIC_SCENARIOS='+JSON.stringify(publicScenarios)+';\n'+policy.replace(/export \{[^}]+\};/,'')+'\n'+template;
 await writeFile(new URL('sw.js',dir),source);
 await writeFile(new URL('offline-release.json',dir),JSON.stringify({release,bytes:size,files:files.length},null,2));
 console.log('Offline pack: '+files.length+' files, '+Math.ceil(size/1024/1024)+' MiB');
}
