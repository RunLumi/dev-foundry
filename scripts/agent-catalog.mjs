import {catalog,domTools} from '../src/registry.mjs';
import {definitions} from '../src/mcp-protocol.mjs';
const exclusions={
 'jwt-verifier':'Accepts a shared signing secret. Keep credential handling outside the agent tool interface.',
 'webhook-inspector':'Accepts a signing secret and payload. Keep credential handling outside the agent tool interface.',
 'wasm-playground':'Executes user-supplied WebAssembly. Worker resource limits are not an OS sandbox.',
 'mermaid-editor':'Requires diagram rendering and a DOM.',
 'architecture-designer':'Requires diagram rendering and a DOM.',
 'svg-inspector':'Processes untrusted SVG. It is explicitly not a security sanitizer.',
 'css-animation':'The animation engine requires a browser DOM and is not available over local MCP.'
};
const mcp=new Set(definitions(catalog).map(tool=>tool.name));
export const agentCatalog=catalog.map(tool=>({id:tool.id,title:tool.title,category:tool.category,mcp:mcp.has(tool.id),cli:!domTools.has(tool.id),browser:true,reason:mcp.has(tool.id)?'':(exclusions[tool.id]||'MCP exposure is not yet explicitly approved.')}));
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],'file:').href)console.log(JSON.stringify({count:agentCatalog.length,exposed:agentCatalog.filter(x=>x.mcp).length,tools:agentCatalog},null,2));
