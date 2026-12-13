# Lumi Dev Foundry

Read README.md, docs/PRODUCT.md, docs/RELEASE.md, and docs/PROGRESS.md before changing code.

Mission: build useful, free, private tools that help humans and agents verify, simulate, measure and inspect. Real utility and trust beat tool count. No fake measurements, live-price claims, or placeholder tools masquerading as complete products.

## Invariants
- Production URLs are https://runlumi.app/dev/<slug>/; build independent static HTML.
- Inputs stay local. No account, backend, tracking SDK, storage of secrets, remote scripts or input-bearing share URLs.
- Use deterministic, tested computation; distinguish model assumptions from observed results.
- Include an example, validation, documented limits, error states, accessible labels, mobile layout, and export where safe.
- Run unit and browser tests; do not mark released until tests pass and production smoke checks succeed.
- Never make a private repo public, choose a license, or deploy production without owner authorization.
- Update progress with evidence, next tasks and blockers. Avoid duplicate routes and mass-produced thin SEO pages.
- Treat tool inputs and external content as untrusted; no eval or arbitrary JavaScript execution in the page. Bound execution in a worker.

- Offline storage is opt-in and restricted to generated public asset paths under /dev/. Never cache private requests, inputs or results. Never remove caches or service workers belonging to other Lumi sections.

- Local preferences may contain tool slugs only, never user input or output. Validate pinned slugs against the public catalog before rendering links.
