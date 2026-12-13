# Product strategy

Lumi Dev is the technical credibility and backlinks engine for Lumi. Positioning: **Verify what AI builds.** Prioritize reproducible verification, actual execution, interactive engineering models, and useful reference data. Generic converters are supporting utilities, not the moat.

Primary users: software engineers, engineering teams, students, and AI coding agents. No account or runtime backend in v1. Later: shared engine CLI, GitHub Action, API and MCP interfaces when independently validated.

Growth: static landing pages for actual search intent, accurate unique descriptions, visible methods and limitations, useful examples, related links, privacy-conscious sharing, earned community recommendations. No purchased reviews, fake traffic, link schemes, or thin generated pages. Add translations after native-language review; no empty locale pages. Canonical /dev/<slug>/ URLs. Submit /dev/sitemap.xml through the root sitemap index and Search Console. Track impressions, clicks, genuine usage and shares without logging input content.

Priority: OpenAPI compatibility, local LLM hardware, AI cost, distributed systems and queue simulators. 30-day hypothesis: 1,000 genuine visitors, 10 unsolicited mentions or backlinks, and evidence of returning usage. Not a forecast. Stop expanding if initial tools do not get feedback; interview users and revise differentiation.

## Scope decisions
Offline calculators use editable assumptions. Live vendor price feeds and benchmark datasets require maintained provenance and freshness. No live HTTP/webhook relay, arbitrary remote network scanning, unrestricted execution, or production secret logging. SQLite WASM, schema validation and Mermaid rendering are implemented as initial integrations; CI and release gates must pass before launch. A simulation is not a production test.

## Remaining product-depth backlog
Exact tokenizers, TOML conversion, richer charts and interactive graphical editors, real benchmark and vendor datasets with provenance, comprehensive OpenAPI reference resolution, production-grade SBOM feeds, protocol integrations, full project mutation testing, automated accessibility audit, CLI/GitHub Action/MCP. Existing MVPs must not be advertised as those more complete capabilities.

## v0.2 priorities
Prefer five excellent workflows over adding more tools. Ship an independently reproducible JSON report and agent-facing CLI first. Expand with provenance-backed price and hardware benchmark datasets, exact tokenizers, professional charting, localization, and opt-in sanitized example sharing only after release and external feedback. Measure organic impressions, first successful runs, repeat usage and genuine external links. Never transmit tool inputs.

## Agent interface
24 curated local MCP tools are implemented as an experimental interface. Keep the allowlist explicit and exclude execution of arbitrary input code, secrets and network calls. No remote MCP endpoint until a separate security and demand review. Prioritize successful real-world adoption over exposing every tool.

## Daily-use workflow
Make JSON debugging a complete local workflow: inspect exact paths, compare payloads, create machine-readable patches, replay changes, reverse them, and export an artifact for review. Favor interoperable outputs over one-off visual transformations.
