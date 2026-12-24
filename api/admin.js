import {
  ensureSchema,
  getQueryParams,
  getSql,
  isValidAccessCode,
  isValidSlug,
  isValidTimeZone,
  normalizeSlug,
  parseJsonBody,
  sendJson,
} from './_db.js';
import {
  createAdminToken,
  isAdminConfigured,
  isAuthorizedAdminRequest,
  verifyAdminPassword,
} from './_adminAuth.js';

function validateBoardPayload(body, { requireSlug = true } = {}) {
  const errors = [];

  const personA = typeof body.person_a_name === 'string' ? body.person_a_name.trim() : '';
  const cityA = typeof body.city_a_name === 'string' ? body.city_a_name.trim() : '';
  const tzA = typeof body.city_a_tz === 'string' ? body.city_a_tz.trim() : '';
  const latA = body.city_a_lat !== undefined ? Number(body.city_a_lat) : 45.0703;
  const lonA = body.city_a_lon !== undefined ? Number(body.city_a_lon) : 7.6869;

  const personB = typeof body.person_b_name === 'string' ? body.person_b_name.trim() : '';
  const cityB = typeof body.city_b_name === 'string' ? body.city_b_name.trim() : '';
  const tzB = typeof body.city_b_tz === 'string' ? body.city_b_tz.trim() : '';
  const latB = body.city_b_lat !== undefined ? Number(body.city_b_lat) : 3.4516;
  const lonB = body.city_b_lon !== undefined ? Number(body.city_b_lon) : -76.532;

  const rawSlug = typeof body.slug === 'string' ? normalizeSlug(body.slug) : '';
  const accessCode = typeof body.access_code === 'string' ? body.access_code.trim() : '';

  if (requireSlug) {
    if (!rawSlug || rawSlug === 'default' || !isValidSlug(rawSlug)) {
      errors.push(
        'El enlace (slug) debe tener entre 2 y 48 caracteres (solo letras minúsculas, números y guiones) y no puede ser una palabra reservada.'
      );
    }
  } else if (rawSlug && !isValidSlug(rawSlug)) {
    errors.push('El enlace (slug) no tiene un formato válido o usa una palabra reservada.');
  }

  if (!isValidAccessCode(accessCode)) {
    errors.push('El código de acceso debe tener exactamente 4 dígitos numéricos.');
  }

  if (!personA || personA.length > 60) errors.push('El nombre de Persona A es obligatorio (máx. 60 caracteres).');
  if (!personB || personB.length > 60) errors.push('El nombre de Persona B es obligatorio (máx. 60 caracteres).');
  if (!cityA || cityA.length > 120) errors.push('La ciudad de Persona A es obligatoria.');
  if (!cityB || cityB.length > 120) errors.push('La ciudad de Persona B es obligatoria.');
  if (!isValidTimeZone(tzA)) errors.push(`La zona horaria "${tzA}" de Persona A no es válida.`);
  if (!isValidTimeZone(tzB)) errors.push(`La zona horaria "${tzB}" de Persona B no es válida.`);
  if (!Number.isFinite(latA) || latA < -90 || latA > 90) errors.push('Latitud de Ciudad A inválida.');
  if (!Number.isFinite(lonA) || lonA < -180 || lonA > 180) errors.push('Longitud de Ciudad A inválida.');
  if (!Number.isFinite(latB) || latB < -90 || latB > 90) errors.push('Latitud de Ciudad B inválida.');
  if (!Number.isFinite(lonB) || lonB < -180 || lonB > 180) errors.push('Longitud de Ciudad B inválida.');

  if (errors.length > 0) {
    return { error: errors[0] };
  }

  return {
    data: {
      slug: rawSlug,
      access_code: accessCode,
      person_a_name: personA,
      city_a_name: cityA,
      city_a_tz: tzA,
      city_a_lat: Number(latA.toFixed(4)),
      city_a_lon: Number(lonA.toFixed(4)),
      person_b_name: personB,
      city_b_name: cityB,
      city_b_tz: tzB,
      city_b_lat: Number(latB.toFixed(4)),
      city_b_lon: Number(lonB.toFixed(4)),
    },
  };
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'GET, POST, PUT, DELETE, OPTIONS');
    return sendJson(res, 200, { ok: true });
  }

  const query = getQueryParams(req);

  // Verificación rápida de estado de configuración y sesión
  if (req.method === 'GET' && query.check === '1') {
    const configured = isAdminConfigured();
    return sendJson(res, 200, {
      configured,
      authenticated: configured && isAuthorizedAdminRequest(req),
    });
  }

  // Inicio de sesión del administrador
  if (req.method === 'POST') {
    let body;
    try {
      body = await parseJsonBody(req);
    } catch {
      return sendJson(res, 400, { error: 'JSON inválido en el cuerpo de la petición.' });
    }

    if (body.action === 'login') {
      if (!isAdminConfigured()) {
        return sendJson(res, 503, {
          configured: false,
          error: 'Configura la variable de entorno ADMIN_PASSWORD en Vercel para activar /admin.',
        });
      }

      if (!verifyAdminPassword(body.password)) {
        return sendJson(res, 401, { error: 'Contraseña de administrador incorrecta.' });
      }

      const token = createAdminToken();
      return sendJson(res, 200, { token, expiresInHours: 24 });
    }

    // Crear nueva pareja / tablero (requiere sesión admin)
    if (!isAdminConfigured()) {
      return sendJson(res, 503, {
        configured: false,
        error: 'Configura la variable de entorno ADMIN_PASSWORD en Vercel.',
      });
    }
    if (!isAuthorizedAdminRequest(req)) {
      return sendJson(res, 401, { error: 'Sesión de administrador no autorizada o expirada.' });
    }

    const validated = validateBoardPayload(body, { requireSlug: true });
    if (validated.error) {
      return sendJson(res, 400, { error: validated.error });
    }

    try {
      const sql = getSql();
      await ensureSchema(sql);
      const d = validated.data;

      const inserted = await sql`
        INSERT INTO boards (
          slug, access_code,
          person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
          person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon
        )
        VALUES (
          ${d.slug}, ${d.access_code},
          ${d.person_a_name}, ${d.city_a_name}, ${d.city_a_tz}, ${d.city_a_lat}, ${d.city_a_lon},
          ${d.person_b_name}, ${d.city_b_name}, ${d.city_b_tz}, ${d.city_b_lat}, ${d.city_b_lon}
        )
        RETURNING
          id, slug, access_code,
          person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
          person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon,
          created_at, updated_at
      `;

      return sendJson(res, 201, {
        board: { ...inserted[0], notes_count: 0, last_note_at: null },
      });
    } catch (error) {
      if (error?.code === '23505') {
        const isCodeConflict = String(error?.constraint || error?.detail || '').includes('access_code');
        return sendJson(res, 409, {
          error: isCodeConflict
            ? `El código "${validated.data.access_code}" ya está en uso por otra pareja.`
            : `Ya existe una pareja con el enlace "/${validated.data.slug}". Elige otro.`,
        });
      }
      console.error('POST /api/admin create_board error:', error);
      return sendJson(res, 500, {
        error: error.message || 'No se pudo crear la pareja.',
      });
    }
  }

  // Todas las demás operaciones requieren ADMIN_PASSWORD configurada y sesión válida
  if (!isAdminConfigured()) {
    return sendJson(res, 503, {
      configured: false,
      error: 'Configura la variable de entorno ADMIN_PASSWORD en Vercel.',
    });
  }
  if (!isAuthorizedAdminRequest(req)) {
    return sendJson(res, 401, { error: 'Sesión de administrador no autorizada o expirada.' });
  }

  if (req.method === 'GET') {
    try {
      const sql = getSql();
      await ensureSchema(sql);

      const boards = await sql`
        SELECT
          b.id,
          b.slug,
          b.access_code,
          b.person_a_name,
          b.city_a_name,
          b.city_a_tz,
          b.city_a_lat,
          b.city_a_lon,
          b.person_b_name,
          b.city_b_name,
          b.city_b_tz,
          b.city_b_lat,
          b.city_b_lon,
          b.created_at,
          b.updated_at,
          COUNT(n.id)::int AS notes_count,
          MAX(n.created_at) AS last_note_at
        FROM boards b
        LEFT JOIN notes n ON n.board_id = b.id
        GROUP BY b.id
        ORDER BY (b.slug = 'default') DESC, b.created_at DESC, b.id DESC
      `;

      const boardIdFilter =
        query.boardId && Number.isInteger(Number(query.boardId))
          ? Number(query.boardId)
          : null;

      const notes = boardIdFilter
        ? await sql`
            SELECT
              n.id,
              n.board_id,
              n.author_name,
              n.content,
              n.created_at,
              b.slug AS board_slug,
              b.person_a_name,
              b.person_b_name
            FROM notes n
            JOIN boards b ON b.id = n.board_id
            WHERE n.board_id = ${boardIdFilter}
            ORDER BY n.created_at DESC, n.id DESC
            LIMIT 500
          `
        : await sql`
            SELECT
              n.id,
              n.board_id,
              n.author_name,
              n.content,
              n.created_at,
              b.slug AS board_slug,
              b.person_a_name,
              b.person_b_name
            FROM notes n
            JOIN boards b ON b.id = n.board_id
            ORDER BY n.created_at DESC, n.id DESC
            LIMIT 500
          `;

      const totalNotes = boards.reduce((acc, b) => acc + Number(b.notes_count || 0), 0);

      return sendJson(res, 200, {
        boards,
        notes,
        stats: {
          totalBoards: boards.length,
          totalNotes,
        },
      });
    } catch (error) {
      console.error('GET /api/admin error:', error);
      return sendJson(res, 500, {
        error: error.message || 'No se pudieron cargar los datos de administración.',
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

    const boardId = Number(body.id);
    if (!Number.isInteger(boardId) || boardId <= 0) {
      return sendJson(res, 400, { error: 'ID de pareja inválido.' });
    }

    const validated = validateBoardPayload(body, { requireSlug: false });
    if (validated.error) {
      return sendJson(res, 400, { error: validated.error });
    }

    try {
      const sql = getSql();
      await ensureSchema(sql);

      const existingRows = await sql`
        SELECT id, slug FROM boards WHERE id = ${boardId} LIMIT 1
      `;
      const existing = existingRows[0];
      if (!existing) {
        return sendJson(res, 404, { error: 'La pareja indicada no existe.' });
      }

      const d = validated.data;
      const nextSlug =
        existing.slug === 'default' ? 'default' : d.slug || existing.slug;

      const updated = await sql`
        UPDATE boards
        SET
          slug = ${nextSlug},
          access_code = ${d.access_code},
          person_a_name = ${d.person_a_name},
          city_a_name = ${d.city_a_name},
          city_a_tz = ${d.city_a_tz},
          city_a_lat = ${d.city_a_lat},
          city_a_lon = ${d.city_a_lon},
          person_b_name = ${d.person_b_name},
          city_b_name = ${d.city_b_name},
          city_b_tz = ${d.city_b_tz},
          city_b_lat = ${d.city_b_lat},
          city_b_lon = ${d.city_b_lon},
          updated_at = NOW()
        WHERE id = ${boardId}
        RETURNING
          id, slug, access_code,
          person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
          person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon,
          created_at, updated_at
      `;

      return sendJson(res, 200, { board: updated[0] });
    } catch (error) {
      if (error?.code === '23505') {
        const isCodeConflict = String(error?.constraint || error?.detail || '').includes('access_code');
        return sendJson(res, 409, {
          error: isCodeConflict
            ? `El código "${validated.data.access_code}" ya está en uso por otra pareja.`
            : `Ya existe otra pareja con el enlace "/${validated.data.slug}".`,
        });
      }
      console.error('PUT /api/admin error:', error);
      return sendJson(res, 500, {
        error: error.message || 'No se pudo actualizar la pareja.',
      });
    }
  }

  if (req.method === 'DELETE') {
    const type = query.type;
    const id = Number(query.id);

    if (!Number.isInteger(id) || id <= 0) {
      return sendJson(res, 400, { error: 'ID inválido para eliminar.' });
    }

    try {
      const sql = getSql();
      await ensureSchema(sql);

      if (type === 'note') {
        const deleted = await sql`
          DELETE FROM notes WHERE id = ${id} RETURNING id
        `;
        if (deleted.length === 0) {
          return sendJson(res, 404, { error: 'El mensaje no existe.' });
        }
        return sendJson(res, 200, { deletedId: id, type: 'note' });
      }

      if (type === 'board') {
        const existing = await sql`
          SELECT id, slug FROM boards WHERE id = ${id} LIMIT 1
        `;
        if (existing.length === 0) {
          return sendJson(res, 404, { error: 'La pareja no existe.' });
        }
        if (existing[0].slug === 'default') {
          return sendJson(res, 400, {
            error: 'No se puede eliminar el tablero principal ("/"). Puedes editarlo o borrar sus notas.',
          });
        }

        await sql`DELETE FROM boards WHERE id = ${id}`;
        return sendJson(res, 200, { deletedId: id, type: 'board' });
      }

      return sendJson(res, 400, { error: 'Debes indicar type=board o type=note.' });
    } catch (error) {
      console.error('DELETE /api/admin error:', error);
      return sendJson(res, 500, {
        error: error.message || 'No se pudo completar la eliminación.',
      });
    }
  }

  res.setHeader('Allow', 'GET, POST, PUT, DELETE, OPTIONS');
  return sendJson(res, 405, { error: `Método ${req.method} no permitido.` });
}
