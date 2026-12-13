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
