import test from 'node:test';
import assert from 'node:assert/strict';
import {searchMatches,cleanPins} from '../src/navigation-policy.mjs';
test('multiword case insensitive search',()=>{assert.ok(searchMatches('LLM inference cost calculator','cost llm'));assert.ok(!searchMatches('LLM cost','llm kafka'));assert.ok(searchMatches('API schema','  API  '));assert.ok(searchMatches('API schema',''))});
test('pin allowlist and deduplication',()=>{assert.deepEqual(cleanPins(['a','b','a','secret'],new Set(['a','b'])),['a','b']);assert.deepEqual(cleanPins('a',new Set(['a'])),[]);const ids=Array.from({length:30},(_,i)=>'t'+i);assert.equal(cleanPins(ids,new Set(ids)).length,24)});
