import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {catalog} from '../src/registry.mjs';
import {drawPreview,layoutPreview,splitTitle} from '../scripts/preview.mjs';

test('a title is split into the name and what it does',()=>{
 assert.deepEqual(splitTitle('Subnet Calculator: CIDR Overlap & Free Space'),['Subnet Calculator','CIDR Overlap & Free Space']);
 assert.deepEqual(splitTitle('Can I Run This LLM? VRAM Calculator'),['Can I Run This LLM?','VRAM Calculator']);
 assert.deepEqual(splitTitle('JWT Decoder'),['JWT Decoder','']);
});
test('every tool fits its picture without lost words',()=>{
 for(const tool of catalog){
  const {name,detail,description,bottom}=layoutPreview(tool);
  assert.equal([...name.lines,...detail.lines].join(' '),splitTitle(tool.title).filter(Boolean).join(' '),tool.id);
  assert.ok(name.size>=64&&name.lines.length<=2,tool.id+' has a name that can be read in a small preview');
  assert.ok(description.lines.length>=1&&description.lines.length<=3,tool.id);
  assert.ok(tool.description.startsWith(description.lines.join(' ').replace(/…$/,'')),tool.id);
  assert.ok(bottom<=514,tool.id+' stays above the bottom band');
 }
});
test('a long description ends at a whole word',()=>{
 const {description}=layoutPreview({title:'A',description:'several words '.repeat(40).trim()});
 assert.equal(description.lines.length,3);assert.match(description.lines[2],/(several|words)…$/);
});
test('text the font cannot draw stops the build',()=>assert.throws(()=>layoutPreview({title:'日本語',description:'x'}),/cannot draw/));
test('the picture is a 1200 x 630 PNG',async()=>{
 const png=await drawPreview(catalog[0]);const {format,width,height}=await sharp(png).metadata();
 assert.deepEqual([format,width,height],['png',1200,630]);assert.ok(png.length>5000&&png.length<200_000,String(png.length));
});
