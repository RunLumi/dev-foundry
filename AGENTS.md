# Lumi Dev Foundry — execution contract

## Outcome

Make Lumi Dev the fastest trusted way for software engineers to inspect, compare, measure, simulate and verify real engineering artifacts, including AI-generated work.

Earn repeat use and unsolicited recommendations. Do not optimize for tool count, code volume, stars, or impressive-looking roadmaps. No claim that every developer needs every tool.

## Shared agent instructions
`AGENTS.md` is the single source of truth for all coding agents. `CLAUDE.md` is a Git symbolic link to `AGENTS.md` (case-sensitive). Edit the target, not a duplicate; do not replace the link with a separate instruction file.

## Read before work

- [PRODUCT](docs/PRODUCT.md): positioning, users, scope and decision rules.
- [ROADMAP](docs/ROADMAP.md): ordered milestones, owners, evidence and stop conditions.
- [RELEASE](docs/RELEASE.md): mandatory technical and manual acceptance gates.
- [GROWTH](docs/GROWTH.md): ethical distribution, measurable adoption and privacy.
- [VALIDATION](docs/VALIDATION.md): real developer tasks, independent expected outputs and user research protocol.
- [PROGRESS](docs/PROGRESS.md): latest checkpoint and historical evidence.

The current checkpoint overrides historical plans. The code and actual test results override aspirational documentation.

## Work protocol

1. Inspect current branch, changes, failures and checkpoint. Choose the first incomplete milestone and its highest-impact task.
2. Define the user job and observable acceptance test. Prefer a small vertical slice that works end to end over a new framework or category.
3. Implement, test, and fix. For a computation change use independent expected values, edge cases, invalid input and resource bounds. For a UI change test the actual user workflow. Never treat written tests, authoring-runtime checks or mocks as a successful production build.
4. Record the exact commit, commands, results, unresolved blockers and next action in PROGRESS.md. Preserve failures and uncertainty. Do not fabricate feedback or measurements.
5. Commit small coherent changes without overwriting concurrent work. Continue to the next unblocked task; when blocked by external access, state the exact owner action, provide reproducible commands, and do useful bounded work only. Do not repeatedly retry a failing runner without new diagnostic evidence.

## Priority and scope

P0 is a verified release of existing tools and three recurring workflows: JSON/Data, API/Network, AI cost/memory. Systems and SQLite support these workflows. The current 62-tool catalog is implementation inventory, not a release certification.

Until milestone M1 is passed, freeze net-new tools, remote services, IDE extensions, new runtimes, translations and speculative data pipelines. Fix correctness, security, editor usability, dependency reproducibility and deployment first. A failing peripheral tool may be excluded only by an explicit, tested release-scope change; never hide a failure by weakening tests. After M1, expand only against observed repeated demand and a measurable improvement over a user's current workflow.

## Agent support for new tools

Design the browser, CLI and MCP experience together. For every new or changed tool, assess whether its computation can run locally with bounded inputs and outputs and without credentials, arbitrary execution or network access. Add eligible tools to the explicit MCP allowlist in the same change. Document the user job, input schema, example, result, limitations and errors. Reuse the browser engine rather than duplicating calculations.

For ineligible tools, document the specific risk and a safe alternative in the change record. Do not expose secrets or arbitrary execution to meet a coverage target. Verify real MCP client discovery and execution, invalid inputs, resource limits and browser/CLI result parity. Do not claim interoperability without testing it. Local stdio remains the default. A public endpoint requires a separate security design, explicit authorization and evidence for privacy, abuse prevention and operating costs.

## Non-negotiables

- Browser-first, free core, no required account, no runtime backend for computation. Prefer native browser/Node capabilities and small dependencies. Shared engines for browser and CLI; MCP uses an explicit safe allowlist.
- Inputs, filenames, tokens, secrets, raw queries and results stay on-device by default and are never sent by tool code. The public website loads Google Analytics `G-V8Y0WNBFML` on every `/dev-tools/` page to count visits; configured page URLs omit query and fragment values and the page disclosure names Google. Do not send tool inputs or outputs as analytics events. Optional product telemetry still requires owner approval and the privacy plan in GROWTH.
- URL paths are not an origin security boundary. Treat imported data as untrusted. No eval, arbitrary JS execution, remote reference fetching or network relays; bound CPU, input, output and memory. Review dependency supply chain and CSP. Never expose secret-bearing or arbitrary execution tools through MCP.
- All production URLs use https://runlumi.app/dev-tools/<slug>/. Build indexable static HTML, canonical URLs, real examples, useful limitations and related workflows. No thin pages or fake benchmarks, prices, testimonials or usage.
- Every exposed tool has an actionable result, understandable errors, keyboard access, responsive UI and safe exports when useful. Surface missing data, warnings and review-required findings before detailed output. Bound report rendering and label previews; export the full bounded JSON for exact interchange. CSV is a convenience format, not a lossless substitute, and formula-like text requires neutralization. Exact measurements, estimates and simulation assumptions are clearly distinguished.
- Offline caching is opt-in, scoped to generated public /dev-tools/ assets, never inputs or results. Local preferences contain validated tool slugs only.
- No unapproved production deployment, source publication, license choice, paid service, external outreach, or changes to other Lumi applications. Document the exact needed approval.

## Definition of done

A change is implemented when committed. It is verified only at the level actually tested. It is released only after all applicable automated and manual release gates pass against the exact release candidate, deployment is authorized, and production smoke checks pass. A tool is valuable only when real users can finish real jobs; adoption is unknown until measured.

## Executable release gate
Run `npm run release:check` from a clean trusted candidate with a committed lockfile. It runs the ordered automated gates and writes `artifacts/release-check.json` with commit, command outcomes and blockers. Preserve evidence. `automated-passed` is not production approval; manual review and live smoke tests remain mandatory. For a missing lock or network, fix the prerequisite rather than marking a gate passed.

## Task-first product navigation
Use `src/workflows.mjs` as the validated source of public workflow paths and related tools. A workflow must lead to a useful developer outcome, not be a marketing category. Keep artifact transfer explicit and local. Do not rewrite strategy on repeated continuation requests unless new evidence changes a decision: advance the current gate, fix an observed issue, or identify the specific owner action needed to unblock it.
