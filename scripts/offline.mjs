import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import {publicPath} from '../src/local-policy.mjs';
import {scenarios} from '../src/scenarios.mjs';
const dir=new URL('../dist/',import.meta.url);
const hash=b=>createHash('sha256').update(b).digest('hex');
const crc32=b=>{let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0};
function chunk(type,body){const t=Buffer.from(type),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(body.length);crc.writeUInt32BE(crc32(Buffer.concat([t,body])));return Buffer.concat([len,t,body,crc])}
// Lumi mark (brand lumi-logo.svg) rasterised from its two straight-edged polygons onto Paper White.
const MARK=[{fill:[1,158,221],pts:[[99.46,0],[99.33,298.3],[0,396.78],[0,98.48]]},{fill:[1,98,164],pts:[[126.71,298.3],[316.45,298.3],[217.39,396.72],[28.29,396.72]]}];
const inside=(x,y,pts)=>{let c=false;for(let i=0,k=pts.length-1;i<pts.length;k=i++){const[ax,ay]=pts[i],[bx,by]=pts[k];if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)c=!c}return c};
function icon(size){
 const stride=1+size*3,raw=Buffer.alloc(size*stride),header=Buffer.alloc(13);header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=2;
 const bg=[244,240,232],scale=size*.56/396.78,ox=(size-316.45*scale)/2,oy=(size-396.78*scale)/2,N=3;
 for(let y=0;y<size;y++){raw[y*stride]=0;for(let x=0;x<size;x++){const px=[0,0,0];for(let sy=0;sy<N;sy++)for(let sx=0;sx<N;sx++){const mx=(x+(sx+.5)/N-ox)/scale,my=(y+(sy+.5)/N-oy)/scale,hit=MARK.find(m=>inside(mx,my,m.pts)),c=hit?hit.fill:bg;px[0]+=c[0];px[1]+=c[1];px[2]+=c[2]}const i=y*stride+1+x*3;for(let k=0;k<3;k++)raw[i+k]=Math.round(px[k]/(N*N))}}
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
export async function buildOffline(){
 for(const size of [192,512])await writeFile(new URL('icon-'+size+'.png',dir),icon(size));
 const manifest={id:'/dev-tools/',name:'Lumi Dev — Engineering Toolbox',short_name:'Lumi Dev',description:'Free local-first engineering tools',start_url:'/dev-tools/',scope:'/dev-tools/',display:'standalone',background_color:'#f4f0e8',theme_color:'#f4f0e8',icons:[192,512].map(n=>({src:'/dev-tools/icon-'+n+'.png',sizes:n+'x'+n,type:'image/png',purpose:'any maskable'}))};
 await writeFile(new URL('manifest.webmanifest',dir),JSON.stringify(manifest,null,2));
 const files=[];
 async function walk(prefix=''){for(const item of await readdir(new URL(prefix,dir),{withFileTypes:true})){const path=prefix+item.name;if(item.isDirectory())await walk(path+'/');else if(item.isFile()&&!['_headers','_redirects','sw.js','offline-release.json','404.html'].includes(path)){if(!/^(assets\/|[a-z0-9-]+\/index\.html$|index\.html$|icon|manifest\.webmanifest$|catalog\.json$|scenarios\.json$|sitemap\.xml$)/.test(path))continue;const bytes=await readFile(new URL(path,dir));files.push({path:publicPath(path),bytes:bytes.length,sha256:hash(bytes)})}}}
 await walk();files.sort((a,b)=>a.path.localeCompare(b.path));const size=files.reduce((n,x)=>n+x.bytes,0);
 if(size>60*1024*1024)throw Error('Offline bundle exceeds 60 MiB budget');
 const publicScenarios={};for(const s of scenarios)(publicScenarios['/dev-tools/'+s.tool+'/']??=[]).push(s.id);
 const policy=await readFile(new URL('../src/local-policy.mjs',import.meta.url),'utf8');
 const template=await readFile(new URL('../src/sw-template.js',import.meta.url),'utf8');
 const release=hash(JSON.stringify(files)+JSON.stringify(publicScenarios)+policy+template).slice(0,24);
 const source='const RELEASE='+JSON.stringify(release)+';\nconst ASSETS='+JSON.stringify(files)+';\nconst PUBLIC_SCENARIOS='+JSON.stringify(publicScenarios)+';\n'+policy.replace(/export \{[^}]+\};/,'')+'\n'+template;
 await writeFile(new URL('sw.js',dir),source);
 await writeFile(new URL('offline-release.json',dir),JSON.stringify({release,bytes:size,files:files.length},null,2));
 console.log('Offline pack: '+files.length+' files, '+Math.ceil(size/1024/1024)+' MiB');
}
