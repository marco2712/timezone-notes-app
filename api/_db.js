import { neon } from '@neondatabase/serverless';

let cachedSql = null;
let schemaReady = false;

export const RESERVED_SLUGS = new Set(['admin', 'api', 'b', 'login', 'assets']);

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
  if (slug === 'default') return true;
  if (slug.length < 2 || slug.length > 48) return false;
  if (RESERVED_SLUGS.has(slug)) return false;
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

export function isValidAccessCode(code) {
  return typeof code === 'string' && /^\d{4}$/.test(code.trim());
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
 * Garantiza que las tablas existan y migra automáticamente bases existentes
 * (board_config -> boards y notes.board_id) sin perder datos.
 */
export async function ensureSchema(sql) {
  if (schemaReady) return;

  await sql`
    CREATE TABLE IF NOT EXISTS boards (
      id SERIAL PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      access_code VARCHAR(4),
      person_a_name TEXT NOT NULL DEFAULT 'Persona A',
      city_a_name TEXT NOT NULL DEFAULT 'Turín, IT',
      city_a_tz TEXT NOT NULL DEFAULT 'Europe/Rome',
      city_a_lat DOUBLE PRECISION NOT NULL DEFAULT 45.0703,
      city_a_lon DOUBLE PRECISION NOT NULL DEFAULT 7.6869,
      person_b_name TEXT NOT NULL DEFAULT 'Persona B',
      city_b_name TEXT NOT NULL DEFAULT 'Cali, CO',
      city_b_tz TEXT NOT NULL DEFAULT 'America/Bogota',
      city_b_lat DOUBLE PRECISION NOT NULL DEFAULT 3.4516,
      city_b_lon DOUBLE PRECISION NOT NULL DEFAULT -76.5320,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  // Migración no destructiva: agregar columna access_code e índice único
  await sql`ALTER TABLE boards ADD COLUMN IF NOT EXISTS access_code VARCHAR(4)`;
  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_boards_access_code_unique
    ON boards (access_code)
    WHERE access_code IS NOT NULL
  `;

  // Migrar configuración previa desde board_config (si existía) al tablero 'default'
  const legacyTable = await sql`
    SELECT to_regclass('public.board_config') AS name
  `;
  if (legacyTable[0]?.name) {
    await sql`ALTER TABLE board_config ADD COLUMN IF NOT EXISTS city_a_lat DOUBLE PRECISION NOT NULL DEFAULT 45.0703`;
    await sql`ALTER TABLE board_config ADD COLUMN IF NOT EXISTS city_a_lon DOUBLE PRECISION NOT NULL DEFAULT 7.6869`;
    await sql`ALTER TABLE board_config ADD COLUMN IF NOT EXISTS city_b_lat DOUBLE PRECISION NOT NULL DEFAULT 3.4516`;
    await sql`ALTER TABLE board_config ADD COLUMN IF NOT EXISTS city_b_lon DOUBLE PRECISION NOT NULL DEFAULT -76.5320`;

    await sql`
      INSERT INTO boards (
        slug, person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
        person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon, updated_at
      )
      SELECT
        'default', person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
        person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon, updated_at
      FROM board_config
      WHERE id = 1
      ON CONFLICT (slug) DO NOTHING
    `;
  }

  // Asegurar que exista el tablero 'default'
  await sql`
    INSERT INTO boards (
      slug, person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
      person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon
    )
    VALUES (
      'default', 'Persona A', 'Turín, IT', 'Europe/Rome', 45.0703, 7.6869,
      'Persona B', 'Cali, CO', 'America/Bogota', 3.4516, -76.5320
    )
    ON CONFLICT (slug) DO NOTHING
  `;

  // Asignar código de 4 dígitos único a tableros existentes que aún no tengan uno
  const boardsWithoutCode = await sql`
    SELECT id, slug FROM boards WHERE access_code IS NULL ORDER BY id ASC
  `;
  if (boardsWithoutCode.length > 0) {
    const usedRows = await sql`
      SELECT access_code FROM boards WHERE access_code IS NOT NULL
    `;
    const usedCodes = new Set(usedRows.map((r) => r.access_code));
    for (const row of boardsWithoutCode) {
      let candidate = row.slug === 'default' && !usedCodes.has('0000') ? '0000' : null;
      let seq = 1000 + row.id;
      while (!candidate) {
        const str = String(seq % 10000).padStart(4, '0');
        if (!usedCodes.has(str)) {
          candidate = str;
        } else {
          seq += 1;
        }
      }
      usedCodes.add(candidate);
      await sql`
        UPDATE boards SET access_code = ${candidate}
        WHERE id = ${row.id} AND access_code IS NULL
      `;
    }
  }

  await sql`
    CREATE TABLE IF NOT EXISTS notes (
      id SERIAL PRIMARY KEY,
      board_id INT REFERENCES boards(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      content VARCHAR(280) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  // Migración no destructiva: asociar notas previas al tablero 'default'
  await sql`ALTER TABLE notes ADD COLUMN IF NOT EXISTS board_id INT REFERENCES boards(id) ON DELETE CASCADE`;
  await sql`
    UPDATE notes
    SET board_id = (SELECT id FROM boards WHERE slug = 'default' LIMIT 1)
    WHERE board_id IS NULL
  `;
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
    INSERT INTO notes (board_id, author_name, content)
    SELECT
      b.id,
      b.person_a_name,
      'Bienvenidos. Deja aquí una pequeña nota para la próxima vez que miremos la hora.'
    FROM boards b
    WHERE b.slug = 'default'
      AND NOT EXISTS (SELECT 1 FROM notes WHERE board_id = b.id)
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
