export const workflows = [
  { id: 'json-data', title: 'Debug JSON and data', description: 'Inspect a payload, find an exact difference, validate its structure, and produce a reversible patch.', steps: [
    { tool: 'json-visualizer', job: 'Inspect the structure and locate the field that looks wrong.' },
    { tool: 'json-diff', job: 'Compare the original and new payload; export the verified forward and reverse patches.' },
    { tool: 'json-patch', job: 'Apply the patch to a copy and check the resulting document.' },
    { tool: 'json-schema-validator', job: 'Validate the result against the actual expected schema.' }
  ], supporting: ['json-pointer', 'json-to-types', 'json-yaml-converter', 'text-diff'], finish: 'A corrected, validated document and a reversible change you can review. Transfer artifacts explicitly using local files; no automatic cross-tool storage.' },
  { id: 'api-network', title: 'Check APIs and network performance', description: 'Catch contract changes and investigate what happened in recorded browser requests.', steps: [
    { tool: 'api-compatibility', job: 'Compare the old and new OpenAPI or Swagger files; review breaking changes and unresolved constructs.' },
    { tool: 'har-analyzer', job: 'Open a HAR file, find slow and failed requests, and save a copy without cookies and tokens.' },
    { tool: 'har-comparison', job: 'Compare captures taken under equivalent workloads and cache conditions.' }
  ], supporting: ['http-request-inspector', 'openapi-visualizer', 'streaming-debugger', 'webhook-inspector', 'cidr-calculator'], finish: 'A reviewable contract or network report. A clean comparison is not a guarantee, and capture-level changes do not prove causation.' },
  { id: 'ai-engineering', title: 'Size AI workloads and costs', description: 'Budget model requests, estimate memory requirements and inspect actual agent execution.', steps: [
    { tool: 'llm-cost-calculator', job: 'Enter current provider prices and workload assumptions; inspect monthly spending and budget headroom.' },
    { tool: 'local-llm-hardware', job: 'Choose your computer and see which open models fit its memory, or enter the numbers of another model.' },
    { tool: 'context-window', job: 'Check context capacity using token counts from the actual model.' },
    { tool: 'agent-trace-viewer', job: 'Inspect recorded spans for slow or failed operations.' }
  ], supporting: ['model-comparison', 'token-estimator', 'agent-cost-simulator', 'benchmark-explorer'], finish: 'An explicit cost and capacity estimate with stated assumptions. Verify prices, tokenizer counts and runtime performance independently.' },
  { id: 'reliability', title: 'Diagnose reliability and capacity', description: 'Explore traffic, queues, retries and recovery before committing to infrastructure changes.', steps: [
    { tool: 'slo-error-budget', job: 'Translate the service availability target into a request or time error budget.' },
    { tool: 'system-design-calculator', job: 'Estimate peak concurrency, bandwidth and storage requirements.' },
    { tool: 'distributed-system-simulator', job: 'Run bounded traffic bursts and outages; inspect backlog, retries and dropped requests.' },
    { tool: 'retry-simulator', job: 'Compare retry amplification and capacity assumptions.' }
  ], supporting: ['queue-simulator', 'circuit-breaker', 'rate-limiter', 'cache-simulator', 'kafka-calculator', 'kubernetes-resource-calculator'], finish: 'A reproducible scenario and a concrete hypothesis for a real load test. A simulation is not a production benchmark.' },
  { id: 'database', title: 'Work with databases', description: 'Reproduce a query locally, inspect an index plan and review schema changes.', steps: [
    { tool: 'sql-playground', job: 'Open a SQLite file, or reproduce a query against a small local fixture.' },
    { tool: 'database-index', job: 'Compare query plans before and after adding an index.' },
    { tool: 'database-schema-diff', job: 'Inspect changes between two JSON schema snapshots.' }
  ], supporting: [], finish: 'A reproducible query or schema comparison. SQLite plans are not a substitute for testing the production database engine.' }
];

export function validateWorkflows(catalog, groups = workflows) {
  const known = new Set(catalog.map(t => t.id));
  const ids = new Set();
  for (const w of groups) {
    if (!/^[a-z0-9-]+$/.test(w.id) || ids.has(w.id) || known.has(w.id)) throw Error('Invalid workflow ID: ' + w.id);
    ids.add(w.id);
    if (!w.title || !w.description || !w.finish || !Array.isArray(w.steps) || !w.steps.length || !Array.isArray(w.supporting)) throw Error('Incomplete workflow: ' + w.id);
    const used = new Set();
    for (const id of [...w.steps.map(s => { if (!s.job) throw Error('Missing task in ' + w.id); return s.tool; }), ...w.supporting]) {
      if (!known.has(id) || used.has(id)) throw Error('Unknown or repeated tool in ' + w.id + ': ' + id);
      used.add(id);
    }
  }
  return true;
}

export function workflowsFor(toolId, groups = workflows) {
  return groups.filter(w => w.steps.some(s => s.tool === toolId) || w.supporting.includes(toolId));
}

export function relatedTools(toolId, catalog, limit = 4) {
  const byId = new Map(catalog.map(t => [t.id, t]));
  const current = byId.get(toolId);
  if (!current) return [];
  const ids = [...workflowsFor(toolId).flatMap(w => [...w.steps.map(s => s.tool), ...w.supporting]), ...catalog.filter(t => t.category === current.category).map(t => t.id)];
  return [...new Set(ids)].filter(id => id !== toolId && byId.has(id)).slice(0, limit).map(id => byId.get(id));
}
