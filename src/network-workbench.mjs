function record(x){return x!==null&&typeof x==="object"&&!Array.isArray(x)}

function measurement(x,max=1e12){return typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=max?x:null}

function round(x){return Number(x.toFixed(3))}

function origin(raw){if(typeof raw!=="string"||raw.length>16000)return "Unknown";const m=/^(https?):\/\/([^/?#\s\\]+)/i.exec(raw);if(!m)return "Unknown";let h=m[2].split("@").at(-1).toLowerCase();if(h.length>260||!/^(?:[a-z0-9.-]+|\[[0-9a-f:.]+\])(?::\d{1,5})?$/.test(h))return "Unknown";const scheme=m[1].toLowerCase();if(scheme==="https"&&h.endsWith(":443"))h=h.slice(0,-4);if(scheme==="http"&&h.endsWith(":80"))h=h.slice(0,-3);return scheme+"://"+h}

function stats(v){if(!v.length)return {samples:0,p50:null,p95:null,max:null,mean:null,sum:null};const s=[...v].sort((a,b)=>a-b),sum=s.reduce((a,b)=>a+b,0);return {samples:s.length,p50:round(s[Math.ceil(s.length*.5)-1]),p95:round(s[Math.ceil(s.length*.95)-1]),max:round(s.at(-1)),mean:round(sum/s.length),sum:round(sum)}}

function analyzeHar(input){
 if(typeof input==="string"){if(input.length>1e6)throw Error("HAR exceeds 1 MB");input=JSON.parse(input.replace(/^\uFEFF/,""))}
 if(!record(input)||!record(input.log)||!Array.isArray(input.log.entries)||input.log.entries.length>5000)throw Error("Expected HAR log.entries with at most 5,000 entries");
 const rows=[],durations=[],sizes=[],events=[],groups=new Map(),codes={"1xx":0,"2xx":0,"3xx":0,"4xx":0,"5xx":0,"status 0":0,unknown:0},phases=Object.fromEntries(["blocked","dns","connect","ssl","send","wait","receive"].map(k=>[k,[]]));let excluded=0,first=Infinity,last=-Infinity,intervalSamples=0;
 for(const [i,e] of input.log.entries.entries()){
  if(!record(e)||!record(e.request)||!record(e.response)){excluded++;continue}
  const t=measurement(e.time,864000000),s=e.response.status,status=Number.isInteger(s)&&(s===0||s>=100&&s<=599)?s:null,host=origin(e.request.url),headers=measurement(e.response.headersSize),body=measurement(e.response.bodySize),size=headers!==null&&body!==null?headers+body:null;
  const started=typeof e.startedDateTime==="string"&&/(?:Z|[+-]\d{2}:\d{2})$/i.test(e.startedDateTime)?Date.parse(e.startedDateTime):NaN;
  if(t!==null){durations.push(t);if(Number.isFinite(started)){intervalSamples++;first=Math.min(first,started);last=Math.max(last,started+t);if(t>0)events.push([started,1],[started+t,-1])}}
  if(size!==null)sizes.push(size);
  codes[status===null?"unknown":status===0?"status 0":Math.floor(status/100)+"xx"]++;
  for(const k of Object.keys(phases)){const x=measurement(e.timings?.[k],864000000);if(x!==null)phases[k].push(x)}
  const g=groups.get(host)||{origin:host,requests:0,httpErrors:0,durations:[],sizes:[]};g.requests++;if(status>=400)g.httpErrors++;if(t!==null)g.durations.push(t);if(size!==null)g.sizes.push(size);groups.set(host,g);
  rows.push({entry:i+1,origin:host,method:typeof e.request.method==="string"&&/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|CONNECT|TRACE)$/.test(e.request.method)?e.request.method:"Other",status,durationMs:t===null?null:round(t),responseBytes:size,waitMs:measurement(e.timings?.wait,864000000)});
 }
 events.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);let current=0,peak=0,active=0,prev=events[0]?.[0]??0;for(const [time,change] of events){if(current>0)active+=time-prev;current+=change;peak=Math.max(peak,current);prev=time}
 const d=stats(durations),b=stats(sizes),httpErrors=codes["4xx"]+codes["5xx"],httpSamples=rows.length-codes.unknown-codes["status 0"],warnings=[];
 if(excluded)warnings.push("Malformed entries excluded: "+excluded);
 if(d.samples!==rows.length)warnings.push("Incomplete duration coverage.");
 if(b.samples!==rows.length)warnings.push("Incomplete response-size coverage; missing values are not zero.");
 if(intervalSamples!==rows.length)warnings.push("Incomplete timestamp coverage.");
 if(rows.length<20)warnings.push("Small capture: percentiles are descriptive.");
 if(input.log.version!=="1.2")warnings.push("HAR version is not explicitly 1.2; common fields only.");
 return {requestCount:rows.length,excludedEntries:excluded,httpErrors,httpStatusSamples:httpSamples,httpErrorPercent:httpSamples?round(100*httpErrors/httpSamples):null,statusZero:codes["status 0"],unknownStatus:codes.unknown,durationSamples:d.samples,p50Ms:d.p50,p95Ms:d.p95,maxMs:d.max,meanMs:d.mean,sumRequestDurationMs:d.sum,responseSizeSamples:b.samples,knownResponseBytes:b.sum,intervalSamples,captureSpanMs:intervalSamples?round(last-first):null,activeRequestTimeMs:intervalSamples?round(active):null,peakConcurrentRequests:intervalSamples?peak:null,statusBreakdown:Object.entries(codes).map(([statusClass,count])=>({statusClass,count})),phaseBreakdown:Object.entries(phases).map(([phase,v])=>({phase,...stats(v)})),origins:[...groups.values()].map(g=>({origin:g.origin,requests:g.requests,httpErrors:g.httpErrors,p95Ms:stats(g.durations).p95,durationSamples:g.durations.length,knownResponseBytes:stats(g.sizes).sum,sizeSamples:g.sizes.length})).sort((a,b)=>b.requests-a.requests||a.origin.localeCompare(b.origin)).slice(0,100),slowest:rows.filter(x=>x.durationMs!==null).sort((a,b)=>b.durationMs-a.durationMs||a.entry-b.entry).slice(0,100),warnings,methodology:"Nearest-rank percentiles. HTTP error rate excludes status zero and unknown status. Response bytes are recorded headersSize + bodySize only when both are known. Capture span is not page load time. TLS may overlap connect time. Origin labels can still reveal private hostnames; review exports."};
}

function compareHar(input){const a=analyzeHar(input.before),b=analyzeHar(input.after),metrics=["requestCount","httpErrors","httpErrorPercent","statusZero","p50Ms","p95Ms","maxMs","meanMs","knownResponseBytes","captureSpanMs","peakConcurrentRequests"];return {beforeRequests:a.requestCount,afterRequests:b.requestCount,beforeDurationSamples:a.durationSamples,afterDurationSamples:b.durationSamples,beforeResponseSizeSamples:a.responseSizeSamples,afterResponseSizeSamples:b.responseSizeSamples,comparisons:metrics.map(metric=>{const before=a[metric],after=b[metric],known=typeof before==="number"&&typeof after==="number";return {metric,before,after,delta:known?round(after-before):null,percentChange:known&&before!==0&&metric!=="httpErrorPercent"?round(100*(after-before)/before):null}}),beforeWarnings:a.warnings,afterWarnings:b.warnings,caveats:"Descriptive capture-level comparison, not causal or matched-request benchmarking. Compare equivalent workloads, cache conditions and capture durations. Error-rate delta is percentage points."}}
export {analyzeHar,compareHar};
export const networkCatalog=[
  {
    "id": "har-analyzer",
    "title": "HAR File Viewer & Analyzer",
    "category": "Inspect",
    "description": "Open a HAR file online without uploading it. See every request, error and slow response, then save a copy without cookies and tokens.",
    "fields": [
      {
        "key": "har",
        "label": "HAR capture (JSON)",
        "kind": "json",
        "value": "{\n  \"log\": {\n    \"version\": \"1.2\",\n    \"entries\": [\n      {\n        \"startedDateTime\": \"2026-01-01T00:00:00.000Z\",\n        \"time\": 120,\n        \"request\": {\n          \"method\": \"GET\",\n          \"url\": \"https://example.com/api?secret=PRIVATE\",\n          \"headers\": [\n            {\n              \"name\": \"Authorization\",\n              \"value\": \"PRIVATE\"\n            }\n          ]\n        },\n        \"response\": {\n          \"status\": 200,\n          \"headersSize\": 100,\n          \"bodySize\": 200,\n          \"content\": {\n            \"text\": \"PRIVATE\"\n          }\n        },\n        \"timings\": {\n          \"wait\": 120,\n          \"ssl\": -1\n        }\n      },\n      {\n        \"startedDateTime\": \"2026-01-01T00:00:00.080Z\",\n        \"time\": 480,\n        \"request\": {\n          \"method\": \"GET\",\n          \"url\": \"https://api.example.com/search\",\n          \"headers\": [\n            {\n              \"name\": \"Authorization\",\n              \"value\": \"PRIVATE\"\n            }\n          ]\n        },\n        \"response\": {\n          \"status\": 503,\n          \"headersSize\": 100,\n          \"bodySize\": 200,\n          \"content\": {\n            \"text\": \"PRIVATE\"\n          }\n        },\n        \"timings\": {\n          \"wait\": 480,\n          \"ssl\": -1\n        }\n      },\n      {\n        \"startedDateTime\": \"2026-01-01T00:00:00.600Z\",\n        \"time\": 75,\n        \"request\": {\n          \"method\": \"GET\",\n          \"url\": \"https://example.com/api?secret=PRIVATE\",\n          \"headers\": [\n            {\n              \"name\": \"Authorization\",\n              \"value\": \"PRIVATE\"\n            }\n          ]\n        },\n        \"response\": {\n          \"status\": 304,\n          \"headersSize\": 100,\n          \"bodySize\": 200,\n          \"content\": {\n            \"text\": \"PRIVATE\"\n          }\n        },\n        \"timings\": {\n          \"wait\": 75,\n          \"ssl\": -1\n        }\n      }\n    ]\n  }\n}"
      }
    ],
    "notes": "The viewer opens files up to 100 MB and 50,000 requests; the JSON report takes up to 1 MB and 5,000. Common HAR 1.2 fields. Missing measurements stay unknown. Capture span is not page-load time. Reports exclude URL paths, query strings, headers, bodies and cookies, but include potentially sensitive hostnames. Review before exporting.",
    "status": "working-mvp"
  },
  {
    "id": "har-comparison",
    "title": "HAR Before & After Comparison",
    "category": "Benchmark",
    "description": "Compare network captures for latency, HTTP errors, response-size coverage and concurrency.",
    "fields": [
      {
        "key": "before",
        "label": "Baseline HAR",
        "kind": "json",
        "value": "{\n  \"log\": {\n    \"version\": \"1.2\",\n    \"entries\": [\n      {\n        \"startedDateTime\": \"2026-01-01T00:00:00.000Z\",\n        \"time\": 120,\n        \"request\": {\n          \"method\": \"GET\",\n          \"url\": \"https://example.com/api?secret=PRIVATE\",\n          \"headers\": [\n            {\n              \"name\": \"Authorization\",\n              \"value\": \"PRIVATE\"\n            }\n          ]\n        },\n        \"response\": {\n          \"status\": 200,\n          \"headersSize\": 100,\n          \"bodySize\": 200,\n          \"content\": {\n            \"text\": \"PRIVATE\"\n          }\n        },\n        \"timings\": {\n          \"wait\": 120,\n          \"ssl\": -1\n        }\n      },\n      {\n        \"startedDateTime\": \"2026-01-01T00:00:00.080Z\",\n        \"time\": 480,\n        \"request\": {\n          \"method\": \"GET\",\n          \"url\": \"https://api.example.com/search\",\n          \"headers\": [\n            {\n              \"name\": \"Authorization\",\n              \"value\": \"PRIVATE\"\n            }\n          ]\n        },\n        \"response\": {\n          \"status\": 503,\n          \"headersSize\": 100,\n          \"bodySize\": 200,\n          \"content\": {\n            \"text\": \"PRIVATE\"\n          }\n        },\n        \"timings\": {\n          \"wait\": 480,\n          \"ssl\": -1\n        }\n      },\n      {\n        \"startedDateTime\": \"2026-01-01T00:00:00.600Z\",\n        \"time\": 75,\n        \"request\": {\n          \"method\": \"GET\",\n          \"url\": \"https://example.com/api?secret=PRIVATE\",\n          \"headers\": [\n            {\n              \"name\": \"Authorization\",\n              \"value\": \"PRIVATE\"\n            }\n          ]\n        },\n        \"response\": {\n          \"status\": 304,\n          \"headersSize\": 100,\n          \"bodySize\": 200,\n          \"content\": {\n            \"text\": \"PRIVATE\"\n          }\n        },\n        \"timings\": {\n          \"wait\": 75,\n          \"ssl\": -1\n        }\n      }\n    ]\n  }\n}"
      },
      {
        "key": "after",
        "label": "New HAR",
        "kind": "json",
        "value": "{\n  \"log\": {\n    \"version\": \"1.2\",\n    \"entries\": [\n      {\n        \"startedDateTime\": \"2026-01-01T00:00:00.000Z\",\n        \"time\": 85,\n        \"request\": {\n          \"method\": \"GET\",\n          \"url\": \"https://example.com/api?secret=PRIVATE\",\n          \"headers\": [\n            {\n              \"name\": \"Authorization\",\n              \"value\": \"PRIVATE\"\n            }\n          ]\n        },\n        \"response\": {\n          \"status\": 200,\n          \"headersSize\": 100,\n          \"bodySize\": 200,\n          \"content\": {\n            \"text\": \"PRIVATE\"\n          }\n        },\n        \"timings\": {\n          \"wait\": 85,\n          \"ssl\": -1\n        }\n      },\n      {\n        \"startedDateTime\": \"2026-01-01T00:00:00.060Z\",\n        \"time\": 180,\n        \"request\": {\n          \"method\": \"GET\",\n          \"url\": \"https://api.example.com/search\",\n          \"headers\": [\n            {\n              \"name\": \"Authorization\",\n              \"value\": \"PRIVATE\"\n            }\n          ]\n        },\n        \"response\": {\n          \"status\": 200,\n          \"headersSize\": 100,\n          \"bodySize\": 200,\n          \"content\": {\n            \"text\": \"PRIVATE\"\n          }\n        },\n        \"timings\": {\n          \"wait\": 180,\n          \"ssl\": -1\n        }\n      },\n      {\n        \"startedDateTime\": \"2026-01-01T00:00:00.260Z\",\n        \"time\": 70,\n        \"request\": {\n          \"method\": \"GET\",\n          \"url\": \"https://example.com/api?secret=PRIVATE\",\n          \"headers\": [\n            {\n              \"name\": \"Authorization\",\n              \"value\": \"PRIVATE\"\n            }\n          ]\n        },\n        \"response\": {\n          \"status\": 304,\n          \"headersSize\": 100,\n          \"bodySize\": 200,\n          \"content\": {\n            \"text\": \"PRIVATE\"\n          }\n        },\n        \"timings\": {\n          \"wait\": 70,\n          \"ssl\": -1\n        }\n      }\n    ]\n  }\n}"
      }
    ],
    "notes": "Descriptive comparison, not a matched benchmark or causal conclusion. Match workloads and cache conditions. Error-rate differences are percentage points.",
    "status": "working-mvp"
  }
];
