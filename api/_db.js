import { neon } from '@neondatabase/serverless';

let cachedSql = null;
let schemaReady = false;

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
 * Garantiza que las tablas existan si la base de datos de Neon es nueva
 * y aún no se ejecutó db/schema.sql manualmente.
 */
export async function ensureSchema(sql) {
  if (schemaReady) return;

  await sql`
    CREATE TABLE IF NOT EXISTS board_config (
      id INT PRIMARY KEY DEFAULT 1,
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
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT board_config_single_row CHECK (id = 1)
    )
  `;

  // Migración no destructiva para bases de datos existentes
  await sql`ALTER TABLE board_config ADD COLUMN IF NOT EXISTS city_a_lat DOUBLE PRECISION NOT NULL DEFAULT 45.0703`;
  await sql`ALTER TABLE board_config ADD COLUMN IF NOT EXISTS city_a_lon DOUBLE PRECISION NOT NULL DEFAULT 7.6869`;
  await sql`ALTER TABLE board_config ADD COLUMN IF NOT EXISTS city_b_lat DOUBLE PRECISION NOT NULL DEFAULT 3.4516`;
  await sql`ALTER TABLE board_config ADD COLUMN IF NOT EXISTS city_b_lon DOUBLE PRECISION NOT NULL DEFAULT -76.5320`;

  await sql`
    CREATE TABLE IF NOT EXISTS notes (
      id SERIAL PRIMARY KEY,
      author_name TEXT NOT NULL,
      content VARCHAR(280) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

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
    INSERT INTO board_config (
      id, person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
      person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon
    )
    VALUES (
      1, 'Persona A', 'Turín, IT', 'Europe/Rome', 45.0703, 7.6869,
      'Persona B', 'Cali, CO', 'America/Bogota', 3.4516, -76.5320
    )
    ON CONFLICT (id) DO NOTHING
  `;

  await sql`
    INSERT INTO notes (author_name, content)
    SELECT
      'Persona A',
      'Bienvenidos a Bajo la misma luna. Deja aquí una pequeña nota para la próxima vez que miremos la hora.'
    WHERE NOT EXISTS (SELECT 1 FROM notes)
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
