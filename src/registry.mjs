import {catalog as base,runTool as runBase} from './core.mjs';
import {additionalCatalog,additionalEngines} from './additional.mjs';
export const catalog=[...base,...additionalCatalog];
export const domTools=new Set(['mermaid-editor','architecture-designer','svg-inspector','css-animation']);
export async function runTool(id,input){return Object.hasOwn(additionalEngines,id)?additionalEngines[id](input):runBase(id,input)}
