# Release gates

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
