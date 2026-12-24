# Lumi Dev

**Get a useful engineering answer from the artifact you already have.** Lumi Dev is a local-first engineering workbench for checking API changes, understanding JSON, measuring AI workloads, and testing reliability assumptions. It runs in a browser, CLI, or local MCP client. No account or remote computation is required.

There are 62 browser tools and 55 reviewed MCP tools. See the [live capability catalog](docs/AGENT_CATALOG.md) for exact coverage. A tool count is inventory, not evidence of accuracy or adoption. Current release state and open risks are in [PROGRESS](docs/PROGRESS.md).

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
