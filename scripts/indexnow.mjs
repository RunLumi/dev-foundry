// Tells IndexNow search engines (Bing, Yandex, Seznam, Naver and others; not Google) which pages changed, so they
// recrawl them soon. CI runs it after a deploy:  node scripts/indexnow.mjs <record.json>
//
// The record holds a hash of every page IndexNow has accepted. Pages that differ from it are sent, and it is updated
// only when they are accepted, so a failed send goes out with the next deploy. Without a record every page is sent.
// Only public page URLs are sent. A failure prints a warning and never fails the deploy.
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const SITE='https://runlumi.app/dev-tools/';
const ENDPOINT='https://api.indexnow.org/indexnow';
// Public by design: the build publishes it as a file to prove that the site sent the request.
export const KEY='32116629d40a31d58d09bfb081dd8906';
export const KEY_URL=SITE+KEY+'.txt';

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

/** Maps each sitemap URL to a hash of its built page. */
export async function pageHashes(dist){
 const xml=await readFile(new URL('sitemap.xml',dist),'utf8');
 const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1]);
 if(!urls.length||!urls.every(url=>url.startsWith(SITE)))throw Error('The sitemap is empty or lists a page outside '+SITE);
 const hash=async url=>createHash('sha256').update(await readFile(new URL(url.slice(SITE.length)+'index.html',dist))).digest('hex');
 return Object.fromEntries(await Promise.all(urls.map(async url=>[url,await hash(url)])));
}

/** URLs that are new, edited or removed since IndexNow last accepted them. */
export const changedUrls=(pages,accepted)=>[...new Set([...Object.keys(pages),...Object.keys(accepted)])].filter(url=>pages[url]!==accepted[url]).sort();

/** The pages IndexNow has accepted, or none when there is no usable record. */
export async function readAccepted(file){
 try{
  const record=JSON.parse(await readFile(file,'utf8'));
  return record&&!Array.isArray(record)&&Object.values(record).every(hash=>typeof hash==='string')?record:{};
 }catch{return {}}
}

/** Posts until accepted. A new key can be refused (403) for a while, so that, server and network errors are retried. */
export async function deliver(post,attempts,delayMs){
 for(let attempt=1;;attempt++){
  let failure;
  try{
   const response=await post();
   if(response.status===200||response.status===202)return response.status;
   failure=Error('IndexNow answered '+response.status+': '+(await response.text()).replace(/\s+/g,' ').slice(0,300));
   if(response.status!==403&&response.status<500)attempt=attempts;
  }catch(error){failure=error}
  if(attempt>=attempts)throw failure;
  await sleep(delayMs);
 }
}

async function keyIsLive(request,attempts,delayMs){
 for(let attempt=1;attempt<=attempts;attempt++){
  const response=await request(KEY_URL,{signal:AbortSignal.timeout(20_000)}).catch(()=>null);
  if(response?.ok&&(await response.text()).trim()===KEY)return true;
  if(attempt<attempts)await sleep(delayMs);
 }
 return false;
}

export async function announce({dist,state,request=fetch,attempts=10,delayMs=180_000,log=console.log}){
 const pages=await pageHashes(dist),urlList=changedUrls(pages,await readAccepted(state));
 if(!urlList.length)return log('IndexNow: no changed pages.');
 if(!await keyIsLive(request,attempts,Math.min(delayMs,10_000)))throw Error('The key file is not live at '+KEY_URL);
 const body=JSON.stringify({host:new URL(SITE).host,key:KEY,keyLocation:KEY_URL,urlList});
 const post=()=>request(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},body,signal:AbortSignal.timeout(30_000)});
 const status=await deliver(post,attempts,delayMs);
 await writeFile(state,JSON.stringify(pages));
 log('IndexNow: sent '+urlList.length+' page(s) (HTTP '+status+').');
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(!process.argv[2])throw Error('Usage: node scripts/indexnow.mjs <record.json>');
  await announce({dist:new URL('../dist/',import.meta.url),state:process.argv[2]});
 }catch(error){console.warn('::warning::IndexNow was not told. '+error.message)}
}
