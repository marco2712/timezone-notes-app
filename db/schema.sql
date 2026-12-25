-- Esquema de base de datos para "Bajo la misma luna" (Neon PostgreSQL)

-- Tableros / parejas (cada pareja tiene su propio slug y código de acceso de 4 dígitos)
CREATE TABLE IF NOT EXISTS boards (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  access_code VARCHAR(4),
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
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_boards_access_code_unique
  ON boards (access_code)
  WHERE access_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS notes (
  id SERIAL PRIMARY KEY,
  board_id INT REFERENCES boards(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  content VARCHAR(280) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notes_created_at_desc ON notes (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_notes_board_created ON notes (board_id, created_at DESC, id DESC);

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

CREATE TABLE IF NOT EXISTS emoji_bursts (
  id SERIAL PRIMARY KEY,
  board_id INT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  sender_side VARCHAR(1) NOT NULL,
  sender_name TEXT NOT NULL,
  emoji VARCHAR(16) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_emoji_bursts_board_created
  ON emoji_bursts (board_id, created_at DESC, id DESC);
