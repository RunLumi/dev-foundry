const aliases={
  "json-diff": "compare payload api response changes patch rollback json compare",
  "json-patch": "rfc 6902 apply rollback patch update payload",
  "json-pointer": "rfc 6901 path nested payload",
  "json-visualizer": "pretty print format tree inspect payload json formatter",
  "api-compatibility": "swagger openapi diff compare yaml contract breaking changes api version backward compatibility",
  "har-analyzer": "chrome devtools network waterfall slow request page performance latency har file viewer reader open sanitizer cleaner remove cookies",
  "har-comparison": "performance regression compare network captures before after",
  "llm-cost-calculator": "ai inference pricing tokens spend budget",
  "local-llm-hardware": "vram ram gpu memory fit quantization llama can i run local ai model qwen gemma gguf mac",
  "token-estimator": "token count llm estimate text",
  "distributed-system-simulator": "outage recovery failure traffic burst distributed queue load",
  "slo-error-budget": "uptime availability downtime reliability sla burn rate",
  "sql-playground": "sqlite query database execute sql playground viewer browser open db sqlite3 file wal",
  "database-index": "explain query plan sqlite indexing performance",
  "jwt-decoder": "token claims base64 base64url jwt decode bearer exp expired jws header",
  "docker-compose-visualizer": "docker-compose.yml compose yaml validator linter lint checker syntax check containers",
  "json-yaml-converter": "yaml yml validator checker lint linter syntax formatter beautifier parser json to yaml converter kubernetes ansible github actions norway",
  "json-schema-validator": "validate json against schema yaml checker draft 7 2020-12 ajv openapi required properties",
  "cidr-calculator": "subnet mask ipv4 ipv6 ip network cidr overlap checker vpc vnet aws azure free range visual splitter vlsm wireguard allowed ips",
  "agent-trace-viewer": "spans telemetry observability llm agent execution",
  "regex-playground": "regular expression tester regex match",
  "cron-explainer": "schedule crontab cron expression generator next run every 5 minutes weekday",
  "dependency-risk": "sbom license package vulnerability review",
  "mermaid-editor": "diagram flowchart sequence architecture",
  "timestamp-converter": "unix epoch date time convert",
  "http-request-inspector": "http headers request debug",
  "streaming-debugger": "sse server sent events stream",
  "webhook-inspector": "webhook hmac payload signature"
};
const popular=["json-diff","har-analyzer","api-compatibility","regex-playground","sql-playground","llm-cost-calculator","jwt-decoder","timestamp-converter"];
function cleanCatalog(input){if(!Array.isArray(input))return [];const seen=new Set(),out=[];for(const t of input.slice(0,500)){if(!t||typeof t.id!=="string"||!/^[a-z0-9-]{1,80}$/.test(t.id)||seen.has(t.id)||typeof t.title!=="string"||typeof t.category!=="string")continue;seen.add(t.id);out.push({id:t.id,title:t.title.slice(0,160),category:t.category.slice(0,50),description:typeof t.description==="string"?t.description.slice(0,500):""})}return out}

function normalized(x){return String(x).toLowerCase().replace(/[^a-z0-9]+/g," ").trim()}

function rankTools(catalog,query,limit=12){const q=normalized(String(query).slice(0,200)),words=q.split(" ").filter(Boolean);const valid=cleanCatalog(catalog);if(!q)return valid.sort((a,b)=>{const i=popular.indexOf(a.id),j=popular.indexOf(b.id);return (i<0?999:i)-(j<0?999:j)||a.title.localeCompare(b.title)}).slice(0,limit);
return valid.map(t=>{const title=normalized(t.title),id=normalized(t.id),tag=normalized(aliases[t.id]||""),desc=normalized(t.description+" "+t.category),all=title+" "+id+" "+tag+" "+desc;if(!words.every(w=>all.includes(w)))return {t,score:-1};let score=0;if(title===q||id===q)score+=100;if(title.startsWith(q)||id.startsWith(q))score+=25;for(const w of words)score+=title.split(" ").includes(w)?12:id.split(" ").includes(w)?10:tag.split(" ").includes(w)?6:all.includes(w)?2:0;return {t,score}}).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score||a.t.title.localeCompare(b.t.title)).slice(0,limit).map(x=>x.t)}
export {cleanCatalog,rankTools};
