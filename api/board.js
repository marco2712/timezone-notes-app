import { ensureSchema, getSql, isValidTimeZone, parseJsonBody, sendJson } from './_db.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'GET, PUT, OPTIONS');
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'GET') {
    try {
      const sql = getSql();
      await ensureSchema(sql);

      let configs = await sql`
        SELECT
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
          city_b_lon,
          updated_at
        FROM board_config
        WHERE id = 1
        LIMIT 1
      `;

      if (configs.length === 0) {
        configs = await sql`
          INSERT INTO board_config (
            id, person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
            person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon
          )
          VALUES (
            1, 'Persona A', 'Turín, IT', 'Europe/Rome', 45.0703, 7.6869,
            'Persona B', 'Cali, CO', 'America/Bogota', 3.4516, -76.5320
          )
          ON CONFLICT (id) DO NOTHING
          RETURNING
            id, person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
            person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon, updated_at
        `;
      }

      const recentNotes = await sql`
        SELECT id, author_name, content, created_at
        FROM notes
        ORDER BY created_at DESC, id DESC
        LIMIT 5
      `;

      return sendJson(res, 200, {
        config: configs[0] || null,
        latestNote: recentNotes[0] || null,
        recentNotes,
      });
    } catch (error) {
      console.error('GET /api/board error:', error);
      return sendJson(res, 500, {
        error: error.message || 'No se pudo cargar la configuración del tablero.',
      });
    }
  }

  if (req.method === 'PUT') {
    let body;
    try {
      body = await parseJsonBody(req);
    } catch {
      return sendJson(res, 400, { error: 'JSON inválido en el cuerpo de la petición.' });
    }

    const updates = {};

    // Soporte para formato { side: 'a' | 'b', city_name, city_tz, city_lat, city_lon, person_name }
    if (body.side === 'a' || body.side === 'b') {
      const prefix = body.side;
      if (body.city_name !== undefined) updates[`city_${prefix}_name`] = body.city_name;
      if (body.city_tz !== undefined) updates[`city_${prefix}_tz`] = body.city_tz;
      if (body.city_lat !== undefined) updates[`city_${prefix}_lat`] = body.city_lat;
      if (body.city_lon !== undefined) updates[`city_${prefix}_lon`] = body.city_lon;
      if (body.person_name !== undefined) updates[`person_${prefix}_name`] = body.person_name;
    }

    // Soporte para campos explícitos
    const allowedFields = [
      'person_a_name',
      'city_a_name',
      'city_a_tz',
      'city_a_lat',
      'city_a_lon',
      'person_b_name',
      'city_b_name',
      'city_b_tz',
      'city_b_lat',
      'city_b_lon',
    ];
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updates[field] = body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return sendJson(res, 400, {
        error: 'Debes proporcionar al menos un campo válido para actualizar.',
      });
    }

    // Validación de campos
    for (const [key, value] of Object.entries(updates)) {
      if (key.endsWith('_lat') || key.endsWith('_lon')) {
        const num = Number(value);
        if (!Number.isFinite(num)) {
          return sendJson(res, 400, { error: `El campo ${key} debe ser un número válido.` });
        }
        if (key.endsWith('_lat') && (num < -90 || num > 90)) {
          return sendJson(res, 400, { error: 'La latitud debe estar entre -90 y 90.' });
        }
        if (key.endsWith('_lon') && (num < -180 || num > 180)) {
          return sendJson(res, 400, { error: 'La longitud debe estar entre -180 y 180.' });
        }
        updates[key] = Number(num.toFixed(4));
        continue;
      }

      if (typeof value !== 'string' || !value.trim()) {
        return sendJson(res, 400, { error: `El campo ${key} debe ser un texto no vacío.` });
      }
      const trimmed = value.trim();
      if (key.endsWith('_tz')) {
        if (!isValidTimeZone(trimmed)) {
          return sendJson(res, 400, {
            error: `La zona horaria IANA "${trimmed}" no es válida.`,
          });
        }
      } else if (key.startsWith('person_') && trimmed.length > 60) {
        return sendJson(res, 400, {
          error: 'El nombre no puede superar los 60 caracteres.',
        });
      } else if (key.startsWith('city_') && trimmed.length > 120) {
        return sendJson(res, 400, {
          error: 'El nombre de la ciudad no puede superar los 120 caracteres.',
        });
      }
      updates[key] = trimmed;
    }

    try {
      const sql = getSql();
      await ensureSchema(sql);

      const existingRows = await sql`
        SELECT
          person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
          person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon
        FROM board_config
        WHERE id = 1
        LIMIT 1
      `;

      const current = existingRows[0] || {
        person_a_name: 'Persona A',
        city_a_name: 'Turín, IT',
        city_a_tz: 'Europe/Rome',
        city_a_lat: 45.0703,
        city_a_lon: 7.6869,
        person_b_name: 'Persona B',
        city_b_name: 'Cali, CO',
        city_b_tz: 'America/Bogota',
        city_b_lat: 3.4516,
        city_b_lon: -76.532,
      };

      const next = {
        person_a_name: updates.person_a_name ?? current.person_a_name,
        city_a_name: updates.city_a_name ?? current.city_a_name,
        city_a_tz: updates.city_a_tz ?? current.city_a_tz,
        city_a_lat: updates.city_a_lat ?? current.city_a_lat,
        city_a_lon: updates.city_a_lon ?? current.city_a_lon,
        person_b_name: updates.person_b_name ?? current.person_b_name,
        city_b_name: updates.city_b_name ?? current.city_b_name,
        city_b_tz: updates.city_b_tz ?? current.city_b_tz,
        city_b_lat: updates.city_b_lat ?? current.city_b_lat,
        city_b_lon: updates.city_b_lon ?? current.city_b_lon,
      };

      const updated = await sql`
        INSERT INTO board_config (
          id, person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
          person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon, updated_at
        )
        VALUES (
          1,
          ${next.person_a_name},
          ${next.city_a_name},
          ${next.city_a_tz},
          ${next.city_a_lat},
          ${next.city_a_lon},
          ${next.person_b_name},
          ${next.city_b_name},
          ${next.city_b_tz},
          ${next.city_b_lat},
          ${next.city_b_lon},
          NOW()
        )
        ON CONFLICT (id) DO UPDATE SET
          person_a_name = EXCLUDED.person_a_name,
          city_a_name = EXCLUDED.city_a_name,
          city_a_tz = EXCLUDED.city_a_tz,
          city_a_lat = EXCLUDED.city_a_lat,
          city_a_lon = EXCLUDED.city_a_lon,
          person_b_name = EXCLUDED.person_b_name,
          city_b_name = EXCLUDED.city_b_name,
          city_b_tz = EXCLUDED.city_b_tz,
          city_b_lat = EXCLUDED.city_b_lat,
          city_b_lon = EXCLUDED.city_b_lon,
          updated_at = NOW()
        RETURNING
          id, person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
          person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon, updated_at
      `;

      return sendJson(res, 200, { config: updated[0] });
    } catch (error) {
      console.error('PUT /api/board error:', error);
      return sendJson(res, 500, {
        error: error.message || 'No se pudo actualizar la configuración del tablero.',
      });
    }
  }

  res.setHeader('Allow', 'GET, PUT, OPTIONS');
  return sendJson(res, 405, { error: `Método ${req.method} no permitido.` });
}
