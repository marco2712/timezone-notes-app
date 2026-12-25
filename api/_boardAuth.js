import crypto from 'crypto';
import { isAuthorizedAdminRequest } from './_adminAuth.js';

const BOARD_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 90; // 90 días

function getSigningSecret() {
  return (
    process.env.BOARD_AUTH_SECRET?.trim() ||
    process.env.ADMIN_PASSWORD?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    'bajo-la-misma-luna-local-dev-secret'
  );
}

function signBoardPayload(board, expStr) {
  const secret = getSigningSecret();
  const code = String(board.access_code ?? '').trim().toUpperCase();
  const payload = `board:${board.id}:${board.slug}:${code}:${expStr}`;
  return crypto
    .createHmac('sha256', secret)
    .update(payload, 'utf8')
    .digest('base64url');
}

export function createBoardToken(board) {
  const code = String(board?.access_code ?? '').trim().toUpperCase();
  if (!board || !board.id || !board.slug || !code) return null;
  const expStr = String(Date.now() + BOARD_TOKEN_TTL_MS);
  const sig = signBoardPayload(board, expStr);
  return `${expStr}.${sig}`;
}

export function verifyBoardToken(token, board) {
  const code = String(board?.access_code ?? '').trim().toUpperCase();
  if (!token || typeof token !== 'string' || !board || !board.id || !board.slug || !code) {
    return false;
  }

  const parts = token.split('.');
  if (parts.length !== 2) return false;

  const [expStr, providedSig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;

  const expectedSig = signBoardPayload(board, expStr);
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length) return false;

  return crypto.timingSafeEqual(a, b);
}

export function extractBoardToken(req) {
  const custom = req.headers?.['x-board-token'] || '';
  if (typeof custom === 'string' && custom.trim()) {
    return custom.trim();
  }
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
}

export function isAuthorizedForBoard(req, board) {
  if (!board) return false;
  const boardToken = extractBoardToken(req);
  if (verifyBoardToken(boardToken, board)) {
    return true;
  }
  // Permitir al administrador autenticado inspeccionar parejas desde /admin
  if (isAuthorizedAdminRequest(req)) {
    return true;
  }
  return false;
}
