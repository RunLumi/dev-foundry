# Release gates — authoritative acceptance checklist

A green authoring-runtime check, generated test file or passing isolated engine test is not a production release. Every release candidate has a commit SHA, scope, date, test evidence, known limitations, owner approval, and post-deploy result. Automated gates are necessary, not sufficient.

## Gate sequence

1. **Reproducibility:** Node 22+, committed lockfile from successful dependency installation, clean trusted checkout, npm ci. Audit dependencies and licensing. No credentials in repo.
2. **Automated checks:** npm run verify:core, npm test, npm run build, npm run check:static, Playwright suite. Preserve stdout/report and failures. Fix rather than skip. Re-run against the exact candidate.
3. **Quality and security:** independent fixtures, invalid/boundary cases, input/output/resource bounds, local-only data flow, real CSP and shared-origin review. Review all exposed tools and flagship browser workflows.
4. **Manual review:** keyboard-only, mobile, representative Chromium/Firefox/WebKit or real Safari, actual file imports, safe exports, errors, offline installation/update/removal. Verify measured task time and honest methodology. Document failures and supported browsers.
5. **Deployment:** owner approval, confirmed Cloudflare route and rollback target; deploy only verified scope. Verify actual HTTPS/404/redirect/sitemap/canonical/CSP/assets and production flagship scenarios. Record exact commit and evidence. If critical failure, roll back and record; do not claim launch.
6. **Discovery:** submit sitemap via root index and Search Console after production verification. No claim of indexing before observed.

## Local verification

```sh
npm run doctor
npm run verify:core
# First successful dependency install only, then review and commit lockfile:
npm install
# After the lockfile is committed:
npm ci
npm test
npm run build
npm run check:static
npx playwright install chromium
npm run test:e2e
```

On a trusted checkout, install browser binaries before running Playwright. A clean machine or CI must reproduce the locked dependencies. For additional browsers use Playwright projects or explicitly record manual evidence. Do not deploy while CI is red without an equivalent recorded successful release run and owner review of the CI blocker.

## CI recovery

Latest checked run: https://github.com/RunLumi/dev-foundry/actions/runs/49141274598 — failure, no job steps; job log endpoint returned BlobNotFound. Root cause unknown. Run manual Dependency-free core diagnostics. Inspect runner availability, organization/repository policy, billing/spending and UI annotations; those may require the owner. If diagnostics cannot start, use a trusted network-enabled local checkout. Record exact failure and successful equivalent checks. Do not disable checks or assume code is correct.

## Tool-specific and infrastructure gates

- npm test and npm run build pass; Playwright examples and mobile checks pass.
- Review every computation against known fixtures; verify edge cases, invalid inputs, bounds and timeout behavior.
- Check keyboard navigation, accessible names, contrast, mobile overflow and error messages.
- Confirm no user inputs are transmitted, persisted, embedded in URLs, or logged; inspect browser network panel.
- Test CSP and shared-origin risk. Paths are not a security boundary. Avoid using real secrets on untrusted devices.
- Check HTML rendering without JS, canonical URLs, sitemap, robots at root, 404 status, redirects, HTTPS and no duplicate deployment endpoints.
- Confirm Cloudflare zone and route ownership. /dev/ must resolve; /dev without slash is handled by root redirect. Disable workers.dev preview for production.
- Owner reviews before deployment and any public-source license choice.
- After deploy, manually smoke test flagship tools and submit sitemap index. Record date, commit and evidence.

Official Cloudflare reference: https://developers.cloudflare.com/workers/static-assets/routing/advanced/serving-a-subdirectory/

## Additional release gates
- Generate and commit package-lock.json from a successful install; use npm ci thereafter. Run dependency audit and review transitive licenses.
- Validate the OpenAPI CLI exit codes 0/2/3 and error code 1, and confirm incomplete checks never claim complete compatibility.
- Test SQLite WASM, Mermaid and WebAssembly execution under the real Cloudflare CSP; test same-origin security and input privacy.
- Do not advertise complete OpenAPI conformance, current benchmark data, or complete security isolation. Diagram rendering is still main-thread bounded, and third-party dependencies require review.

- Run npm run verify:core without installing dependencies and the manual runner diagnostic before full CI. Verify MCP stdio protocol framing, strict schemas, timeouts and actual client interoperability. Do not describe this limited experimental server as full MCP conformance.

- Verify opt-in offline installation with real static asset headers and byte integrity. Cloudflare HTML rewriting/minification must not modify hashed bytes; verify trailing slash routing, correct MIME types, updates across open tabs and offline removal. Verify only /dev/ assets and public scenario identifiers are handled. Test offline SQLite, Mermaid, WASM and calculators in Chromium and Safari. Browser cache eviction may disable offline use. Shared origin is not a security boundary.

- Verify search, keyboard focus, category filters, pin/unpin and storage-disabled behavior. Confirm stored preferences contain only tool identifiers, never input or result data.

- Verify the JSON workbench against public JSON Patch fixtures, round-trip forward and reverse patches, prototype-key safety, numeric precision boundaries and resource limits. Verify the patch/document downloads in Chromium and Safari. Do not claim full RFC conformance without independent conformance testing.

- Verify local file import, keyboard execution and stale-result invalidation; check no file names, file bytes or result data enter network requests. Test YAML duplicate keys and alias rejection and the two-file CLI command. Check comparison layouts at mobile and desktop widths.

## Executable automated gate

On a clean, trusted checkout with a reviewed committed lockfile, run `npm run release:check`. This runs npm ci, core/unit checks, build, static checks, Chromium installation and browser tests, failing at the first error. It verifies that the candidate is unchanged at the end. The ignored local evidence file `artifacts/release-check.json` records the exact commit, command exit status and blockers; it does not capture raw tool inputs or command logs. Copy evidence to the authorized release review. A successful automated run does not verify Safari/Firefox manually, dependency security review, owner approval or production. `npm run deploy` now requires this automated gate; it remains an owner-authorized manual command. The current CI workflow may still be used for diagnostic installation until the lockfile is committed; migrate it to the locked gate once the runner works. Use [VALIDATION](VALIDATION.md) for reference tasks and adoption testing.

- Verify prominent uncertainty notices in HAR and OpenAPI reports, large-result rejection without stale exports, bounded display previews and exact JSON export. Test per-table CSV output, escaping and formula-like text mitigation with representative spreadsheet software. CSV alters potentially formula-like text; JSON remains the interchange format. Test cancellation and re-running after a failure.

- For every new or changed tool, verify its MCP operation and shared-engine parity with a real client, or record the specific security reason for exclusion and a safe alternative. Check schemas, examples, invalid input and resource limits.
