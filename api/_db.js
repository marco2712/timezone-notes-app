import { neon } from '@neondatabase/serverless';

let cachedSql = null;
let schemaReady = false;

export const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'b',
  'default',
  'login',
  'assets',
  'privacy',
  'privacidad',
]);

export function getSql() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) {
    throw new Error(
      'Falta la variable de entorno DATABASE_URL (o POSTGRES_URL) de Neon.'
    );
  }
  if (!cachedSql) {
    cachedSql = neon(url);
  }
  return cachedSql;
}

/**
 * Normaliza un slug para URLs limpias (minúsculas, guiones, sin tildes).
 */
export function normalizeSlug(raw = '') {
  return String(raw)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');
}

export function isValidSlug(slug) {
  if (typeof slug !== 'string') return false;
  if (slug.length < 2 || slug.length > 48) return false;
  if (RESERVED_SLUGS.has(slug)) return false;
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

export function normalizeAccessCode(raw = '') {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/**
 * Código estándar para nuevas parejas: exactamente 2 letras (A-Z) + 4 números (0-9), ej. CA2412.
 */
export function isValidAccessCode(code) {
  const norm = normalizeAccessCode(code);
  return /^[A-Z]{2}\d{4}$/.test(norm);
}

/**
 * Para iniciar sesión aceptamos tanto el formato actual (2 letras + 4 números)
 * como códigos heredados de 4 dígitos para no bloquear parejas ya activas.
 */
export function isValidLoginAccessCode(code) {
  const norm = normalizeAccessCode(code);
  return /^(?:[A-Z]{2}\d{4}|\d{4})$/.test(norm);
}

export function getQueryParams(req) {
  if (req.query && typeof req.query === 'object') {
    return req.query;
  }
  try {
    const parsed = new URL(req.url || '/', 'http://localhost');
    return Object.fromEntries(parsed.searchParams.entries());
  } catch {
    return {};
  }
}

/**
 * Garantiza que las tablas existan sin crear ninguna pareja por defecto.
 */
export async function ensureSchema(sql) {
  if (schemaReady) return;

  await sql`
    CREATE TABLE IF NOT EXISTS boards (
      id SERIAL PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      access_code VARCHAR(16),
      person_a_name TEXT NOT NULL,
      city_a_name TEXT NOT NULL,
      city_a_tz TEXT NOT NULL,
      city_a_lat DOUBLE PRECISION NOT NULL,
      city_a_lon DOUBLE PRECISION NOT NULL,
      person_b_name TEXT NOT NULL,
      city_b_name TEXT NOT NULL,
      city_b_tz TEXT NOT NULL,
      city_b_lat DOUBLE PRECISION NOT NULL,
      city_b_lon DOUBLE PRECISION NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`ALTER TABLE boards ADD COLUMN IF NOT EXISTS access_code VARCHAR(16)`;
  await sql`ALTER TABLE boards ALTER COLUMN access_code TYPE VARCHAR(16)`;
  await sql`DROP INDEX IF EXISTS idx_boards_access_code_unique`;
  await sql`ALTER TABLE boards DROP CONSTRAINT IF EXISTS boards_access_code_key`;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_boards_access_code
    ON boards (access_code)
    WHERE access_code IS NOT NULL
  `;

  // Desactivar cualquier código automático de un tablero 'default' heredado
  await sql`
    UPDATE boards SET access_code = NULL
    WHERE slug = 'default' AND access_code = '0000'
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS notes (
      id SERIAL PRIMARY KEY,
      board_id INT REFERENCES boards(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      content VARCHAR(280) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`ALTER TABLE notes ADD COLUMN IF NOT EXISTS board_id INT REFERENCES boards(id) ON DELETE CASCADE`;
  await sql`CREATE INDEX IF NOT EXISTS idx_notes_board_created ON notes (board_id, created_at DESC, id DESC)`;

  await sql`
    CREATE TABLE IF NOT EXISTS moon_phases (
      id SERIAL PRIMARY KEY,
      obs_date DATE NOT NULL,
      lat NUMERIC(6, 2) NOT NULL,
      lon NUMERIC(6, 2) NOT NULL,
      orientation TEXT NOT NULL DEFAULT 'north-up',
      image_url TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT moon_phases_unique_lookup UNIQUE (obs_date, lat, lon, orientation)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS emoji_bursts (
      id SERIAL PRIMARY KEY,
      board_id INT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
      sender_side VARCHAR(1) NOT NULL,
      sender_name TEXT NOT NULL,
      emoji VARCHAR(16) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_emoji_bursts_board_created
    ON emoji_bursts (board_id, created_at DESC, id DESC)
  `;

  schemaReady = true;
}

export function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export function isValidTimeZone(tz) {
  if (typeof tz !== 'string' || !tz.trim()) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
}

export async function parseJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body);
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}
