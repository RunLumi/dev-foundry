# Lumi Dev

**Verify what AI builds.** Free, private, instant engineering tools. Browser-first, no accounts, no runtime API.

Canonical website: https://runlumi.app/dev/

## Development

Requires Node.js 22+.

```sh
npm install
npm test
npm run dev
npx playwright install chromium
npx playwright test
```

Visit http://127.0.0.1:4173/dev/. Build static assets with `npm run build`. Each tool has its own HTML document, canonical URL, structured data, example and documented limitations. Engines are independent of the UI and execute in a disposable Web Worker. Exports are local JSON files.

## Deployment
Cloudflare Workers Static Assets using `assets.base_path = "/dev"` (Wrangler 4.148.0 or later). Requires an authorized Cloudflare account with the runlumi.app zone and proxied DNS. Check other Worker routes, redirect /dev to /dev/ at the root, add /dev/sitemap.xml to the root sitemap index, and run release smoke tests. `npm run deploy` is manual; no production credentials are included.

## Scope
See [product plan](docs/PRODUCT.md), [release gates](docs/RELEASE.md) and [progress](docs/PROGRESS.md). No licensing or visibility change made; owner decides whether to publish source. Tool descriptions are not production certifications.
