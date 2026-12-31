// Strict offline JWT (RFC 7515 / RFC 7519) decoding and HS256 signature verification.
// Zero dependencies, no network calls, no claims trust assumptions.

const MAX_TOKEN_LENGTH = 100_000;
const BASE64URL_RE = /^[A-Za-z0-9_-]*$/;
const utf8Decoder = new TextDecoder('utf-8', { fatal: true });
const utf8Encoder = new TextEncoder();
const DATE_CLAIMS = [
  ['iat', 'issuedAt'],
  ['nbf', 'notBefore'],
  ['exp', 'expiresAt'],
];

function normalizeToken(raw) {
  if (typeof raw !== 'string') throw Error('Token must be text');
  let token = raw.trim();
  if (/^bearer\s+/i.test(token)) token = token.replace(/^bearer\s+/i, '').trim();
  if (!token) throw Error('JWT is empty');
  if (token.length > MAX_TOKEN_LENGTH) throw Error('JWT exceeds 100 KB limit');
  if (/\s/.test(token)) throw Error('JWT must not contain whitespace');
  return token;
}

function decodeBase64Url(segment, label) {
  if (!BASE64URL_RE.test(segment)) {
    throw Error(`Invalid base64url characters in ${label}`);
  }
  const rem = segment.length % 4;
  if (rem === 1) throw Error(`Invalid base64url length in ${label}`);
  const padded =
    segment.replaceAll('-', '+').replaceAll('_', '/') +
    (rem === 0 ? '' : '='.repeat(4 - rem));
  let binary;
  try {
    binary = atob(padded);
  } catch {
    throw Error(`Invalid base64url encoding in ${label}`);
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function parseJsonObject(bytes, label) {
  let text;
  try {
    text = utf8Decoder.decode(bytes);
  } catch {
    throw Error(`Invalid UTF-8 in ${label}`);
  }
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw Error(`Invalid JSON in ${label}`);
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw Error(`JWT ${label} must be a JSON object`);
  }
  return value;
}

function parseSegments(raw) {
  const token = normalizeToken(raw);
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw Error('Expected three dot-separated JWT segments (header.payload.signature)');
  }
  const [headerSeg, payloadSeg, sigSeg] = parts;
  if (!headerSeg) throw Error('JWT header segment is empty');
  if (!payloadSeg) throw Error('JWT payload segment is empty');
  const header = parseJsonObject(decodeBase64Url(headerSeg, 'header'), 'header');
  const claims = parseJsonObject(decodeBase64Url(payloadSeg, 'payload'), 'payload');
  const signatureBytes = decodeBase64Url(sigSeg, 'signature');
  return { token, headerSeg, payloadSeg, sigSeg, header, claims, signatureBytes };
}

function formatClaimTimestamp(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const date = new Date(value * 1000);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function inspectClaimTimestamps(claims, nowMs = Date.now()) {
  const timestamps = {};
  const warnings = [];
  for (const [claim, key] of DATE_CLAIMS) {
    if (!Object.hasOwn(claims, claim)) continue;
    const raw = claims[claim];
    const iso = formatClaimTimestamp(raw);
    if (iso === null) {
      warnings.push(`Claim "${claim}" is not a valid numeric date.`);
      continue;
    }
    timestamps[key] = iso;
    const ms = raw * 1000;
    if (claim === 'exp' && ms <= nowMs) {
      warnings.push(`Token expired at ${iso} (based on local clock).`);
    } else if (claim === 'nbf' && ms > nowMs) {
      warnings.push(`Token is not valid before ${iso} (based on local clock).`);
    } else if (claim === 'iat' && ms > nowMs + 5 * 60_000) {
      warnings.push(`Claim "iat" (${iso}) is more than 5 minutes in the future.`);
    }
  }
  return { timestamps, warnings };
}

export function decodeJwt(input, { nowMs } = {}) {
  const { header, claims, sigSeg } = parseSegments(input?.token);
  const warnings = [];
  const alg = header.alg;
  if (alg === undefined || alg === null || alg === '') {
    warnings.push('Header is missing an "alg" field.');
  } else if (typeof alg === 'string' && alg.toLowerCase() === 'none') {
    warnings.push('Token uses alg="none" (unsigned JWT). Do not trust it for authentication.');
  }
  if (!sigSeg) {
    warnings.push('Token has an empty signature segment.');
  }
  const { timestamps, warnings: timeWarnings } = inspectClaimTimestamps(claims, nowMs);
  warnings.push(...timeWarnings);
  return {
    header,
    claims,
    ...(Object.keys(timestamps).length ? { timestamps } : {}),
    signatureVerified: false,
    warning: 'Decoded claims are untrusted; signature was not verified.',
    ...(warnings.length ? { warnings } : {}),
  };
}

export async function verifyJwtHs256(input, { nowMs } = {}) {
  const { headerSeg, payloadSeg, sigSeg, header, claims, signatureBytes } = parseSegments(
    input?.token,
  );
  if (header.alg !== 'HS256') {
    throw Error(
      `Only HS256 is supported (got ${typeof header.alg === 'string' ? JSON.stringify(header.alg) : 'missing/non-string alg'})`,
    );
  }
  if (typeof input?.secret !== 'string' || !input.secret.length) {
    throw Error('Secret required');
  }
  if (!sigSeg || signatureBytes.length !== 32) {
    const { warnings: timeWarnings } = inspectClaimTimestamps(claims, nowMs);
    return {
      signatureValid: false,
      claimsValidated: false,
      algorithm: 'HS256',
      warning: 'Does not validate expiration, issuer, audience, or authorization.',
      warnings: [
        'Signature is not a 32-byte HS256 HMAC tag.',
        ...timeWarnings,
      ],
    };
  }
  const key = await crypto.subtle.importKey(
    'raw',
    utf8Encoder.encode(input.secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    signatureBytes,
    utf8Encoder.encode(headerSeg + '.' + payloadSeg),
  );
  const { timestamps, warnings: timeWarnings } = inspectClaimTimestamps(claims, nowMs);
  return {
    signatureValid: valid,
    claimsValidated: false,
    algorithm: 'HS256',
    ...(Object.keys(timestamps).length ? { timestamps } : {}),
    warning: 'Does not validate expiration, issuer, audience, or authorization.',
    ...(timeWarnings.length ? { warnings: timeWarnings } : {}),
  };
}
