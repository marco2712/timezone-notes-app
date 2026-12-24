import crypto from 'crypto';

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24; // 24 horas

function getAdminSecret() {
  return process.env.ADMIN_PASSWORD?.trim() || '';
}

export function isAdminConfigured() {
  return Boolean(getAdminSecret());
}

function sha256Buffer(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest();
}

export function verifyAdminPassword(candidate) {
  const secret = getAdminSecret();
  if (!secret || typeof candidate !== 'string') return false;
  const a = sha256Buffer(candidate.trim());
  const b = sha256Buffer(secret);
  return crypto.timingSafeEqual(a, b);
}

function signPayload(payload, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(`admin-session:${payload}`, 'utf8')
    .digest('base64url');
}

export function createAdminToken() {
  const secret = getAdminSecret();
  if (!secret) return null;
  const exp = String(Date.now() + TOKEN_TTL_MS);
  const sig = signPayload(exp, secret);
  return `${exp}.${sig}`;
}

export function verifyAdminToken(token) {
  const secret = getAdminSecret();
  if (!secret || typeof token !== 'string') return false;

  const parts = token.split('.');
  if (parts.length !== 2) return false;

  const [expStr, providedSig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;

  const expectedSig = signPayload(expStr, secret);
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length) return false;

  return crypto.timingSafeEqual(a, b);
}

export function extractAdminToken(req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const custom = req.headers?.['x-admin-token'] || '';
  return typeof custom === 'string' ? custom.trim() : '';
}

export function isAuthorizedAdminRequest(req) {
  const token = extractAdminToken(req);
  return verifyAdminToken(token);
}
