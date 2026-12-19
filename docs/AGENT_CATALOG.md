# Agent capability catalog

Generated from the app registry and explicit MCP allowlist. Run `npm run agent:catalog` for current JSON output. Tool presence does not certify correctness or release readiness.

| Tool | Browser | CLI | MCP status or exclusion |
|---|---:|---:|---|
| `api-compatibility` | Yes | Yes | Available |
| `openapi-visualizer` | Yes | Yes | Available |
| `database-schema-diff` | Yes | Yes | Available |
| `json-visualizer` | Yes | Yes | Available |
| `json-diff` | Yes | Yes | Available |
| `cron-explainer` | Yes | Yes | Available |
| `regex-playground` | Yes | Yes | Available |
| `jwt-decoder` | Yes | Yes | Available |
| `jwt-verifier` | Yes | Yes | Accepts a shared signing secret. Keep credential handling outside the agent tool interface. |
| `cidr-calculator` | Yes | Yes | Available |
| `slo-error-budget` | Yes | Yes | Available |
| `llm-cost-calculator` | Yes | Yes | Available |
| `local-llm-hardware` | Yes | Yes | Available |
| `token-estimator` | Yes | Yes | Available |
| `context-window` | Yes | Yes | Available |
| `agent-cost-simulator` | Yes | Yes | Available |
| `benchmark-explorer` | Yes | Yes | Available |
| `agent-trace-viewer` | Yes | Yes | Available |
| `system-design-calculator` | Yes | Yes | Available |
| `kafka-calculator` | Yes | Yes | Available |
| `queue-simulator` | Yes | Yes | Available |
| `retry-simulator` | Yes | Yes | Available |
| `distributed-system-simulator` | Yes | Yes | Available |
| `circuit-breaker` | Yes | Yes | Available |
| `rate-limiter` | Yes | Yes | Available |
| `cache-simulator` | Yes | Yes | Available |
| `load-balancer` | Yes | Yes | Available |
| `consistent-hashing` | Yes | Yes | Available |
| `crdt-playground` | Yes | Yes | Available |
| `kubernetes-resource-calculator` | Yes | Yes | Available |
| `contrast-checker` | Yes | Yes | Available |
| `timestamp-converter` | Yes | Yes | Available |
| `unicode-inspector` | Yes | Yes | Available |
| `text-diff` | Yes | Yes | Available |
| `rag-chunking` | Yes | Yes | Available |
| `docker-compose-visualizer` | Yes | Yes | Available |
| `json-schema-validator` | Yes | Yes | Available |
| `sql-playground` | Yes | Yes | Available |
| `database-index` | Yes | Yes | Available |
| `json-to-types` | Yes | Yes | Available |
| `json-yaml-converter` | Yes | Yes | Available |
| `dependency-risk` | Yes | Yes | Available |
| `mutation-testing` | Yes | Yes | Available |
| `model-comparison` | Yes | Yes | Available |
| `prompt-diff` | Yes | Yes | Available |
| `agents-md-validator` | Yes | Yes | Available |
| `mcp-inspector` | Yes | Yes | Available |
| `streaming-debugger` | Yes | Yes | Available |
| `http-request-inspector` | Yes | Yes | Available |
| `webhook-inspector` | Yes | Yes | Accepts a signing secret and payload. Keep credential handling outside the agent tool interface. |
| `git-visualizer` | Yes | Yes | Available |
| `wasm-playground` | Yes | Yes | Executes user-supplied WebAssembly. Worker resource limits are not an OS sandbox. |
| `infrastructure-cost` | Yes | Yes | Available |
| `accessibility-auditor` | Yes | Yes | Available |
| `mermaid-editor` | Yes | No | Requires diagram rendering and a DOM. |
| `architecture-designer` | Yes | No | Requires diagram rendering and a DOM. |
| `svg-inspector` | Yes | No | Processes untrusted SVG. It is explicitly not a security sanitizer. |
| `css-animation` | Yes | No | Available |
| `json-patch` | Yes | Yes | Available |
| `json-pointer` | Yes | Yes | Available |
| `har-analyzer` | Yes | Yes | Available |
| `har-comparison` | Yes | Yes | Available |

Current coverage is 56 of 62 tools over MCP.
