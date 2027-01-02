# Lumi Dev

**Get a useful engineering answer from the artifact you already have.** Lumi Dev is a local-first engineering workbench for checking API changes, understanding JSON, measuring AI workloads, and testing reliability assumptions. It runs in a browser, CLI, or local MCP client. No account or remote computation is required.

There are 62 browser tools and 55 reviewed MCP tools. See the [live capability catalog](docs/AGENT_CATALOG.md) for exact coverage. A tool count is inventory, not evidence of accuracy or adoption. Current release state and open risks are in [PROGRESS](docs/PROGRESS.md).

## Use it in your browser

Open any of the tools at [runlumi.app/dev-tools](https://runlumi.app/dev-tools/): free, no account, and nothing you enter is uploaded. The site counts visits with Google Analytics. To start from a job instead of a tool, see the [workflows](https://runlumi.app/dev-tools/workflows/).

<!-- tools:start -->
**Verify:** [OpenAPI & Swagger Diff: Find Breaking Changes](https://runlumi.app/dev-tools/api-compatibility/) · [Database Schema Diff](https://runlumi.app/dev-tools/database-schema-diff/) · [JSON Diff & Patch Generator](https://runlumi.app/dev-tools/json-diff/) · [JWT HS256 Signature Verifier](https://runlumi.app/dev-tools/jwt-verifier/) · [WCAG Contrast Checker](https://runlumi.app/dev-tools/contrast-checker/) · [Docker Compose Validator: Check Your YAML](https://runlumi.app/dev-tools/docker-compose-visualizer/) · [JSON Schema Validator for JSON & YAML](https://runlumi.app/dev-tools/json-schema-validator/) · [YAML Validator & YAML to JSON Converter](https://runlumi.app/dev-tools/json-yaml-converter/) · [Mutation Testing Playground](https://runlumi.app/dev-tools/mutation-testing/) · [AGENTS.md Structure Checker](https://runlumi.app/dev-tools/agents-md-validator/) · [Webhook Payload Inspector](https://runlumi.app/dev-tools/webhook-inspector/) · [HTML Accessibility Inspector](https://runlumi.app/dev-tools/accessibility-auditor/) · [JSON Patch Builder & Validator](https://runlumi.app/dev-tools/json-patch/)

**Inspect:** [OpenAPI Operation Explorer](https://runlumi.app/dev-tools/openapi-visualizer/) · [Interactive JSON Explorer](https://runlumi.app/dev-tools/json-visualizer/) · [Regex Playground](https://runlumi.app/dev-tools/regex-playground/) · [JWT Decoder](https://runlumi.app/dev-tools/jwt-decoder/) · [AI Agent Trace Viewer](https://runlumi.app/dev-tools/agent-trace-viewer/) · [Unicode Inspector](https://runlumi.app/dev-tools/unicode-inspector/) · [Line Diff](https://runlumi.app/dev-tools/text-diff/) · [SQLite Viewer: Open a .db File Online](https://runlumi.app/dev-tools/sql-playground/) · [JSON to TypeScript](https://runlumi.app/dev-tools/json-to-types/) · [Dependency & SBOM Inspector](https://runlumi.app/dev-tools/dependency-risk/) · [Prompt Diff Viewer](https://runlumi.app/dev-tools/prompt-diff/) · [MCP Transcript Inspector](https://runlumi.app/dev-tools/mcp-inspector/) · [SSE Streaming Debugger](https://runlumi.app/dev-tools/streaming-debugger/) · [HTTP Request Inspector](https://runlumi.app/dev-tools/http-request-inspector/) · [Git Commit Graph Inspector](https://runlumi.app/dev-tools/git-visualizer/) · [SVG Inspector & Minifier](https://runlumi.app/dev-tools/svg-inspector/) · [JSON Pointer Explorer](https://runlumi.app/dev-tools/json-pointer/) · [HAR File Viewer & Analyzer](https://runlumi.app/dev-tools/har-analyzer/)

**Calculate:** [Cron Expression Explainer & Next Run Times](https://runlumi.app/dev-tools/cron-explainer/) · [Subnet Calculator: CIDR Overlap & Free Space](https://runlumi.app/dev-tools/cidr-calculator/) · [SLO & Error Budget Calculator](https://runlumi.app/dev-tools/slo-error-budget/) · [LLM API Cost Calculator](https://runlumi.app/dev-tools/llm-cost-calculator/) · [Can I Run This LLM? VRAM Calculator](https://runlumi.app/dev-tools/local-llm-hardware/) · [Multi-model Token Estimator](https://runlumi.app/dev-tools/token-estimator/) · [Context Window Calculator](https://runlumi.app/dev-tools/context-window/) · [AI Agent Cost Simulator](https://runlumi.app/dev-tools/agent-cost-simulator/) · [System Design Capacity Calculator](https://runlumi.app/dev-tools/system-design-calculator/) · [Kafka Partition Calculator](https://runlumi.app/dev-tools/kafka-calculator/) · [Kubernetes Resource Calculator](https://runlumi.app/dev-tools/kubernetes-resource-calculator/) · [Timestamp Converter](https://runlumi.app/dev-tools/timestamp-converter/) · [AI Model Comparison Calculator](https://runlumi.app/dev-tools/model-comparison/) · [Cloud Infrastructure Cost Calculator](https://runlumi.app/dev-tools/infrastructure-cost/)

**Benchmark:** [AI Model Benchmark Explorer](https://runlumi.app/dev-tools/benchmark-explorer/) · [SQLite Index Playground](https://runlumi.app/dev-tools/database-index/) · [WebAssembly Execution Playground](https://runlumi.app/dev-tools/wasm-playground/) · [HAR Before & After Comparison](https://runlumi.app/dev-tools/har-comparison/)

**Simulate:** [Queue Backlog Simulator](https://runlumi.app/dev-tools/queue-simulator/) · [Retry Amplification Simulator](https://runlumi.app/dev-tools/retry-simulator/) · [Distributed System Simulator](https://runlumi.app/dev-tools/distributed-system-simulator/) · [Circuit Breaker Simulator](https://runlumi.app/dev-tools/circuit-breaker/) · [Token Bucket Rate Limiting Simulator](https://runlumi.app/dev-tools/rate-limiter/) · [LRU Cache Simulator](https://runlumi.app/dev-tools/cache-simulator/) · [Load Balancing Simulator](https://runlumi.app/dev-tools/load-balancer/) · [Consistent Hashing Visualizer](https://runlumi.app/dev-tools/consistent-hashing/) · [CRDT G-Counter Playground](https://runlumi.app/dev-tools/crdt-playground/) · [RAG Chunking Visualizer](https://runlumi.app/dev-tools/rag-chunking/) · [Mermaid Diagram Editor](https://runlumi.app/dev-tools/mermaid-editor/) · [System Architecture Diagrammer](https://runlumi.app/dev-tools/architecture-designer/) · [CSS Animation Playground](https://runlumi.app/dev-tools/css-animation/)
<!-- tools:end -->

## Give an agent Lumi Dev

Requirements are Node.js 22 or newer and Git. From a stable checkout:

```sh
git clone https://github.com/RunLumi/dev-foundry.git
cd dev-foundry
npm ci
npm run agent:setup
npm run agent:check
```

Copy the printed `mcpServers.lumi-dev` entry into your MCP client's configuration. Install all seven workflow skills with `npm run agent:setup -- --install-skill /path/to/your/skills`, then restart the client. The setup command prints absolute paths, works with a cloned or moved checkout, and never edits client configuration.

The agent should inspect `tools/list` and each selected schema before calling. The reviewed allowlist has 55 deterministic tools. It excludes credential handling, arbitrary code execution, network relays and browser-only DOM operations. Never submit production secrets. Results are bounded and can still be wrong. Check assumptions and warnings before relying on them.

## Try a task now

A direct CLI call needs no MCP client:

```sh
node src/cli.mjs run cidr-calculator - <<'JSON'
{"cidr":"192.168.10.23/24"}
JSON
```

It returns the normalized network and related range details. To compare two OpenAPI 3 or Swagger 2.0 files locally, run:

```sh
node src/cli.mjs compare old.yaml new.yaml
```

For a guided task, read [`docs/INTEGRATIONS.md`](docs/INTEGRATIONS.md), select the JSON/API, network, AI cost, reliability, or database workflow, and follow its linked tools. The shared engine keeps browser, CLI, and MCP calculations aligned.

## Install and upgrade

Use a stable checkout so your client configuration keeps working. Upgrade deliberately:

```sh
git status --short
git fetch origin
git log --oneline HEAD..origin/main
```

Review local changes and release notes before updating. Preserve work in progress. Then update from the intended branch or reviewed tag, run `npm ci`, `npm run agent:check`, and `npm test`. Rerun `npm run agent:setup` if the checkout or Node path changes. Refresh the installed skill from `skills/lumi-dev` and restart your agent client. For reproducible use, pin a reviewed commit. Updates are explicit; Lumi Dev does not install or run updates silently.

Commands and supported client setup are documented in [Integrations](docs/INTEGRATIONS.md). Use `npm run agent:catalog` to inspect current tool availability in machine-readable form.

## Browser development

```sh
npm ci
npm test
npm run dev
```

Open http://127.0.0.1:4173/dev-tools/. Build static assets with `npm run build`. Browser inputs and results stay in the browser. Most computation runs in a disposable worker. See [coding instructions](AGENTS.md), [product strategy](docs/PRODUCT.md), [roadmap](docs/ROADMAP.md), and [release gates](docs/RELEASE.md).

## Safety and limits

MCP and CLI use a curated set of bounded local engines. MCP uses local stdio and opens no network listener. It does not expose secret-bearing tools, arbitrary JavaScript, SQL execution, outbound URL fetching, or DOM operations. Worker threads add timeouts and memory limits but are not an OS security sandbox. Keep production credentials out of inputs.

For project artifacts, inputs are local files up to documented limits. Inspect and sanitize HAR files because hostnames can reveal private infrastructure. JSON documents are passed as strings. Exports are local. Treat results as analysis aids, not deployment approval or guarantees.

## Development and release

When adding a tool, assess browser, CLI and MCP support together. Eligible operations use one shared engine, strict bounded inputs, an example and real-client checks. Document unsafe exclusions. Do not expose an operation only to raise coverage.

Run `npm test` during development. The full release gate is `npm run release:check` from a clean checkout with the reviewed lockfile. Deployment and production readiness are separate gates. The current release status is recorded in [PROGRESS](docs/PROGRESS.md).
