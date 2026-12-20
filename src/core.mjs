function num(v,min=0,max=1e12){const n=Number(v);if(v===""||v===null||!Number.isFinite(n)||n<min||n>max)throw Error("Expected a number from "+min+" to "+max);return n}

function integer(v,min=0,max=100000){const n=num(v,min,max);if(!Number.isInteger(n))throw Error("Expected an integer");return n}

function parse(v){if(typeof v!=="string")return v;if(v.length>1000000)throw Error("Input exceeds 1 MB");return JSON.parse(v)}

function object(v){const o=parse(v);if(!o||typeof o!=="object"||Array.isArray(o))throw Error("Expected a JSON object");return o}

function array(v,max=10000){const a=parse(v);if(!Array.isArray(a)||a.length>max)throw Error("Expected an array of at most "+max+" items");return a}

function round(n,d=4){return Number(n.toFixed(d))}

function own(o,k){return Object.prototype.hasOwnProperty.call(o,k)}

function diff(a,b,path="",out=[],depth=0){if(depth>40||out.length>2000)throw Error("Diff too complex");if(Object.is(a,b))return out;if(a&&b&&typeof a==="object"&&typeof b==="object"&&Array.isArray(a)===Array.isArray(b)){for(const k of new Set([...Object.keys(a),...Object.keys(b)])){const p=path+"/"+k.replaceAll("~","~0").replaceAll("/","~1");if(!own(b,k))out.push({path:p,change:"removed",before:a[k]});else if(!own(a,k))out.push({path:p,change:"added",after:b[k]});else diff(a[k],b[k],p,out,depth+1)}}else out.push({path:path||"/",change:"changed",before:a,after:b});return out}

function hash(s){let h=2166136261;for(const c of String(s)){h=Math.imul(h^c.charCodeAt(0),16777619)}return h>>>0}

function ips(s){const a=String(s).split(".");if(a.length!==4||a.some(x=>!/^\d{1,3}$/.test(x)||Number(x)>255))throw Error("Expected IPv4 address");return a.reduce((v,x)=>v*256+Number(x),0)}

function ipstr(n){return [24,16,8,0].map(k=>(Math.floor(n/2**k)%256)).join(".")}

function queueSim({arrival,service,steps,initial=0}){let q=num(initial),rows=[],peak=q,dropped=0;const a=num(arrival),s=num(service),t=integer(steps,1,1000);for(let i=1;i<=t;i++){let before=q+a,done=Math.min(before,s);q=before-done;peak=Math.max(q,peak);rows.push({step:i,arrivals:a,completed:round(done),backlog:round(q)})}return {finalBacklog:round(q),peakBacklog:round(peak),stable:a<=s,timeline:rows}}

function methods(spec){const rows=[];for(const [path,item] of Object.entries(spec.paths||{})){for(const [method,op] of Object.entries(item||{})){if(["get","put","post","delete","options","head","patch","trace"].includes(method)&&op&&typeof op==="object")rows.push({path,method,op,parameters:[...(item.parameters||[]),...(op.parameters||[])]})}}return rows}

function apiDiff(a,b){let changes=[],unresolved=0;const aa=methods(a),bb=methods(b),after=new Map(bb.map(x=>[x.method+" "+x.path,x]));for(const x of aa){const k=x.method+" "+x.path,y=after.get(k);if(!y){changes.push({operation:k,severity:"breaking",reason:"Operation removed"});continue}
const index=(list)=>new Map(list.filter(p=>p&&!p.$ref&&p.name&&p.in).map(p=>[p.in+":"+p.name,p]));unresolved+=x.parameters.filter(p=>p.$ref).length+y.parameters.filter(p=>p.$ref).length;
const old=index(x.parameters),next=index(y.parameters);for(const [key,p] of next){const q=old.get(key);if(p.required&&!q?.required)changes.push({operation:k,severity:"breaking",reason:"Newly required parameter: "+key});if(q?.schema?.type&&p.schema?.type&&q.schema.type!==p.schema.type)changes.push({operation:k,severity:"review",reason:"Parameter type changed: "+key});}
for(const key of old.keys())if(!next.has(key))changes.push({operation:k,severity:"review",reason:"Parameter removed: "+key});
if(y.op.requestBody?.required&&!x.op.requestBody?.required)changes.push({operation:k,severity:"breaking",reason:"Request body newly required"});
for(const code of Object.keys(x.op.responses||{}))if(!own(y.op.responses||{},code))changes.push({operation:k,severity:"review",reason:"Response status removed: "+code});
for(const c of diff(x.op.requestBody?.content||{},y.op.requestBody?.content||{}).slice(0,100))changes.push({operation:k,severity:"review",reason:"Request content changed: "+c.path});
for(const c of diff(x.op.responses||{},y.op.responses||{}).slice(0,100))changes.push({operation:k,severity:"review",reason:"Response definition changed: "+c.path});
}
return {checkedOperations:aa.length,breaking:changes.filter(x=>x.severity==="breaking").length,review:changes.filter(x=>x.severity==="review").length,unresolvedParameterRefs:unresolved,changes,coverage:"Structural JSON comparison only; unresolved references, schema semantics, auth, and behavioral changes require independent review."}}

