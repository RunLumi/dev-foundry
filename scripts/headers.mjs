// The security headers of every /dev-tools/ page: the build deploys them, and the local server sends the same policy.
// Google picks one of its analytics hosts for each visitor. A host that is missing here loses those visits without a
// sign on the page, so all of them are listed. Its advertising hosts (www.google.com/ads, doubleclick.net) are left out.
const analytics='https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com';
export const contentPolicy=[
 "default-src 'self'",
 "script-src 'self' https://www.googletagmanager.com 'wasm-unsafe-eval'",
 "style-src 'self' 'unsafe-inline'",
 "img-src 'self' data: blob: https://www.googletagmanager.com "+analytics,
 "connect-src 'self' "+analytics,
 "worker-src 'self'","object-src 'none'","base-uri 'none'","form-action 'none'","frame-ancestors 'none'"
].join('; ');
export const headersFile=`/dev-tools/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: ${contentPolicy}
/dev-tools/sw.js
  Cache-Control: no-cache
/dev-tools/offline-release.json
  Cache-Control: no-store
`;
