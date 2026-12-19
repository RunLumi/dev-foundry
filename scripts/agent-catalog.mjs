import {catalog,domTools} from '../src/registry.mjs';
import {definitions} from '../src/mcp-protocol.mjs';
const mcp=new Set(definitions(catalog).map(tool=>tool.name));
export const agentCatalog=catalog.map(tool=>({id:tool.id,title:tool.title,category:tool.category,mcp:mcp.has(tool.id),cli:!domTools.has(tool.id),browser:true,reason:mcp.has(tool.id)?'':'MCP exposure is not yet explicitly approved.'}));
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],'file:').href)console.log(JSON.stringify({count:agentCatalog.length,exposed:agentCatalog.filter(x=>x.mcp).length,tools:agentCatalog},null,2));
