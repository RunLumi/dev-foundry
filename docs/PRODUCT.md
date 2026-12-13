# Product strategy — Lumi Dev

**Positioning:** Free, private developer workbench. Inspect reality. Verify what AI builds.

## Why this can work

AI makes generating code and text cheap, but a developer still needs reliable execution, comparison, evidence and diagnosis. Lumi Dev should remove the friction between a real artifact and a useful, trustworthy result. The defensible assets are tested engines, reproducible fixtures, excellent workflows, earned links and integrations—not the number of tools.

The main alternative is not another utility website. It is an editor, terminal, AI chat, existing open-source library, browser DevTools or a trusted specialist tool. We must be faster or safer for a concrete job, not merely offer more buttons.

## Initial users and jobs

Start with backend/full-stack engineers, platform engineers and AI application builders who regularly handle JSON, API contracts, network captures and model cost constraints. Students and other developers are adjacent users, not the initial adoption target.

| Priority | Workflow | User job | Existing entry points | Desired output |
|---|---|---|---|---|
| P0 | JSON & data | Inspect and safely change a payload | json-diff, json-patch, json-pointer, json-visualizer, json-schema-validator | Exact difference, validated document or replayed patch |
| P0 | API & network | Find contract regressions and diagnose slow requests | api-compatibility, har-analyzer, har-comparison, http-request-inspector | Actionable review report with uncertainty |
| P0 | AI engineering | Choose an affordable model configuration | llm-cost-calculator, local-llm-hardware, context-window | Explicit budget, memory estimate and sensitivity |
| P1 | Reliability lab | Explain queue growth, retries and outage recovery | distributed-system-simulator, queue-simulator, slo-error-budget | Reproducible bounded scenario |
| P1 | Database | Reproduce queries and inspect indexing behavior | sql-playground, database-index, database-schema-diff | Real local execution or plan |
| P2 | Supporting utilities | Complete smaller repeat tasks | regex, cron, JWT, diagrams, CIDR and other catalog tools | Fast correct output |

Start with these workflows, not separate brands or apps. Keep all 62 implementations in the catalog; release only the verified scope. The initial seven flagship routes are listed in ROADMAP. A broad portfolio can capture search demand, but repeat use comes from complete workflows.

## Product promise

A developer can arrive, paste or open a file, run the task, understand the result, and export or act on it without creating an account or sending the artifact to a server. Clear supported scope, visible assumptions and reproducibility are part of the product. No claims of full standards conformance, live data, performance guarantees or security isolation without evidence.

Use one code engine for website, CLI and safe MCP tools. The site is the discovery and visual layer; CLI and MCP are workflow integrations. Do not ship a remote execution service or an extension until a repeated need justifies the security and maintenance cost.

## Prioritization filter

A proposed feature needs a named user job, current alternative, observed friction, acceptance test, estimated engineering/maintenance cost and an acquisition or retention hypothesis. Prefer high-frequency or high-consequence jobs, local feasibility, portable results and reuse of existing engines. If an AI response or a one-line command already solves the job with less friction, do not build it unless a better verification or UX case is demonstrated.

The strongest counterargument: established specialized tools and AI agents already cover many of these jobs. A broad toolbox can be mediocre everywhere. Therefore test real tasks against incumbents, narrow the entry wedge, and do not expand the catalog before proving usefulness and distribution.

## Sustainable operation

Free core tools, static hosting, no mandatory login, no ads or dark patterns in v1. Target hosting and service cost under USD 25/month for early validation (budget target, not forecast; owner approval for paid infrastructure). Use low-cost founder-led outreach and community participation. No senior sales team needed. Do not add monetization until genuine repeat use; if needed, evaluate opt-in team workflows or paid native apps without degrading the free core.

## Expansion conditions

- Exact tokenizers: only for model families with verifiable tokenizer definitions and pinned fixtures; keep estimates labeled.
- Pricing/reference datasets: require source URL, observed date, unit, model/version, update owner, stale threshold and explicit unknown values. Never fabricate or silently carry stale data as current.
- VS Code/GitHub integrations: first prove repeated use of CLI/MCP on independent projects; avoid duplicate engines.
- Localization: translate high-intent, verified tools with reviewed technical terminology; add locales only after evidence of demand.
- New tools: require a demonstrated recurring job and a passing release gate. Retire or merge unused duplicates when maintenance exceeds value.

Adoption milestones and measurement are in ROADMAP and GROWTH. Existing product readiness is tracked in PROGRESS, not inferred from implementation count.
