-- Esquema de base de datos para "Bajo la misma luna" (Neon PostgreSQL)

CREATE TABLE IF NOT EXISTS board_config (
  id INT PRIMARY KEY DEFAULT 1,
  person_a_name TEXT NOT NULL DEFAULT 'Persona A',
  city_a_name TEXT NOT NULL DEFAULT 'Turín, IT',
  city_a_tz TEXT NOT NULL DEFAULT 'Europe/Rome',
  person_b_name TEXT NOT NULL DEFAULT 'Persona B',
  city_b_name TEXT NOT NULL DEFAULT 'Cali, CO',
  city_b_tz TEXT NOT NULL DEFAULT 'America/Bogota',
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

-- Configuración inicial por defecto (Turín, IT y Cali, CO)
INSERT INTO board_config (
  id,
  person_a_name,
  city_a_name,
  city_a_tz,
  person_b_name,
  city_b_name,
  city_b_tz
)
VALUES (
  1,
  'Persona A',
  'Turín, IT',
  'Europe/Rome',
  'Persona B',
  'Cali, CO',
  'America/Bogota'
)
ON CONFLICT (id) DO NOTHING;

-- Nota inicial de bienvenida (solo si aún no existen notas)
INSERT INTO notes (author_name, content)
SELECT
  'Persona A',
  'Bienvenidos a Bajo la misma luna. Deja aquí una pequeña nota para la próxima vez que miremos la hora.'
WHERE NOT EXISTS (SELECT 1 FROM notes);
