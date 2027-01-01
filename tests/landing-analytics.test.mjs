import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/landing-analytics.js', import.meta.url), 'utf8');

function runAnalytics({
  url = 'https://runlumi.app/dev-tools/jwt-decoder/?utm=1#token=secret',
  referrer = '',
  gpc = undefined,
  navDnt = undefined,
  winDnt = undefined,
} = {}) {
  const parsed = new URL(url);
  const appended = [];
  const windowObj = { doNotTrack: winDnt };
  const context = vm.createContext({
    URL,
    Date,
    location: {
      origin: parsed.origin,
      hostname: parsed.hostname,
      pathname: parsed.pathname,
      search: parsed.search,
      hash: parsed.hash,
    },
    document: {
      referrer,
      createElement: () => ({}),
      head: { appendChild: (node) => appended.push(node) },
    },
    navigator: { globalPrivacyControl: gpc, doNotTrack: navDnt },
    window: windowObj,
  });
  vm.runInContext(source, context);
  return { appended, calls: (windowObj.dataLayer ?? []).map((args) => Array.from(args)) };
}

test('loads GA4 on runlumi.app with stripped URL/referrer and ad signals disabled', () => {
  const { appended, calls } = runAnalytics({
    referrer: 'https://runlumi.app/dev-tools/json-diff/?scenario=sample#hash',
  });
  assert.equal(appended.length, 1);
  assert.equal(appended[0].async, true);
  assert.equal(appended[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-V8Y0WNBFML');
  const config = calls.find((entry) => entry[0] === 'config');
  assert.ok(config);
  assert.equal(config[1], 'G-V8Y0WNBFML');
  assert.deepEqual(
    { ...config[2] },
    {
      page_location: 'https://runlumi.app/dev-tools/jwt-decoder/',
      page_referrer: 'https://runlumi.app/dev-tools/json-diff/',
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    },
  );
});

test('reduces cross-origin referrer to origin and clears malformed referrer', () => {
  const cross = runAnalytics({ referrer: 'https://search.example/results?q=jwt#top' }).calls.find(
    (entry) => entry[0] === 'config',
  );
  assert.equal(cross[2].page_referrer, 'https://search.example/');
  const bad = runAnalytics({ referrer: 'not a url' }).calls.find((entry) => entry[0] === 'config');
  assert.equal(bad[2].page_referrer, '');
});

test('allows documented RunLumi subdomains and skips local or spoofed hosts', () => {
  assert.equal(runAnalytics({ url: 'https://www.runlumi.app/dev-tools/' }).appended.length, 1);
  assert.equal(runAnalytics({ url: 'https://tiniapps.runlumi.app/dev-tools/' }).appended.length, 1);
  for (const url of [
    'http://127.0.0.1:8787/dev-tools/',
    'https://runlumi.app.evil.example/dev-tools/',
    'https://evilrunlumi.app/dev-tools/',
  ]) {
    const { appended, calls } = runAnalytics({ url });
    assert.equal(appended.length, 0, url);
    assert.equal(calls.length, 0, url);
  }
});

test('skips loading analytics when GPC or Do Not Track is set', () => {
  for (const opt of [{ gpc: true }, { navDnt: '1' }, { winDnt: '1' }]) {
    const { appended, calls } = runAnalytics(opt);
    assert.equal(appended.length, 0, JSON.stringify(opt));
    assert.equal(calls.length, 0, JSON.stringify(opt));
  }
});
