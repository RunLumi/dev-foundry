import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanCatalog,rankTools} from '../src/palette-policy.mjs';
const sample=[{"id":"har-analyzer","title":"HAR Network & Performance Analyzer","category":"Inspect","description":"Analyze captures"},{"id":"local-llm-hardware","title":"Local LLM Hardware Calculator","category":"Calculate"},{"id":"api-compatibility","title":"OpenAPI Breaking Change Detector","category":"Verify"},{"id":"json-diff","title":"JSON Diff & Patch Generator","category":"Verify"},{"id":"json-patch","title":"JSON Patch Builder & Validator","category":"Verify"},{"id":"../bad","title":"Bad","category":"Verify"}];

test('searches actual developer language',()=>{assert.equal(rankTools(sample,'swagger breaking')[0].id,'api-compatibility');assert.equal(rankTools(sample,'gpu vram')[0].id,'local-llm-hardware');assert.equal(rankTools(sample,'waterfall')[0].id,'har-analyzer');assert.equal(rankTools(sample,'json diff')[0].id,'json-diff');assert.equal(rankTools(sample,'SWAGGER / BREAKING')[0].id,'api-compatibility')});
test('safe catalog entries, deduplication and result limits',()=>{assert.equal(cleanCatalog([...sample,sample[0]]).length,5);assert.equal(rankTools(sample,'unknownxyz').length,0);assert.equal(rankTools(sample,'')[0].id,'json-diff');assert.equal(rankTools(sample,'json',1).length,1)});
