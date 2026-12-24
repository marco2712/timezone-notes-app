-- Esquema de base de datos para "Bajo la misma luna" (Neon PostgreSQL)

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
);

CREATE TABLE IF NOT EXISTS notes (
  id SERIAL PRIMARY KEY,
  author_name TEXT NOT NULL,
  content VARCHAR(280) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notes_created_at_desc ON notes (created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS moon_phases (
  id SERIAL PRIMARY KEY,
  obs_date DATE NOT NULL,
  lat NUMERIC(6, 2) NOT NULL,
  lon NUMERIC(6, 2) NOT NULL,
  orientation TEXT NOT NULL DEFAULT 'north-up',
  image_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT moon_phases_unique_lookup UNIQUE (obs_date, lat, lon, orientation)
);

CREATE INDEX IF NOT EXISTS idx_moon_phases_lookup ON moon_phases (obs_date, lat, lon, orientation);

-- Configuración inicial por defecto (Turín, IT y Cali, CO)
INSERT INTO board_config (
  id,
  person_a_name,
  city_a_name,
  city_a_tz,
  city_a_lat,
  city_a_lon,
  person_b_name,
  city_b_name,
  city_b_tz,
  city_b_lat,
  city_b_lon
)
VALUES (
  1,
  'Persona A',
  'Turín, IT',
  'Europe/Rome',
  45.0703,
  7.6869,
  'Persona B',
  'Cali, CO',
  'America/Bogota',
  3.4516,
  -76.5320
)
ON CONFLICT (id) DO NOTHING;

-- Nota inicial de bienvenida (solo si aún no existen notas)
INSERT INTO notes (author_name, content)
SELECT
  'Persona A',
  'Bienvenidos a Bajo la misma luna. Deja aquí una pequeña nota para la próxima vez que miremos la hora.'
WHERE NOT EXISTS (SELECT 1 FROM notes);
