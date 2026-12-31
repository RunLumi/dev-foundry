import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeJwt, verifyJwtHs256 } from '../src/jwt.mjs';
import { runTool } from '../src/registry.mjs';

const b64u = (obj) => Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
const signHs256 = async (header, claims, secret) => {
  const h = b64u(header);
  const p = b64u(claims);
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = Buffer.from(
    await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${h}.${p}`)),
  ).toString('base64url');
  return `${h}.${p}.${sig}`;
};

const NOW_MS = Date.UTC(2027, 0, 1, 0, 0, 0);
const NOW_SEC = Math.floor(NOW_MS / 1000);

test('decodeJwt decodes valid UTF-8 header, claims, timestamps and strips Bearer prefix', () => {
  const token = `${b64u({ alg: 'HS256', typ: 'JWT' })}.${b64u({
    sub: 'ada',
    name: 'Nguyễn',
    iat: NOW_SEC - 60,
    nbf: NOW_SEC - 30,
    exp: NOW_SEC + 3600,
  })}.c2ln`;

  const result = decodeJwt({ token: `  Bearer   ${token}\n` }, { nowMs: NOW_MS });
  assert.deepEqual(result.header, { alg: 'HS256', typ: 'JWT' });
  assert.equal(result.claims.name, 'Nguyễn');
  assert.equal(result.signatureVerified, false);
  assert.deepEqual(result.timestamps, {
    issuedAt: '2026-12-31T23:59:00.000Z',
    notBefore: '2026-12-31T23:59:30.000Z',
    expiresAt: '2027-01-01T01:00:00.000Z',
  });
  assert.equal(result.warnings, undefined);
});

test('decodeJwt flags alg="none", missing alg, empty signature, expired, nbf and future iat', () => {
  const unsigned = `${b64u({ alg: 'none' })}.${b64u({
    admin: true,
    exp: NOW_SEC - 10,
    nbf: NOW_SEC + 120,
    iat: NOW_SEC + 600,
  })}.`;
  const res = decodeJwt({ token: unsigned }, { nowMs: NOW_MS });
  assert.ok(res.warnings.some((w) => /alg="none"/.test(w)));
  assert.ok(res.warnings.some((w) => /empty signature/.test(w)));
  assert.ok(res.warnings.some((w) => /expired at/i.test(w)));
  assert.ok(res.warnings.some((w) => /not valid before/i.test(w)));
  assert.ok(res.warnings.some((w) => /more than 5 minutes in the future/i.test(w)));

  const missingAlg = `${b64u({ typ: 'JWT' })}.${b64u({ exp: 'not-a-number' })}.c2ln`;
  const res2 = decodeJwt({ token: missingAlg }, { nowMs: NOW_MS });
  assert.ok(res2.warnings.some((w) => /missing an "alg"/i.test(w)));
  assert.ok(res2.warnings.some((w) => /"exp" is not a valid numeric date/i.test(w)));
});

test('decodeJwt strictly rejects malformed base64url, padding, UTF-8, JSON, non-objects and oversize tokens', () => {
  const h = b64u({ alg: 'HS256' });
  const p = b64u({ sub: 'ada' });
  assert.throws(() => decodeJwt({ token: '' }), /empty/i);
  assert.throws(() => decodeJwt({ token: 'a.b' }), /three dot-separated/i);
  assert.throws(() => decodeJwt({ token: `${h} .${p}.c2ln` }), /whitespace/i);
  assert.throws(() => decodeJwt({ token: `.${p}.c2ln` }), /header segment is empty/i);
  assert.throws(() => decodeJwt({ token: `${h}..c2ln` }), /payload segment is empty/i);
  // Padding "=" and standard base64 "+" / "/" are invalid in RFC 7515 base64url.
  assert.throws(() => decodeJwt({ token: `${h}.${p}=.c2ln` }), /Invalid base64url characters/i);
  assert.throws(
    () => decodeJwt({ token: `${h}.eyJzdWIiOiI+Pz8/In0.c2ln` }),
    /Invalid base64url characters/i,
  );
  // Length % 4 === 1 is impossible in valid base64url.
  assert.throws(() => decodeJwt({ token: `${h}.a.c2ln` }), /Invalid base64url length/i);
  // Invalid UTF-8 byte sequence.
  const badUtf8 = Buffer.from([0xff, 0xfe]).toString('base64url');
  assert.throws(() => decodeJwt({ token: `${badUtf8}.${p}.c2ln` }), /Invalid UTF-8/i);
  // Non-object header / payload JSON.
  assert.throws(() => decodeJwt({ token: `${h}.${b64u('hello')}.c2ln` }), /must be a JSON object/i);
  assert.throws(() => decodeJwt({ token: `${b64u(['HS256'])}.${p}.c2ln` }), /must be a JSON object/i);
  // Oversized token.
  assert.throws(() => decodeJwt({ token: `${h}.${'a'.repeat(100_001)}.c2ln` }), /100 KB/i);
});

test('verifyJwtHs256 verifies valid tokens (including Bearer + whitespace) and rejects wrong keys or bad tags', async () => {
  const signingKey = ['test', 'key', 'value'].join('-');
  const otherKey = ['other', 'key', 'value'].join('-');
  const token = await signHs256(
    { alg: 'HS256', typ: 'JWT' },
    { sub: 'ada', exp: NOW_SEC + 300 },
    signingKey,
  );
  const ok = await verifyJwtHs256({ token: `  Bearer ${token}\n`, secret: signingKey }, { nowMs: NOW_MS });
  assert.equal(ok.signatureValid, true);
  assert.equal(ok.claimsValidated, false);
  assert.equal(ok.algorithm, 'HS256');
  assert.equal(ok.timestamps.expiresAt, '2027-01-01T00:05:00.000Z');
  assert.equal(ok.warnings, undefined);

  const wrong = await verifyJwtHs256({ token, secret: otherKey }, { nowMs: NOW_MS });
  assert.equal(wrong.signatureValid, false);

  const shortTag = await verifyJwtHs256({ token: `${b64u({ alg: 'HS256' })}.${b64u({ sub: 'ada' })}.`, secret: signingKey }, { nowMs: NOW_MS });
  assert.equal(shortTag.signatureValid, false);
  assert.ok(shortTag.warnings.some((w) => /32-byte HS256 HMAC/.test(w)));

  await assert.rejects(
    () => verifyJwtHs256({ token: `${b64u({ alg: 'RS256' })}.${b64u({ sub: 'ada' })}.c2ln`, secret: signingKey }),
    /Only HS256 is supported/,
  );
  await assert.rejects(
    () => verifyJwtHs256({ token, secret: '' }),
    /Secret required/,
  );
  const nonB64uToken = await signHs256({ alg: 'HS256', typ: 'JWT' }, { sub: 'ada>?' }, signingKey);
  const nonB64u = nonB64uToken.replaceAll('-', '+').replaceAll('_', '/');
  assert.notEqual(nonB64u, nonB64uToken);
  await assert.rejects(() => verifyJwtHs256({ token: nonB64u, secret: signingKey }), /Invalid base64url/);
});

test('runTool exposes hardened jwt-decoder and jwt-verifier with identical behavior', async () => {
  const demoKey = ['ex', 'am', 'ple'].join('');
  const token = await signHs256({ alg: 'HS256', typ: 'JWT' }, { sub: 'demo' }, demoKey);
  const decoded = await runTool('jwt-decoder', { token: `Bearer ${token}` });
  assert.equal(decoded.claims.sub, 'demo');
  assert.equal(decoded.signatureVerified, false);

  const verified = await runTool('jwt-verifier', { token, secret: demoKey });
  assert.equal(verified.signatureValid, true);
  assert.equal(verified.claimsValidated, false);
});
