# Lumi Dev Tools

**Inspect reality. Verify what AI builds.** Free, private developer workbench. Browser-first, no accounts, no runtime API.

**Status:** 62 implemented tools; release verification is in progress. No production-readiness or adoption claim. See [current checkpoint](docs/PROGRESS.md).

Canonical website: https://runlumi.app/dev-tools/

## Development

Requires Node.js 22+.

```sh
npm install
npm test
npm run dev
npx playwright install chromium
npx playwright test
```

Visit http://127.0.0.1:4173/dev-tools/. Build static assets with `npm run build`. Each tool has its own HTML document, canonical URL, structured data, example and documented limitations. Most engines execute in a disposable Web Worker. Mermaid and other visual tools execute locally in the UI; input size is bounded. SQL, schema, YAML and Mermaid dependencies are bundled locally, not loaded from public CDNs. Exports are local JSON files.

## Deployment
Cloudflare Workers Static Assets using `assets.base_path = "/dev"` (Wrangler 4.148.0 or later). Requires an authorized Cloudflare account with the runlumi.app zone and proxied DNS. Check other Worker routes, redirect /dev to /dev-tools/ at the root, add /dev-tools/sitemap.xml to the root sitemap index, and run release smoke tests. The main-branch GitHub workflow deploys only after tests pass; it requires repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

## Scope
See [product strategy](docs/PRODUCT.md), [execution roadmap](docs/ROADMAP.md), [release gates](docs/RELEASE.md), [growth and measurement](docs/GROWTH.md), and [progress](docs/PROGRESS.md). The roadmap's first incomplete milestone governs development. No licensing or visibility change made; owner decides whether to publish source. Tool descriptions are not production certifications.

## CLI for developers and agents

```sh
npm run cli -- list
npm run cli -- describe api-compatibility
npm run cli -- run api-compatibility input.json
printf '{"cidr":"10.0.0.1/24"}' | npm run --silent cli -- run cidr-calculator -
```

Use `node src/cli.mjs` for clean machine-readable stdout. OpenAPI exit codes: 0 = no covered breaking changes or review flags, 2 = breaking changes detected, 3 = manual review required, 1 = invalid input or execution error. A zero exit code is not a guarantee of compatibility. Visual-only browser tools are excluded from CLI execution.

`npm run check:static` validates generated page coverage, assets, and lightweight UI. See CI and release notes before deployment.

## Reproducible engineering lab

Visit `/dev-tools/scenarios/` for curated examples. `/dev-tools/scenarios.json` exposes their public fixture inputs and expected results for agents and educators. Example links contain only a known scenario ID, never user-supplied values. Run `npm test` to verify the fixtures.

## Agent setup

Run `npm ci`, then `npm run agent:setup` for a ready-to-copy local MCP configuration. Install [the Lumi Dev skill](skills/lumi-dev/SKILL.md) in your agent's skills directory. Run `npm run agent:check` to verify server discovery. See [installation and upgrades](docs/INTEGRATIONS.md#install-and-upgrade).

## Local MCP integration (experimental)

Run `node src/mcp.mjs` as a local stdio server with a compatible client. It exposes 24 allowlisted engineering tools, no network listener. See [integration instructions](docs/INTEGRATIONS.md). Run `npm run verify:core` for a dependency-free subset and `npm run doctor` to inspect local prerequisites. Full browser CI remains mandatory.

## Offline pack

Use the footer **Download offline pack** control to opt in. Public tool assets are cached under `/dev-tools/` with build-derived hashes and a versioned cache; no user inputs or outputs are cached. Close old tabs for an installed update to activate. Remove the pack from the footer and reload. Offline use depends on browser storage and successful verification. Experimental until production-mode browser tests pass.

Pin up to 24 tools on the local browser. Search the directory with multiple keywords and category filters; press `/` to focus search, Enter to focus the first matching tool and Escape to reset the filters. Pin preferences contain only tool identifiers.

## JSON workbench
Compare two JSON documents with `json-diff`; download forward and reverse patches or the resulting document. `json-patch` applies six RFC 6902 operations to a copy, and `json-pointer` resolves RFC 6901 pointers. No input upload. Root removal and root-source moves are excluded, duplicate keys follow JSON.parse behavior, and large unsafe integers are rejected. Test a patch against a copy before production use.

## Work with real project files

Multiline fields accept local UTF-8 files up to 1 MB. Compare views use two columns on wide screens. Ctrl/Command+Enter runs the current inputs; editing cancels pending results and invalidates exports. OpenAPI accepts JSON and YAML (YAML aliases are excluded). Compare two files directly using `node src/cli.mjs compare old.yaml new.yaml` after installing dependencies. No uploads, remote reference retrieval or input-bearing links.

## Network workbench
Open a browser-exported HAR in `har-analyzer`, or compare captures with `har-comparison`. Reports omit paths, query strings, header and body contents; hostnames can still be sensitive. Both tools run locally and are available through the CLI. Match conditions when comparing captures; missing data is never treated as zero.

Open the global tool finder from any page with Ctrl/Command+K. Search using real task terms such as `swagger breaking`, `GPU VRAM` or `waterfall`. Searches are ranked locally; only the public tool catalog is fetched.

## Release candidate verification

After generating and committing a reviewed lockfile, run `npm run release:check` from a clean trusted checkout. The command fails closed on missing prerequisites, runs automated checks in order, and writes `artifacts/release-check.json`. Manual release review and production smoke checks remain mandatory. See [developer task validation](docs/VALIDATION.md).

## Start with a task

`/dev-tools/workflows/` guides JSON/data debugging, API/network checks, AI workload sizing, reliability analysis and database work. Each guide links existing tools and describes an actionable outcome and limits. Inputs are not passed between tools; use explicit local imports/exports. Workflow references are validated at build time.

## Coding agents

`AGENTS.md` is the shared execution contract. `CLAUDE.md` is a symbolic link to it so Claude Code and other coding agents follow identical instructions. On systems that check out Git symlinks as text files, read `AGENTS.md` directly rather than creating divergent instructions.

## Useful reports

Results surface warnings and missing data before details. Large reports show bounded previews; full bounded JSON remains available to copy or download. Tabular sections can be exported as CSV for analysis; formula-like text is prefixed for spreadsheet safety, so use JSON when exact values and types matter. Browser reports are limited to 8 million serialized characters; reduce the input if the result is too large. Review any export for sensitive data before sharing.
