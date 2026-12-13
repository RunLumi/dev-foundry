import {catalog as base,runTool as runBase} from './core.mjs';
import {additionalCatalog,additionalEngines} from './additional.mjs';
import {compareOpenAPI} from './openapi.mjs';
import {cost,hardware,simulate} from './flagships.mjs';
import {flagshipMetadata} from './flagship-metadata.mjs';
export const catalog=[...base,...additionalCatalog].map(t=>t.id==='api-compatibility'?{...t,description:'Compare OpenAPI 3.x JSON specifications, resolve local references, and inspect breaking changes.',notes:'Conservative local reference resolution and structural comparison. External references, cycles, and semantic changes are explicitly flagged for review. A clean report is not a compatibility guarantee.'}:t).map(t=>{const m=flagshipMetadata[t.id];return m?{...t,description:m.description,notes:m.notes,fields:[...t.fields,...m.extra]}:t});
export const domTools=new Set(['mermaid-editor','architecture-designer','svg-inspector','css-animation']);
export async function runTool(id,input){if(id==='llm-cost-calculator')return cost(input);if(id==='local-llm-hardware')return hardware(input);if(id==='distributed-system-simulator')return simulate(input);if(id==='api-compatibility')return compareOpenAPI(input);return Object.hasOwn(additionalEngines,id)?additionalEngines[id](input):runBase(id,input)}
