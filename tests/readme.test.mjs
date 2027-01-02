import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {catalog} from '../src/registry.mjs';
import {toolList,listedBlock} from '../scripts/readme-tools.mjs';

const readme=async()=>(await readFile(new URL('../README.md',import.meta.url),'utf8')).replace(/\r\n/g,'\n');

test('the README links every browser tool, so a visitor can open one without cloning',async()=>{
 const text=await readme();
 for(const tool of catalog)assert.ok(text.includes('](https://runlumi.app/dev-tools/'+tool.id+'/)'),'README does not link '+tool.id);
});

test('the README links no address that the site does not publish',async()=>{
 const published=new Set([...catalog.map(t=>t.id),'workflows']);
 const linked=[...(await readme()).matchAll(/https:\/\/runlumi\.app\/dev-tools\/([a-z0-9-]+)/g)].map(m=>m[1]);
 assert.deepEqual(linked.filter(id=>!published.has(id)),[]);
});

test('the tool list in the README is the one the registry gives',async()=>{
 assert.equal(listedBlock(await readme()),toolList(),'run npm run readme:tools');
});
