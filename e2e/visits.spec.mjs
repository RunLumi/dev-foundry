import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
// Google decides per visitor which of its analytics hosts takes a visit. When the page's own Content Security Policy
// refuses that host, the visit is never counted and nothing on the page shows it. This opens the built page under its
// real address with the header that is deployed, and a stand-in for Google's script that calls each host.
const counted=['https://www.google-analytics.com/g/collect','https://region1.google-analytics.com/g/collect','https://analytics.google.com/g/collect','https://region1.analytics.google.com/g/collect'];
const refused=['https://www.google.com/ads/ga-audiences','https://stats.g.doubleclick.net/g/collect'];
test('visits are counted on every Google Analytics host, and advertising hosts stay blocked',async({page,baseURL})=>{
 const policy=(await readFile('dist/_headers','utf8')).match(/Content-Security-Policy: (.+)/)[1],reached=new Set();
 await page.route(url=>url.origin!==new URL(baseURL).origin,async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='runlumi.app'){
   const answer=await fetch(baseURL+url.pathname);
   return route.fulfill({status:answer.status,headers:{'Content-Type':answer.headers.get('content-type'),'Content-Security-Policy':policy},body:Buffer.from(await answer.arrayBuffer())});
  }
  if(url.hostname==='www.googletagmanager.com')return route.fulfill({contentType:'text/javascript',body:'window.sent=Promise.all('+JSON.stringify([...counted,...refused])+'.map(u=>fetch(u,{method:"POST",mode:"no-cors",body:"en=page_view"}).then(()=>1,()=>0)))'});
  reached.add(url.origin+url.pathname);
  return route.fulfill({status:204});
 });
 await page.goto('https://runlumi.app/dev-tools/sql-playground/');
 await page.waitForFunction(()=>window.sent);
 expect(await page.evaluate(()=>window.sent)).toEqual([...counted.map(()=>1),...refused.map(()=>0)]);
 expect([...reached].sort()).toEqual([...counted].sort());
});