export const catalog = [
  {
    "id": "api-compatibility",
    "title": "OpenAPI Breaking Change Detector",
    "category": "Verify",
    "description": "Compare two JSON OpenAPI documents for removed operations and newly required inputs.",
    "fields": [
      {
        "key": "before",
        "label": "Old OpenAPI JSON",
        "value": "{\n  \"openapi\": \"3.0.3\",\n  \"paths\": {\n    \"/users\": {\n      \"get\": {\n        \"parameters\": [\n          {\n            \"in\": \"query\",\n            \"name\": \"page\",\n            \"required\": false,\n            \"schema\": {\n              \"type\": \"integer\"\n            }\n          }\n        ],\n        \"responses\": {\n          \"200\": {\n            \"description\": \"OK\"\n          }\n        }\n      }\n    }\n  }\n}",
        "kind": "json"
      },
      {
        "key": "after",
        "label": "New OpenAPI JSON",
        "value": "{\n  \"openapi\": \"3.0.3\",\n  \"paths\": {\n    \"/users\": {\n      \"get\": {\n        \"parameters\": [\n          {\n            \"in\": \"query\",\n            \"name\": \"page\",\n            \"required\": true,\n            \"schema\": {\n              \"type\": \"integer\"\n            }\n          }\n        ],\n        \"responses\": {\n          \"200\": {\n            \"description\": \"OK\"\n          }\n        }\n      }\n    }\n  }\n}",
        "kind": "json"
      }
    ],
    "notes": "Conservative structural check, not a complete OpenAPI compatibility guarantee. JSON only. Review unresolved references and semantic changes.",
    "status": "working-mvp"
  },
  {
    "id": "openapi-visualizer",
    "title": "OpenAPI Operation Explorer",
    "category": "Inspect",
    "description": "Inspect methods, paths, parameters and response codes from an OpenAPI JSON document.",
    "fields": [
      {
        "key": "spec",
        "label": "OpenAPI JSON",
        "value": "{\n  \"openapi\": \"3.0.3\",\n  \"paths\": {\n    \"/users\": {\n      \"get\": {\n        \"parameters\": [\n          {\n            \"in\": \"query\",\n            \"name\": \"page\",\n            \"required\": false,\n            \"schema\": {\n              \"type\": \"integer\"\n            }\n          }\n        ],\n        \"responses\": {\n          \"200\": {\n            \"description\": \"OK\"\n          }\n        }\n      }\n    }\n  }\n}",
        "kind": "json"
      }
    ],
    "notes": "Does not execute API calls or resolve references.",
    "status": "working-mvp"
  },
  {
    "id": "database-schema-diff",
    "title": "Database Schema Diff",
    "category": "Verify",
    "description": "Compare two database schema snapshots as JSON and inspect changed paths.",
    "fields": [
      {
        "key": "before",
        "label": "Old schema",
        "value": "{\n  \"users\": {\n    \"id\": \"int\",\n    \"name\": \"text\"\n  }\n}",
        "kind": "json"
      },
      {
        "key": "after",
        "label": "New schema",
        "value": "{\n  \"users\": {\n    \"id\": \"bigint\",\n    \"email\": \"text\"\n  }\n}",
        "kind": "json"
      }
    ],
    "notes": "Structural snapshot comparison, not a migration safety proof.",
    "status": "working-mvp"
  },
  {
    "id": "json-visualizer",
    "title": "Interactive JSON Explorer",
    "category": "Inspect",
    "description": "Explore JSON structure, value types, paths and nesting.",
    "fields": [
      {
        "key": "input",
        "label": "JSON",
        "value": "{\n  \"user\": {\n    \"id\": 42,\n    \"roles\": [\n      \"admin\",\n      \"reader\"\n    ]\n  },\n  \"active\": true\n}",
        "kind": "json"
      }
    ],
    "notes": "Paths use JSON Pointer escaping. Runs entirely in your browser.",
    "status": "working-mvp"
  },
  {
    "id": "json-diff",
    "title": "JSON Diff",
    "category": "Verify",
    "description": "Find exact additions, removals and value changes between JSON inputs.",
    "fields": [
      {
        "key": "before",
        "label": "Before",
        "value": "{\n  \"a\": 1,\n  \"b\": [\n    2,\n    3\n  ]\n}",
        "kind": "json"
      },
      {
        "key": "after",
        "label": "After",
        "value": "{\n  \"a\": 2,\n  \"b\": [\n    2\n  ],\n  \"c\": true\n}",
        "kind": "json"
      }
    ],
    "notes": "Arrays are compared by index, not by identity.",
    "status": "working-mvp"
  },
  {
    "id": "cron-explainer",
    "title": "Cron Expression Playground",
    "category": "Calculate",
    "description": "Enumerate upcoming UTC execution times for standard five-field cron expressions.",
    "fields": [
      {
        "key": "expression",
        "label": "Cron expression",
        "value": "*/15 9-17 * * 1-5",
        "kind": "text"
      },
      {
        "key": "start",
        "label": "Start UTC (ISO 8601)",
        "value": "2026-12-14T08:00:00Z",
        "kind": "text"
      },
      {
        "key": "count",
        "label": "Occurrences",
        "value": 10,
        "kind": "number"
      }
    ],
    "notes": "UTC only. Numeric five-field cron; no seconds, names, L/W/# or time-zone/DST support. Day matching follows conventional Vixie-style wildcard/OR behavior.",
    "status": "working-mvp"
  },
  {
    "id": "regex-playground",
    "title": "Regex Playground",
    "category": "Inspect",
    "description": "Test JavaScript regular expressions, matches, groups and offsets.",
    "fields": [
      {
        "key": "pattern",
        "label": "Pattern",
        "value": "\\b(\\w+)@([\\w.]+)\\b",
        "kind": "text"
      },
      {
        "key": "flags",
        "label": "Flags",
        "value": "gi",
        "kind": "text"
      },
      {
        "key": "input",
        "label": "Test text",
        "value": "Email alice@example.com or bob@lumi.dev.",
        "kind": "textarea"
      }
    ],
    "notes": "JavaScript regex semantics. Worker timeout protects the UI from pathological expressions.",
    "status": "working-mvp"
  },
  {
    "id": "jwt-decoder",
    "title": "JWT Decoder",
    "category": "Inspect",
    "description": "Decode a JWT header and claims locally without uploading tokens.",
    "fields": [
      {
        "key": "token",
        "label": "JWT",
        "value": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkZW1vIn0.c2ln",
        "kind": "text"
      }
    ],
    "notes": "No signature or claims validation. Never share real tokens.",
    "status": "working-mvp"
  },
  {
    "id": "jwt-verifier",
    "title": "JWT HS256 Signature Verifier",
    "category": "Verify",
    "description": "Verify an HS256 JWT signature locally with a caller-provided shared secret.",
    "fields": [
      {
        "key": "token",
        "label": "JWT",
        "value": "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkZW1vIn0.c2ln",
        "kind": "text"
      },
      {
        "key": "secret",
        "label": "Shared secret",
        "value": "example",
        "kind": "secret"
      }
    ],
    "notes": "HS256 only; no claims validation. Secrets are never placed in URLs or storage.",
    "status": "working-mvp"
  },
  {
    "id": "cidr-calculator",
    "title": "IPv4 CIDR Calculator",
    "category": "Calculate",
    "description": "Calculate subnet mask, network, broadcast and address capacity.",
    "fields": [
      {
        "key": "cidr",
        "label": "IPv4 CIDR",
        "value": "192.168.10.23/24",
        "kind": "text"
      }
    ],
    "notes": "IPv4 only; /31 and /32 are treated as point-to-point/host routes.",
    "status": "working-mvp"
  },
  {
    "id": "slo-error-budget",
    "title": "SLO & Error Budget Calculator",
    "category": "Calculate",
    "description": "Convert availability targets into allowed downtime and failed requests.",
    "fields": [
      {
        "key": "slo",
        "label": "Availability SLO (%)",
        "value": 99.9,
        "kind": "number"
      },
      {
        "key": "days",
        "label": "Window (days)",
        "value": 30,
        "kind": "number"
      },
      {
        "key": "requests",
        "label": "Requests in window",
        "value": 1000000,
        "kind": "number"
      },
      {
        "key": "failed",
        "label": "Observed failed requests",
        "value": 300,
        "kind": "number"
      }
    ],
    "notes": "Time-based and request-based budgets are separate measures; downtime assumes uniform time availability.",
    "status": "working-mvp"
  },
  {
    "id": "llm-cost-calculator",
    "title": "LLM API Cost Calculator",
    "category": "Calculate",
    "description": "Estimate AI inference cost from explicit input, cached input and output token prices.",
    "fields": [
      {
        "key": "input",
        "label": "Uncached input tokens/request",
        "value": 4000,
        "kind": "number"
      },
      {
        "key": "cached",
        "label": "Cached input tokens/request",
        "value": 1000,
        "kind": "number"
      },
      {
        "key": "output",
        "label": "Output tokens/request",
        "value": 800,
        "kind": "number"
      },
      {
        "key": "inputPrice",
        "label": "Input USD / million",
        "value": 2,
        "kind": "number"
      },
      {
        "key": "cachedPrice",
        "label": "Cached USD / million",
        "value": 0.5,
        "kind": "number"
      },
      {
        "key": "outputPrice",
        "label": "Output USD / million",
        "value": 8,
        "kind": "number"
      },
      {
        "key": "requests",
        "label": "Requests / month",
        "value": 100000,
        "kind": "number"
      }
    ],
    "notes": "Prices are editable illustrative inputs, not live provider pricing. Excludes taxes, tool calls, batch discounts and other charges.",
    "status": "working-mvp"
  },
  {
    "id": "local-llm-hardware",
    "title": "Local LLM Hardware Calculator",
    "category": "Calculate",
    "description": "Estimate model weight and KV-cache memory requirements from architecture assumptions.",
    "fields": [
      {
        "key": "params",
        "label": "Parameters (billions)",
        "value": 8,
        "kind": "number"
      },
      {
        "key": "bits",
        "label": "Weight bits per parameter",
        "value": 4,
        "kind": "number"
      },
      {
        "key": "layers",
        "label": "Transformer layers",
        "value": 32,
        "kind": "number"
      },
      {
        "key": "kvHeads",
        "label": "KV heads",
        "value": 8,
        "kind": "number"
      },
      {
        "key": "headDim",
        "label": "Head dimension",
        "value": 128,
        "kind": "number"
      },
      {
        "key": "context",
        "label": "Context tokens",
        "value": 8192,
        "kind": "number"
      },
      {
        "key": "batch",
        "label": "Batch size",
        "value": 1,
        "kind": "number"
      },
      {
        "key": "kvBits",
        "label": "KV cache bits",
        "value": 16,
        "kind": "number"
      },
      {
        "key": "overhead",
        "label": "Runtime overhead (%)",
        "value": 20,
        "kind": "number"
      },
      {
        "key": "available",
        "label": "Available memory (GiB)",
        "value": 16,
        "kind": "number"
      }
    ],
    "notes": "Approximation for standard decoder attention; excludes architecture-specific buffers, quantization metadata and OS reservations. Not a performance benchmark.",
    "status": "working-mvp"
  },
  {
    "id": "token-estimator",
    "title": "Multi-model Token Estimator",
    "category": "Calculate",
    "description": "Estimate token count using editable bytes-per-token ratios.",
    "fields": [
      {
        "key": "text",
        "label": "Text",
        "value": "Explain backpressure in a distributed system.",
        "kind": "textarea"
      },
      {
        "key": "ratios",
        "label": "Model assumptions (UTF-8 bytes/token)",
        "value": "[\n  {\n    \"model\": \"Example A\",\n    \"bytesPerToken\": 4\n  },\n  {\n    \"model\": \"Example B\",\n    \"bytesPerToken\": 3\n  }\n]",
        "kind": "json"
      }
    ],
    "notes": "Estimates only. Exact provider tokenization is not implemented; ratios are illustrative.",
    "status": "working-mvp"
  },
  {
    "id": "context-window",
    "title": "Context Window Calculator",
    "category": "Calculate",
    "description": "Estimate remaining context capacity after prompt, history, tools and output reservation.",
    "fields": [
      {
        "key": "window",
        "label": "Context window tokens",
        "value": 128000,
        "kind": "number"
      },
      {
        "key": "system",
        "label": "System prompt",
        "value": 2000,
        "kind": "number"
      },
      {
        "key": "history",
        "label": "Conversation history",
        "value": 18000,
        "kind": "number"
      },
      {
        "key": "tools",
        "label": "Tool definitions/results",
        "value": 15000,
        "kind": "number"
      },
      {
        "key": "input",
        "label": "New input",
        "value": 10000,
        "kind": "number"
      },
      {
        "key": "output",
        "label": "Reserved output",
        "value": 8192,
        "kind": "number"
      }
    ],
    "notes": "Use model-specific token counts and context limits.",
    "status": "working-mvp"
  },
  {
    "id": "agent-cost-simulator",
    "title": "AI Agent Cost Simulator",
    "category": "Calculate",
    "description": "Estimate expected costs of a branching agent workflow with bounded rounds.",
    "fields": [
      {
        "key": "calls",
        "label": "Initial calls/task",
        "value": 3,
        "kind": "number"
      },
      {
        "key": "branch",
        "label": "Expected child calls per call",
        "value": 0.7,
        "kind": "number"
      },
      {
        "key": "rounds",
        "label": "Maximum additional rounds",
        "value": 5,
        "kind": "number"
      },
      {
        "key": "cost",
        "label": "USD per call",
        "value": 0.015,
        "kind": "number"
      },
      {
        "key": "tasks",
        "label": "Tasks / month",
        "value": 10000,
        "kind": "number"
      }
    ],
    "notes": "Expected-value branching model, not a bound on individual runs. Input assumptions are not live telemetry.",
    "status": "working-mvp"
  },
  {
    "id": "benchmark-explorer",
    "title": "AI Model Benchmark Explorer",
    "category": "Benchmark",
    "description": "Compare your own imported model measurements by score, latency and cost.",
    "fields": [
      {
        "key": "results",
        "label": "Measured benchmark records",
        "value": "[\n  {\n    \"model\": \"Example A\",\n    \"score\": 0.82,\n    \"latencyMs\": 540,\n    \"costUSD\": 0.012\n  },\n  {\n    \"model\": \"Example B\",\n    \"score\": 0.76,\n    \"latencyMs\": 310,\n    \"costUSD\": 0.005\n  }\n]",
        "kind": "json"
      }
    ],
    "notes": "No live benchmark claims. Compare only equivalent tasks, test conditions and scoring methods.",
    "status": "working-mvp"
  },
  {
    "id": "agent-trace-viewer",
    "title": "AI Agent Trace Viewer",
    "category": "Inspect",
    "description": "Inspect imported spans for timing, errors and missing parents.",
    "fields": [
      {
        "key": "spans",
        "label": "Spans (milliseconds)",
        "value": "[\n  {\n    \"id\": \"root\",\n    \"name\": \"agent\",\n    \"start\": 0,\n    \"end\": 1200\n  },\n  {\n    \"id\": \"tool\",\n    \"parentId\": \"root\",\n    \"name\": \"search\",\n    \"start\": 100,\n    \"end\": 700\n  },\n  {\n    \"id\": \"model\",\n    \"parentId\": \"root\",\n    \"name\": \"model\",\n    \"start\": 700,\n    \"end\": 1200,\n    \"status\": \"error\"\n  }\n]",
        "kind": "json"
      }
    ],
    "notes": "Flat span JSON format; not a full OTLP parser, distributed clock correction or critical path analysis.",
    "status": "working-mvp"
  },
  {
    "id": "system-design-calculator",
    "title": "System Design Capacity Calculator",
    "category": "Calculate",
    "description": "Estimate request concurrency, storage and bandwidth from workload assumptions.",
    "fields": [
      {
        "key": "rps",
        "label": "Average requests/second",
        "value": 1000,
        "kind": "number"
      },
      {
        "key": "peak",
        "label": "Peak multiplier",
        "value": 4,
        "kind": "number"
      },
      {
        "key": "latency",
        "label": "Mean latency (ms)",
        "value": 100,
        "kind": "number"
      },
      {
        "key": "bytes",
        "label": "Response bytes",
        "value": 2048,
        "kind": "number"
      },
      {
        "key": "writes",
        "label": "Writes / second",
        "value": 100,
        "kind": "number"
      },
      {
        "key": "record",
        "label": "Bytes / stored record",
        "value": 1024,
        "kind": "number"
      },
      {
        "key": "retention",
        "label": "Retention days",
        "value": 30,
        "kind": "number"
      },
      {
        "key": "replication",
        "label": "Storage replication factor",
        "value": 3,
        "kind": "number"
      }
    ],
    "notes": "Little's Law assumes a stable system; storage excludes indexes, compression and metadata.",
    "status": "working-mvp"
  },
  {
    "id": "kafka-calculator",
    "title": "Kafka Partition Calculator",
    "category": "Calculate",
    "description": "Estimate minimum partitions from ingest, consume throughput and desired parallelism.",
    "fields": [
      {
        "key": "ingest",
        "label": "Ingest MB/s",
        "value": 100,
        "kind": "number"
      },
      {
        "key": "produce",
        "label": "Producer capacity MB/s/partition",
        "value": 10,
        "kind": "number"
      },
      {
        "key": "consume",
        "label": "Consumer capacity MB/s/partition",
        "value": 5,
        "kind": "number"
      },
      {
        "key": "parallelism",
        "label": "Desired consumers",
        "value": 12,
        "kind": "number"
      },
      {
        "key": "replicas",
        "label": "Replication factor",
        "value": 3,
        "kind": "number"
      },
      {
        "key": "days",
        "label": "Retention days",
        "value": 7,
        "kind": "number"
      }
    ],
    "notes": "Input throughput must come from workload-specific benchmarks; no broker sizing guarantee.",
    "status": "working-mvp"
  },
  {
    "id": "queue-simulator",
    "title": "Queue Backlog Simulator",
    "category": "Simulate",
    "description": "Observe deterministic backlog growth under arrival and processing rates.",
    "fields": [
      {
        "key": "arrival",
        "label": "Arrivals / step",
        "value": 120,
        "kind": "number"
      },
      {
        "key": "service",
        "label": "Processing capacity / step",
        "value": 100,
        "kind": "number"
      },
      {
        "key": "steps",
        "label": "Steps",
        "value": 30,
        "kind": "number"
      },
      {
        "key": "initial",
        "label": "Initial backlog",
        "value": 0,
        "kind": "number"
      }
    ],
    "notes": "Fluid queue model; fractional work is allowed. No stochastic arrival process or scheduling effects.",
    "status": "working-mvp"
  },
  {
    "id": "retry-simulator",
    "title": "Retry Amplification Simulator",
    "category": "Simulate",
    "description": "Estimate retry amplification and success probability with independent attempt failures.",
    "fields": [
      {
        "key": "requests",
        "label": "Original requests",
        "value": 10000,
        "kind": "number"
      },
      {
        "key": "failure",
        "label": "Failure probability (%)",
        "value": 30,
        "kind": "number"
      },
      {
        "key": "retries",
        "label": "Maximum retries",
        "value": 3,
        "kind": "number"
      },
      {
        "key": "capacity",
        "label": "Attempt capacity per interval",
        "value": 12000,
        "kind": "number"
      }
    ],
    "notes": "Assumes constant independent failure probability; real overload may increase failures and cause feedback loops.",
    "status": "working-mvp"
  },
  {
    "id": "distributed-system-simulator",
    "title": "Distributed System Simulator",
    "category": "Simulate",
    "description": "Explore cache misses, retries and downstream capacity under a workload.",
    "fields": [
      {
        "key": "rps",
        "label": "Incoming requests / second",
        "value": 1000,
        "kind": "number"
      },
      {
        "key": "hit",
        "label": "Cache hit rate (%)",
        "value": 80,
        "kind": "number"
      },
      {
        "key": "failure",
        "label": "Downstream failure probability (%)",
        "value": 20,
        "kind": "number"
      },
      {
        "key": "retries",
        "label": "Maximum retries",
        "value": 2,
        "kind": "number"
      },
      {
        "key": "capacity",
        "label": "Downstream attempt capacity / second",
        "value": 200,
        "kind": "number"
      },
      {
        "key": "steps",
        "label": "Seconds",
        "value": 30,
        "kind": "number"
      }
    ],
    "notes": "Expected-rate fluid model, not a real production load test. Does not simulate feedback, network timing or failure correlation.",
    "status": "working-mvp"
  },
  {
    "id": "circuit-breaker",
    "title": "Circuit Breaker Simulator",
    "category": "Simulate",
    "description": "Replay a sequence of successes and failures through a simple circuit breaker.",
    "fields": [
      {
        "key": "outcomes",
        "label": "Attempt outcomes (true=success)",
        "value": "[\n  true,\n  false,\n  false,\n  false,\n  true,\n  true,\n  false,\n  true,\n  true,\n  true\n]",
        "kind": "json"
      },
      {
        "key": "threshold",
        "label": "Consecutive failures to open",
        "value": 3,
        "kind": "number"
      },
      {
        "key": "cooldown",
        "label": "Blocked request steps before probe",
        "value": 2,
        "kind": "number"
      }
    ],
    "notes": "One sequential half-open probe, cooldown measured in request steps, not elapsed time.",
    "status": "working-mvp"
  },
  {
    "id": "rate-limiter",
    "title": "Token Bucket Rate Limiting Simulator",
    "category": "Simulate",
    "description": "Replay arrival counts against a token bucket with refill and burst capacity.",
    "fields": [
      {
        "key": "arrivals",
        "label": "Requests per time step",
        "value": "[\n  10,\n  2,\n  8,\n  1,\n  20,\n  0,\n  5\n]",
        "kind": "json"
      },
      {
        "key": "capacity",
        "label": "Bucket capacity",
        "value": 10,
        "kind": "number"
      },
      {
        "key": "refill",
        "label": "Tokens added per step",
        "value": 3,
        "kind": "number"
      }
    ],
    "notes": "Discrete token refill before each step after the first. No concurrency model.",
    "status": "working-mvp"
  },
  {
    "id": "cache-simulator",
    "title": "LRU Cache Simulator",
    "category": "Simulate",
    "description": "Replay a key-access sequence and measure LRU hits and evictions.",
    "fields": [
      {
        "key": "keys",
        "label": "Keys",
        "value": "[\n  \"a\",\n  \"b\",\n  \"c\",\n  \"a\",\n  \"d\",\n  \"b\",\n  \"a\",\n  \"e\",\n  \"a\"\n]",
        "kind": "json"
      },
      {
        "key": "capacity",
        "label": "Cache capacity (entries)",
        "value": 3,
        "kind": "number"
      }
    ],
    "notes": "Entry-count LRU without TTL, byte capacity, warm start or distributed consistency.",
    "status": "working-mvp"
  },
  {
    "id": "load-balancer",
    "title": "Load Balancing Simulator",
    "category": "Simulate",
    "description": "Compare round-robin and least-assigned routing for a list of request costs.",
    "fields": [
      {
        "key": "costs",
        "label": "Request costs",
        "value": "[\n  9,\n  1,\n  3,\n  8,\n  4,\n  2,\n  7,\n  5\n]",
        "kind": "json"
      },
      {
        "key": "servers",
        "label": "Servers",
        "value": 3,
        "kind": "number"
      }
    ],
    "notes": "Static accumulated-work comparison, not time-based least-connections or production latency simulation.",
    "status": "working-mvp"
  },
  {
    "id": "consistent-hashing",
    "title": "Consistent Hashing Visualizer",
    "category": "Simulate",
    "description": "Measure key remapping when adding or removing a node on a deterministic hash ring.",
    "fields": [
      {
        "key": "before",
        "label": "Initial nodes",
        "value": 4,
        "kind": "number"
      },
      {
        "key": "after",
        "label": "New nodes",
        "value": 5,
        "kind": "number"
      },
      {
        "key": "vnodes",
        "label": "Virtual nodes per server",
        "value": 100,
        "kind": "number"
      },
      {
        "key": "keys",
        "label": "Number of sample keys",
        "value": 10000,
        "kind": "number"
      }
    ],
    "notes": "Illustrative FNV-1a hash, not cryptographic or a production ring benchmark.",
    "status": "working-mvp"
  },
  {
    "id": "crdt-playground",
    "title": "CRDT G-Counter Playground",
    "category": "Simulate",
    "description": "Merge independently updated grow-only counters and verify convergence.",
    "fields": [
      {
        "key": "a",
        "label": "Replica A state",
        "value": "{\n  \"a\": 3,\n  \"b\": 1\n}",
        "kind": "json"
      },
      {
        "key": "b",
        "label": "Replica B state",
        "value": "{\n  \"a\": 2,\n  \"b\": 5,\n  \"c\": 4\n}",
        "kind": "json"
      }
    ],
    "notes": "G-counter only: values are nonnegative per-replica counts, merged by componentwise maximum.",
    "status": "working-mvp"
  },
  {
    "id": "kubernetes-resource-calculator",
    "title": "Kubernetes Resource Calculator",
    "category": "Calculate",
    "description": "Estimate requested cluster CPU and memory capacity with reservation and failure headroom.",
    "fields": [
      {
        "key": "pods",
        "label": "Pod replicas",
        "value": 60,
        "kind": "number"
      },
      {
        "key": "cpu",
        "label": "CPU request (millicores/pod)",
        "value": 250,
        "kind": "number"
      },
      {
        "key": "memory",
        "label": "Memory request (MiB/pod)",
        "value": 512,
        "kind": "number"
      },
      {
        "key": "nodeCPU",
        "label": "Allocatable CPU (millicores/node)",
        "value": 4000,
        "kind": "number"
      },
      {
        "key": "nodeMemory",
        "label": "Allocatable memory (MiB/node)",
        "value": 8192,
        "kind": "number"
      },
      {
        "key": "headroom",
        "label": "Unused headroom (%)",
        "value": 20,
        "kind": "number"
      },
      {
        "key": "failure",
        "label": "Spare nodes",
        "value": 1,
        "kind": "number"
      }
    ],
    "notes": "Homogeneous nodes and identical pods; ignores affinity, topology, daemonsets and other scheduling constraints.",
    "status": "working-mvp"
  },
  {
    "id": "contrast-checker",
    "title": "WCAG Contrast Checker",
    "category": "Verify",
    "description": "Calculate WCAG contrast ratio for two opaque sRGB colors.",
    "fields": [
      {
        "key": "foreground",
        "label": "Foreground hex",
        "value": "#111827",
        "kind": "text"
      },
      {
        "key": "background",
        "label": "Background hex",
        "value": "#ffffff",
        "kind": "text"
      }
    ],
    "notes": "WCAG 2 contrast formula for opaque colors; not a complete accessibility audit.",
    "status": "working-mvp"
  },
  {
    "id": "timestamp-converter",
    "title": "Timestamp Converter",
    "category": "Calculate",
    "description": "Convert an explicitly selected Unix timestamp unit to UTC ISO time.",
    "fields": [
      {
        "key": "timestamp",
        "label": "Unix timestamp",
        "value": 1797177600,
        "kind": "number"
      },
      {
        "key": "unit",
        "label": "Unit: seconds or milliseconds",
        "value": "seconds",
        "kind": "text"
      }
    ],
    "notes": "UTC only; input unit must be explicit.",
    "status": "working-mvp"
  },
  {
    "id": "unicode-inspector",
    "title": "Unicode Inspector",
    "category": "Inspect",
    "description": "Inspect Unicode code points, UTF-8 bytes and normalization.",
    "fields": [
      {
        "key": "text",
        "label": "Text",
        "value": "Việt Nam 👩‍💻 café",
        "kind": "textarea"
      }
    ],
    "notes": "Code points are not necessarily user-perceived grapheme clusters.",
    "status": "working-mvp"
  },
  {
    "id": "text-diff",
    "title": "Line Diff",
    "category": "Inspect",
    "description": "Compare lines of two text blocks using longest common subsequence.",
    "fields": [
      {
        "key": "before",
        "label": "Before",
        "value": "hello\nworld",
        "kind": "textarea"
      },
      {
        "key": "after",
        "label": "After",
        "value": "hello\nLumi\nworld",
        "kind": "textarea"
      }
    ],
    "notes": "Line-based LCS diff; limited to one million comparison cells.",
    "status": "working-mvp"
  },
  {
    "id": "rag-chunking",
    "title": "RAG Chunking Visualizer",
    "category": "Simulate",
    "description": "Explore fixed-length character chunking and overlapping windows.",
    "fields": [
      {
        "key": "text",
        "label": "Text",
        "value": "A small example of retrieval augmented generation. Overlap can preserve context between chunks.",
        "kind": "textarea"
      },
      {
        "key": "size",
        "label": "Characters per chunk",
        "value": 32,
        "kind": "number"
      },
      {
        "key": "overlap",
        "label": "Overlap characters",
        "value": 8,
        "kind": "number"
      }
    ],
    "notes": "Character-based chunks, not tokenizer or semantic chunking. No embedding or network access.",
    "status": "working-mvp"
  },
  {
    "id": "docker-compose-visualizer",
    "title": "Docker Compose Dependency Explorer",
    "category": "Inspect",
    "description": "Inspect services and dependencies from a Compose JSON representation.",
    "fields": [
      {
        "key": "compose",
        "label": "Compose JSON",
        "value": "{\n  \"services\": {\n    \"web\": {\n      \"depends_on\": [\n        \"api\"\n      ]\n    },\n    \"api\": {\n      \"depends_on\": {\n        \"db\": {\n          \"condition\": \"service_healthy\"\n        }\n      }\n    },\n    \"db\": {\n      \"image\": \"postgres:16\"\n    }\n  }\n}",
        "kind": "json"
      }
    ],
    "notes": "JSON representation only; YAML support and graph rendering are planned. Does not validate runtime readiness.",
    "status": "working-mvp"
  }
];
export const engines = {
"api-compatibility": v=>apiDiff(object(v.before),object(v.after)),
"openapi-visualizer": v=>({operations:methods(object(v.spec)).map(x=>({method:x.method.toUpperCase(),path:x.path,parameters:x.parameters.length,responses:Object.keys(x.op.responses||{}).join(", ")}))}),
"database-schema-diff": v=>({changes:diff(object(v.before),object(v.after))}),
"json-visualizer": v=>{const rows=[];function visit(x,p,d){if(d>40||rows.length>=10000)throw Error("JSON too complex");rows.push({path:p,type:x===null?"null":Array.isArray(x)?"array":typeof x,value:x&&typeof x==="object"?Object.keys(x).length+" children":x});if(x&&typeof x==="object")for(const [k,y] of Object.entries(x))visit(y,p+"/"+k.replaceAll("~","~0").replaceAll("/","~1"),d+1)}visit(parse(v.input),"$",0);return {nodes:rows.length,tree:rows}},
"json-diff": v=>({changes:diff(parse(v.before),parse(v.after))}),
"cron-explainer": v=>{function field(s,min,max,dow=false){const set=new Set(),spanMax=dow?6:max,stepMax=spanMax-min+1;for(const item of s.split(",")){const parts=item.split("/");if(parts.length>2)throw Error("Invalid step");if(parts[1]!==undefined&&!/^\d+$/.test(parts[1]))throw Error("Invalid step");const step=parts[1]===undefined?1:integer(parts[1],1,stepMax);const a=parts[0];let lo,hi;if(a==="*"){lo=min;hi=spanMax}else if(/^\d+-\d+$/.test(a)){[lo,hi]=a.split("-").map(Number)}else if(/^\d+$/.test(a)){lo=Number(a);if(parts[1]!==undefined){if(dow&&lo===7)lo=0;hi=spanMax}else hi=lo}else throw Error("Unsupported cron syntax");if(lo<min||hi>max||lo>hi)throw Error("Cron field out of range");for(let i=lo;i<=hi;i+=step)set.add(dow&&i===7?0:i)}return set}const p=String(v.expression??"").trim().split(/\s+/);if(p.length!==5)throw Error("Expected 5 fields");const [m,h,d,mo,w]=[field(p[0],0,59),field(p[1],0,23),field(p[2],1,31),field(p[3],1,12),field(p[4],0,7,true)];const start=String(v.start??"").trim();if(!/Z$/.test(start))throw Error("Use UTC timestamp ending Z");let t=Date.parse(start);if(!Number.isFinite(t))throw Error("Invalid date");t=Math.floor(t/60000)*60000+60000;const count=integer(v.count,1,30),domWild=p[2]==="*",dowWild=p[4]==="*",rows=[];for(let i=0;i<527040&&rows.length<count;i++,t+=60000){const x=new Date(t),dm=d.has(x.getUTCDate()),dw=w.has(x.getUTCDay());const day=domWild?dw:dowWild?dm:dm||dw;if(m.has(x.getUTCMinutes())&&h.has(x.getUTCHours())&&mo.has(x.getUTCMonth()+1)&&day)rows.push({utc:x.toISOString()})}return {occurrences:rows,searchLimit:"366 days",complete:rows.length===count}},
"regex-playground": v=>{const flags=String(v.flags);const re=new RegExp(v.pattern,flags.includes("g")?flags:flags+"g");const input=String(v.input);if(input.length>200000)throw Error("Input too long");const matches=[];for(const m of input.matchAll(re)){matches.push({index:m.index,match:m[0],groups:m.slice(1),named:m.groups||null});if(matches.length>=500)break}return {matches,limit:500}},
"jwt-decoder": v=>{const p=String(v.token).split(".");if(p.length!==3)throw Error("Expected three JWT segments");function dec(s){const x=s.replaceAll("-","+").replaceAll("_","/");return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(x),c=>c.charCodeAt(0))))}return {header:dec(p[0]),claims:dec(p[1]),signatureVerified:false,warning:"Decoded claims are untrusted."}},
"jwt-verifier": async v=>{const p=String(v.token).split(".");if(p.length!==3)throw Error("Expected three JWT segments");const dec=s=>Uint8Array.from(atob(s.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0));const header=JSON.parse(new TextDecoder().decode(dec(p[0])));if(header.alg!=="HS256")throw Error("Only HS256 is supported");if(!v.secret)throw Error("Secret required");const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(v.secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);const valid=await crypto.subtle.verify("HMAC",key,dec(p[2]),new TextEncoder().encode(p[0]+"."+p[1]));return {signatureValid:valid,claimsValidated:false,algorithm:"HS256",warning:"Does not validate expiration, issuer, audience, or authorization."}},
"cidr-calculator": v=>{const parts=v.cidr.split("/");if(parts.length!==2||!/^\d+$/.test(parts[1]))throw Error("Expected address/prefix");const i=ips(parts[0]),p=integer(parts[1],0,32),size=2**(32-p),network=Math.floor(i/size)*size;return {network:ipstr(network),broadcast:ipstr(network+size-1),mask:ipstr(2**32-size),addresses:size,usableHosts:p>=31?size:size-2,firstUsable:ipstr(network+(p>=31?0:1)),lastUsable:ipstr(network+size-(p>=31?1:2))}},
"slo-error-budget": v=>{const s=num(v.slo,0,100),days=num(v.days,0.001,3660),r=integer(v.requests,1,1e12),failed=integer(v.failed,0,r),budget=r*(1-s/100);return {allowedDowntimeMinutes:round(days*1440*(1-s/100)),allowedFailedRequests:Math.floor(budget+1e-9),observedAvailabilityPercent:round(100*(1-failed/r),6),remainingRequestBudget:round(budget-failed),burnMultiple:budget===0?null:round(failed/budget)}},
"llm-cost-calculator": v=>{const c=(num(v.input)*num(v.inputPrice)+num(v.cached)*num(v.cachedPrice)+num(v.output)*num(v.outputPrice))/1e6;return {usdPerRequest:round(c,8),usdPerMonth:round(c*num(v.requests),2),usdPerYear:round(c*num(v.requests)*12,2)}},
"local-llm-hardware": v=>{const w=num(v.params,.001)*1e9*num(v.bits,1,32)/8/2**30;const kv=2*num(v.layers,1,1024)*num(v.kvHeads,1,1024)*num(v.headDim,1,4096)*num(v.context,1,1e7)*num(v.batch,1,1024)*num(v.kvBits,1,32)/8/2**30;const total=(w+kv)*(1+num(v.overhead,0,500)/100);return {weightsGiB:round(w,2),kvCacheGiB:round(kv,2),estimatedTotalGiB:round(total,2),fitsEstimate:total<=num(v.available),headroomGiB:round(num(v.available)-total,2)}},
"token-estimator": v=>{const bytes=new TextEncoder().encode(v.text).length;return {utf8Bytes:bytes,characters:[...v.text].length,estimates:array(v.ratios,100).map(x=>({model:String(x.model),estimatedTokens:Math.ceil(bytes/num(x.bytesPerToken,.1,100))}))}},
"context-window": v=>{const used=["system","history","tools","input","output"].reduce((a,k)=>a+num(v[k]),0),window=num(v.window,1);return {totalReserved:used,remaining:window-used,utilizationPercent:round(100*used/window,2),fits:used<=window}},
"agent-cost-simulator": v=>{let current=num(v.calls),total=0,rows=[];const branch=num(v.branch,0,10);for(let i=0;i<=integer(v.rounds,0,12);i++){total+=current;rows.push({round:i,expectedCalls:round(current,3)});current*=branch}return {expectedCallsPerTask:round(total,3),expectedMonthlyUSD:round(total*num(v.cost)*num(v.tasks),2),rounds:rows}},
"benchmark-explorer": v=>({results:array(v.results,1000).map(x=>({model:String(x.model),score:num(x.score,0,1),latencyMs:num(x.latencyMs),costUSD:num(x.costUSD),scorePerDollar:num(x.costUSD)>0?round(num(x.score,0,1)/num(x.costUSD),2):null})).sort((a,b)=>b.score-a.score),source:"User-provided data; built-in examples are synthetic."}),
"agent-trace-viewer": v=>{const spans=array(v.spans,5000),ids=new Set();for(const s of spans){if(typeof s.id!=="string"||ids.has(s.id))throw Error("Missing or duplicate span ID");ids.add(s.id)}const rows=spans.map(s=>{const start=num(s.start,0),end=num(s.end,start);return {id:s.id,parentId:s.parentId||null,name:String(s.name||s.id),start,end,durationMs:end-start,status:s.status||"unknown",missingParent:!!s.parentId&&!ids.has(s.parentId)}}).sort((a,b)=>a.start-b.start);return {spanCount:rows.length,errorCount:rows.filter(s=>s.status==="error").length,elapsedMs:rows.length?Math.max(...rows.map(s=>s.end))-Math.min(...rows.map(s=>s.start)):0,spans:rows}},
"system-design-calculator": v=>{const r=num(v.rps),peak=r*num(v.peak,1),bytes=num(v.bytes),stored=num(v.writes)*num(v.record)*86400*num(v.retention)*num(v.replication,1);return {peakRps:peak,peakConcurrency:round(peak*num(v.latency)/1000,2),peakEgressMbps:round(peak*bytes*8/1e6,2),dailyEgressGB:round(r*bytes*86400/1e9,2),storedGB:round(stored/1e9,2)}},
"kafka-calculator": v=>{const a=num(v.ingest),p=num(v.produce,.0001),c=num(v.consume,.0001);return {minimumPartitions:Math.max(1,Math.ceil(a/p),Math.ceil(a/c),integer(v.parallelism,1,100000)),retentionTB:round(a*86400*num(v.days)*integer(v.replicas,1,100)/1e6,2),replicatedWriteMBps:round(a*num(v.replicas),2)}},
"queue-simulator": v=>queueSim(v),
"retry-simulator": v=>{const r=num(v.requests),p=num(v.failure,0,100)/100,n=integer(v.retries,0,20),rows=[];let attempts=0;for(let i=0;i<=n;i++){const a=r*p**i;attempts+=a;rows.push({attempt:i+1,expectedRequests:round(a,2)})}return {expectedAttempts:round(attempts,2),amplification:round(attempts/Math.max(r,1),3),expectedFailures:round(r*p**(n+1),2),overCapacity:attempts>num(v.capacity),attemptsByRound:rows}},
"distributed-system-simulator": v=>{const initial=num(v.rps)*(1-num(v.hit,0,100)/100),p=num(v.failure,0,100)/100,n=integer(v.retries,0,20);let mult=0;for(let i=0;i<=n;i++)mult+=p**i;return {uncachedRps:round(initial),expectedDownstreamAttemptsRps:round(initial*mult),expectedTerminalFailuresRps:round(initial*p**(n+1)),...queueSim({arrival:initial*mult,service:v.capacity,steps:v.steps})}},
"circuit-breaker": v=>{const threshold=integer(v.threshold,1,100),cooldown=integer(v.cooldown,0,1000),out=array(v.outcomes,1000);let state="closed",fail=0,remaining=0;const timeline=out.map((ok,i)=>{if(typeof ok!=="boolean")throw Error("Expected boolean outcomes");const before=state;let action;if(state==="open"&&remaining>0){remaining--;action="blocked"}else{if(state==="open")state="half-open";action=ok?"success":"failure";if(ok){state="closed";fail=0}else if(state==="half-open"||++fail>=threshold){state="open";remaining=cooldown}}return {step:i+1,before,action,after:state,consecutiveFailures:fail}});return {timeline,blocked:timeline.filter(x=>x.action==="blocked").length,finalState:state}},
"rate-limiter": v=>{const cap=integer(v.capacity,1,1e9),refill=integer(v.refill,0,1e9);let tokens=cap,total=0;const timeline=array(v.arrivals,1000).map((a,i)=>{const arrivals=integer(a,0,1e9);if(i>0)tokens=Math.min(cap,tokens+refill);const allowed=Math.min(arrivals,tokens);tokens-=allowed;total+=arrivals-allowed;return {step:i+1,arrivals,allowed,rejected:arrivals-allowed,tokens}});return {totalRejected:total,timeline}},
"cache-simulator": v=>{const cap=integer(v.capacity,1,10000),cache=new Map(),keys=array(v.keys,10000);let hits=0;const rows=keys.map((x,i)=>{if(typeof x!=="string")throw Error("Keys must be strings");const hit=cache.has(x);let evicted=null;if(hit){hits++;cache.delete(x)}else if(cache.size>=cap){evicted=cache.keys().next().value;cache.delete(evicted)}cache.set(x,true);return {step:i+1,key:x,hit,evicted,cacheSize:cache.size}});return {hits,misses:keys.length-hits,hitRatePercent:keys.length?round(hits/keys.length*100,2):0,timeline:rows}},
"load-balancer": v=>{const n=integer(v.servers,1,100),costs=array(v.costs,10000).map(x=>num(x));const rr=Array(n).fill(0),least=Array(n).fill(0);costs.forEach((c,i)=>{rr[i%n]+=c;least[least.indexOf(Math.min(...least))]+=c});return {servers:rr.map((x,i)=>({server:i+1,roundRobin:x,leastAssigned:least[i]})),roundRobinPeak:Math.max(...rr),leastAssignedPeak:Math.max(...least)}},
"consistent-hashing": v=>{const a=integer(v.before,1,100),b=integer(v.after,1,100),n=integer(v.vnodes,1,200),k=integer(v.keys,1,20000);function ring(nodes){const r=[];for(let i=0;i<nodes;i++)for(let j=0;j<n;j++)r.push({h:hash("node-"+i+"-"+j),node:i});return r.sort((x,y)=>x.h-y.h||x.node-y.node)}function pick(r,h){let lo=0,hi=r.length;while(lo<hi){const m=(lo+hi)>>1;if(r[m].h<h)lo=m+1;else hi=m}return r[lo%r.length].node}const x=ring(a),y=ring(b),counts=Array(b).fill(0);let remap=0;for(let i=0;i<k;i++){const h=hash("key-"+hash("sample-"+i)),p=pick(x,h),q=pick(y,h);counts[q]++;if(p!==q)remap++}return {remapped:remap,remappedPercent:round(100*remap/k,2),distribution:counts.map((keys,node)=>({node,keys}))}},
"crdt-playground": v=>{const a=object(v.a),b=object(v.b);const merge=(x,y)=>Object.fromEntries([...new Set([...Object.keys(x),...Object.keys(y)])].sort().map(k=>[k,Math.max(integer(own(x,k)?x[k]:0,0,1e12),integer(own(y,k)?y[k]:0,0,1e12))]));const ab=merge(a,b),ba=merge(b,a);return {merged:ab,value:Object.values(ab).reduce((x,y)=>x+y,0),commutative:JSON.stringify(ab)===JSON.stringify(ba),idempotent:JSON.stringify(ab)===JSON.stringify(merge(ab,ab))}},
"kubernetes-resource-calculator": v=>{const pods=integer(v.pods,0,1e7),factor=1-num(v.headroom,0,99)/100,cpu=num(v.cpu,1),memory=num(v.memory,1),slots=Math.floor(Math.min(num(v.nodeCPU,1)*factor/cpu,num(v.nodeMemory,1)*factor/memory));return {totalCPUcores:round(pods*cpu/1000),totalMemoryGiB:round(pods*memory/1024),estimatedPodsPerNode:slots,estimatedNodes:slots?Math.ceil(pods/slots)+integer(v.failure,0,1000):null,unschedulable:slots===0}},
"contrast-checker": v=>{function lum(s){if(!/^#[0-9a-f]{6}$/i.test(s))throw Error("Use #RRGGBB");const c=[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]}const a=lum(v.foreground),b=lum(v.background),r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);return {ratio:round(r,4),aaNormal:r>=4.5,aaLarge:r>=3,aaaNormal:r>=7,aaaLarge:r>=4.5}},
"timestamp-converter": v=>{if(!["seconds","milliseconds"].includes(v.unit))throw Error("Use seconds or milliseconds");const n=Number(v.timestamp);if(v.timestamp===""||!Number.isFinite(n))throw Error("Invalid timestamp");const ms=n*(v.unit==="seconds"?1000:1),d=new Date(ms);if(!Number.isFinite(d.getTime()))throw Error("Out of date range");return {isoUTC:d.toISOString(),epochSeconds:ms/1000,epochMilliseconds:ms}},
"unicode-inspector": v=>{const s=String(v.text),chars=[...s];if(chars.length>20000)throw Error("Text too long");return {codePoints:chars.length,utf16Units:s.length,utf8Bytes:new TextEncoder().encode(s).length,nfc:s.normalize("NFC"),nfd:s.normalize("NFD"),characters:chars.map(c=>({character:c,codePoint:"U+"+c.codePointAt(0).toString(16).toUpperCase().padStart(4,"0"),utf8:[...new TextEncoder().encode(c)].map(x=>x.toString(16).padStart(2,"0")).join(" ")}))}},
"text-diff": v=>{const a=String(v.before).split("\n"),b=String(v.after).split("\n");if(a.length*b.length>1000000||a.length+b.length>20000)throw Error("Line diff input too large");const t=Array.from({length:a.length+1},()=>new Uint32Array(b.length+1));for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)t[i][j]=a[i]===b[j]?1+t[i+1][j+1]:Math.max(t[i+1][j],t[i][j+1]);const rows=[];let i=0,j=0;while(i<a.length||j<b.length){if(i<a.length&&j<b.length&&a[i]===b[j]){rows.push({change:"same",line:a[i++]});j++}else if(j<b.length&&(i===a.length||t[i][j+1]>=t[i+1][j]))rows.push({change:"added",line:b[j++]});else rows.push({change:"removed",line:a[i++]})}return {lines:rows}},
"rag-chunking": v=>{const text=[...String(v.text)],size=integer(v.size,1,100000),overlap=integer(v.overlap,0,size-1);if(text.length>100000)throw Error("Text too large");const rows=[];for(let i=0;i<text.length;i+=size-overlap){if(rows.length>=5000)throw Error("Too many chunks");const end=Math.min(i+size,text.length);rows.push({index:rows.length,start:i,end,text:text.slice(i,end).join("")});if(end===text.length)break}return {chunks:rows,chunkCount:rows.length,duplicatedCharacters:rows.reduce((a,x)=>a+x.end-x.start,0)-text.length}},
"docker-compose-visualizer": v=>{const s=object(v.compose).services;if(!s||typeof s!=="object")throw Error("Missing services");const rows=Object.entries(s).map(([service,x])=>{const deps=Array.isArray(x.depends_on)?x.depends_on:Object.keys(x.depends_on||{});return {service,image:x.image||null,dependsOn:deps,missing:deps.filter(d=>!own(s,d))}});return {services:rows}}
};
export async function runTool(id,input){ if(!Object.prototype.hasOwnProperty.call(engines,id)) throw Error('Unknown tool'); return await engines[id](input); }
