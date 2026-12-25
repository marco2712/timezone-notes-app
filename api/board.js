import {
  ensureSchema,
  getQueryParams,
  getSql,
  isValidAccessCode,
  isValidLoginAccessCode,
  isValidSlug,
  isValidTimeZone,
  normalizeAccessCode,
  normalizeSlug,
  parseJsonBody,
  sendJson,
} from './_db.js';
import { createBoardToken, isAuthorizedForBoard } from './_boardAuth.js';

function toPublicBoard(row) {
  if (!row) return null;
  const { access_code: rawCode, ...publicFields } = row;
  return {
    ...publicFields,
    needs_code_upgrade: !isValidAccessCode(rawCode),
  };
}

async function generateUniqueSlug(sql, personA, personB, accessCode) {
  let base = normalizeSlug(`${personA}-${personB}`);
  if (!base || !isValidSlug(base) || base === 'default') {
    base = `pareja-${accessCode}`;
  }
  base = base.slice(0, 40);

  let candidate = base;
  for (let i = 0; i < 20; i++) {
    const existing = await sql`
      SELECT id FROM boards WHERE slug = ${candidate} LIMIT 1
    `;
    if (existing.length === 0) return candidate;
    candidate = i === 0 ? `${base}-${accessCode}` : `${base}-${i + 2}`;
  }
  return `pareja-${accessCode}-${Date.now().toString().slice(-4)}`;
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'GET, POST, PUT, OPTIONS');
    return sendJson(res, 200, { ok: true });
  }

  const query = getQueryParams(req);

  if (req.method === 'GET') {
    const rawSlug = typeof query.slug === 'string' ? query.slug : '';
    const slug = normalizeSlug(rawSlug);

    if (!slug) {
      return sendJson(res, 404, {
        error: 'Espacio no encontrado.',
        notFound: true,
      });
    }

    try {
      const sql = getSql();
      await ensureSchema(sql);

      const boards = await sql`
        SELECT
          id,
          slug,
          access_code,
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
          created_at,
          updated_at
        FROM boards
        WHERE LOWER(TRIM(slug)) = ${slug}
        LIMIT 1
      `;

      const board = boards[0];
      if (!board) {
        return sendJson(res, 404, {
          error: `No encontramos el espacio "${slug}".`,
          notFound: true,
        });
      }

      if (!isAuthorizedForBoard(req, board)) {
        return sendJson(res, 401, {
          error: 'Ingresa el código de 4 dígitos para acceder a este espacio.',
          requiresAuth: true,
          slug: board.slug,
        });
      }

      const recentNotes = await sql`
        SELECT id, board_id, author_name, content, created_at
        FROM notes
        WHERE board_id = ${board.id}
        ORDER BY created_at DESC, id DESC
        LIMIT 5
      `;

      const recentEmojis = await sql`
        SELECT id, board_id, sender_side, sender_name, emoji, created_at
        FROM emoji_bursts
        WHERE board_id = ${board.id}
        ORDER BY id DESC
        LIMIT 10
      `;

      return sendJson(res, 200, {
        config: toPublicBoard(board),
        latestNote: recentNotes[0] || null,
        recentNotes,
        recentEmojis,
      });
    } catch (error) {
      console.error('GET /api/board error:', error);
      return sendJson(res, 500, {
        error: error.message || 'No se pudo cargar la configuración del tablero.',
      });
    }
  }

  if (req.method === 'POST') {
    let body;
    try {
      body = await parseJsonBody(req);
    } catch {
      return sendJson(res, 400, { error: 'JSON inválido en el cuerpo de la petición.' });
    }

    const action = typeof body.action === 'string' ? body.action.trim() : 'create';

    // Ingresar a una pareja existente mediante código (2 letras + 4 números, o 4 dígitos heredados)
    if (action === 'enter') {
      const code = normalizeAccessCode(body.access_code);
      const targetSlug =
        typeof body.slug === 'string' && body.slug.trim()
          ? normalizeSlug(body.slug)
          : '';

      if (!isValidLoginAccessCode(code)) {
        return sendJson(res, 400, {
          error: 'El código debe tener 2 letras y 4 números (ej. AB1234).',
        });
      }

      try {
        const sql = getSql();
        await ensureSchema(sql);

        let matchedBoard = null;

        if (targetSlug) {
          const slugRows = await sql`
            SELECT
              id, slug, access_code,
              person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
              person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon,
              created_at, updated_at
            FROM boards
            WHERE LOWER(TRIM(slug)) = ${targetSlug}
            LIMIT 1
          `;
          if (slugRows.length === 0) {
            return sendJson(res, 404, {
              error: 'Espacio no encontrado.',
              notFound: true,
            });
          }
          if (normalizeAccessCode(slugRows[0].access_code) === code) {
            matchedBoard = slugRows[0];
          }
        } else {
          const codeRows = await sql`
            SELECT
              id, slug, access_code,
              person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
              person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon,
              created_at, updated_at
            FROM boards
            WHERE UPPER(TRIM(COALESCE(access_code, ''))) = ${code}
            ORDER BY updated_at DESC, id DESC
            LIMIT 1
          `;
          if (codeRows.length > 0) {
            matchedBoard = codeRows[0];
          }
        }

        if (!matchedBoard) {
          return sendJson(res, 401, {
            error: 'Código de acceso incorrecto.',
          });
        }

        const recentNotes = await sql`
          SELECT id, board_id, author_name, content, created_at
          FROM notes
          WHERE board_id = ${matchedBoard.id}
          ORDER BY created_at DESC, id DESC
          LIMIT 5
        `;

        const recentEmojis = await sql`
          SELECT id, board_id, sender_side, sender_name, emoji, created_at
          FROM emoji_bursts
          WHERE board_id = ${matchedBoard.id}
          ORDER BY id DESC
          LIMIT 10
        `;

        const boardToken = createBoardToken(matchedBoard);
        return sendJson(res, 200, {
          slug: matchedBoard.slug,
          board: toPublicBoard(matchedBoard),
          latestNote: recentNotes[0] || null,
          recentNotes,
          recentEmojis,
          boardToken,
        });
      } catch (error) {
        console.error('POST /api/board enter error:', error);
        return sendJson(res, 500, {
          error: error.message || 'No se pudo verificar el código.',
        });
      }
    }

    // Crear nueva pareja con 2 nombres y código (2 letras + 4 números)
    if (action === 'create') {
      const personA = typeof body.person_a_name === 'string' ? body.person_a_name.trim() : '';
      const cityA = typeof body.city_a_name === 'string' ? body.city_a_name.trim() : '';
      const tzA = typeof body.city_a_tz === 'string' ? body.city_a_tz.trim() : '';
      const latA = body.city_a_lat !== undefined && body.city_a_lat !== null ? Number(body.city_a_lat) : 0;
      const lonA = body.city_a_lon !== undefined && body.city_a_lon !== null ? Number(body.city_a_lon) : 0;

      const personB = typeof body.person_b_name === 'string' ? body.person_b_name.trim() : '';
      const cityB = typeof body.city_b_name === 'string' ? body.city_b_name.trim() : '';
      const tzB = typeof body.city_b_tz === 'string' ? body.city_b_tz.trim() : '';
      const latB = body.city_b_lat !== undefined && body.city_b_lat !== null ? Number(body.city_b_lat) : 0;
      const lonB = body.city_b_lon !== undefined && body.city_b_lon !== null ? Number(body.city_b_lon) : 0;

      const code = normalizeAccessCode(body.access_code);

      if (!personA || personA.length > 60) {
        return sendJson(res, 400, { error: 'Escribe el nombre de la primera persona (máx. 60 caracteres).' });
      }
      if (!personB || personB.length > 60) {
        return sendJson(res, 400, { error: 'Escribe el nombre de la segunda persona (máx. 60 caracteres).' });
      }
      if (tzA && !isValidTimeZone(tzA)) {
        return sendJson(res, 400, { error: 'Zona horaria inválida para la primera persona.' });
      }
      if (tzB && !isValidTimeZone(tzB)) {
        return sendJson(res, 400, { error: 'Zona horaria inválida para la segunda persona.' });
      }
      if (!Number.isFinite(latA) || latA < -90 || latA > 90 || !Number.isFinite(lonA) || lonA < -180 || lonA > 180) {
        return sendJson(res, 400, { error: 'Coordenadas inválidas para la primera ciudad.' });
      }
      if (!Number.isFinite(latB) || latB < -90 || latB > 90 || !Number.isFinite(lonB) || lonB < -180 || lonB > 180) {
        return sendJson(res, 400, { error: 'Coordenadas inválidas para la segunda ciudad.' });
      }
      if (!isValidAccessCode(code)) {
        return sendJson(res, 400, { error: 'El código debe tener 2 letras y 4 números (ej. AB1234).' });
      }

      try {
        const sql = getSql();
        await ensureSchema(sql);

        const existingCode = await sql`
          SELECT id FROM boards WHERE UPPER(TRIM(COALESCE(access_code, ''))) = ${code} LIMIT 1
        `;
        if (existingCode.length > 0) {
          return sendJson(res, 409, {
            error: 'Por favor, selecciona otro código.',
          });
        }

        const slug = await generateUniqueSlug(sql, personA, personB, code.toLowerCase());

        const inserted = await sql`
          INSERT INTO boards (
            slug, access_code,
            person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
            person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon
          )
          VALUES (
            ${slug}, ${code},
            ${personA}, ${cityA}, ${tzA}, ${Number(latA.toFixed(4))}, ${Number(lonA.toFixed(4))},
            ${personB}, ${cityB}, ${tzB}, ${Number(latB.toFixed(4))}, ${Number(lonB.toFixed(4))}
          )
          RETURNING
            id, slug, access_code,
            person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
            person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon,
            created_at, updated_at
        `;

        const boardToken = createBoardToken(inserted[0]);
        return sendJson(res, 201, {
          slug: inserted[0].slug,
          board: toPublicBoard(inserted[0]),
          boardToken,
        });
      } catch (error) {
        console.error('POST /api/board create error:', error);
        return sendJson(res, 500, {
          error: error.message || 'No se pudo crear la pareja.',
        });
      }
    }

    // Enviar ráfaga de emojis voladores para que aparezcan a la pareja
    if (action === 'send_emoji') {
      const targetSlug =
        typeof body.slug === 'string' && body.slug.trim()
          ? normalizeSlug(body.slug)
          : '';
      const emoji = typeof body.emoji === 'string' ? body.emoji.trim() : '';
      const senderSide = body.sender_side === 'b' ? 'b' : 'a';
      const senderName =
        typeof body.sender_name === 'string' ? body.sender_name.trim().slice(0, 60) : '';

      if (!targetSlug) {
        return sendJson(res, 404, { error: 'Espacio no encontrado.', notFound: true });
      }
      if (!emoji || emoji.length > 16) {
        return sendJson(res, 400, { error: 'Emoji inválido.' });
      }

      try {
        const sql = getSql();
        await ensureSchema(sql);

        const boards = await sql`
          SELECT id, slug, access_code, person_a_name, person_b_name
          FROM boards
          WHERE LOWER(TRIM(slug)) = ${targetSlug}
          LIMIT 1
        `;
        const board = boards[0];
        if (!board) {
          return sendJson(res, 404, { error: 'Espacio no encontrado.', notFound: true });
        }
        if (!isAuthorizedForBoard(req, board)) {
          return sendJson(res, 401, {
            error: 'Se requiere el código de acceso para enviar emojis.',
            requiresAuth: true,
          });
        }

        const resolvedName =
          senderName || (senderSide === 'b' ? board.person_b_name : board.person_a_name);

        const inserted = await sql`
          INSERT INTO emoji_bursts (board_id, sender_side, sender_name, emoji)
          VALUES (${board.id}, ${senderSide}, ${resolvedName}, ${emoji})
          RETURNING id, board_id, sender_side, sender_name, emoji, created_at
        `;

        return sendJson(res, 201, { burst: inserted[0] });
      } catch (error) {
        console.error('POST /api/board send_emoji error:', error);
        return sendJson(res, 500, {
          error: error.message || 'No se pudo enviar el emoji.',
        });
      }
    }

    // Actualizar código heredado (4 dígitos) o cambiarlo al nuevo formato (2 letras + 4 números)
    if (action === 'upgrade_code') {
      const targetSlug =
        typeof body.slug === 'string' && body.slug.trim()
          ? normalizeSlug(body.slug)
          : '';
      const newCode = normalizeAccessCode(body.access_code);

      if (!targetSlug) {
        return sendJson(res, 404, { error: 'Espacio no encontrado.', notFound: true });
      }
      if (!isValidAccessCode(newCode)) {
        return sendJson(res, 400, {
          error: 'El código debe tener 2 letras y 4 números (ej. SM2412).',
        });
      }

      try {
        const sql = getSql();
        await ensureSchema(sql);

        const boards = await sql`
          SELECT
            id, slug, access_code,
            person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
            person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon,
            created_at, updated_at
          FROM boards
          WHERE LOWER(TRIM(slug)) = ${targetSlug}
          LIMIT 1
        `;
        const board = boards[0];
        if (!board) {
          return sendJson(res, 404, { error: 'Espacio no encontrado.', notFound: true });
        }
        if (!isAuthorizedForBoard(req, board)) {
          return sendJson(res, 401, {
            error: 'Se requiere el código de acceso para actualizar este espacio.',
            requiresAuth: true,
          });
        }

        const existingCode = await sql`
          SELECT id FROM boards
          WHERE UPPER(TRIM(COALESCE(access_code, ''))) = ${newCode}
            AND id <> ${board.id}
          LIMIT 1
        `;
        if (existingCode.length > 0) {
          return sendJson(res, 409, {
            error: 'Por favor, selecciona otro código.',
          });
        }

        const updated = await sql`
          UPDATE boards
          SET access_code = ${newCode}, updated_at = NOW()
          WHERE id = ${board.id}
          RETURNING
            id, slug, access_code,
            person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
            person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon,
            created_at, updated_at
        `;

        const boardToken = createBoardToken(updated[0]);
        return sendJson(res, 200, {
          board: toPublicBoard(updated[0]),
          boardToken,
        });
      } catch (error) {
        console.error('POST /api/board upgrade_code error:', error);
        return sendJson(res, 500, {
          error: error.message || 'No se pudo actualizar el código.',
        });
      }
    }

    return sendJson(res, 400, { error: `Acción "${action}" no soportada.` });
  }

  if (req.method === 'PUT') {
    let body;
    try {
      body = await parseJsonBody(req);
    } catch {
      return sendJson(res, 400, { error: 'JSON inválido en el cuerpo de la petición.' });
    }

    const rawSlug =
      typeof body.slug === 'string'
        ? body.slug
        : typeof query.slug === 'string'
        ? query.slug
        : '';
    const slug = normalizeSlug(rawSlug);

    if (!slug) {
      return sendJson(res, 404, {
        error: 'Espacio no encontrado.',
        notFound: true,
      });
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
          id, slug, access_code,
          person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
          person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon
        FROM boards
        WHERE LOWER(TRIM(slug)) = ${slug}
        LIMIT 1
      `;

      const current = existingRows[0];
      if (!current) {
        return sendJson(res, 404, {
          error: `No encontramos el espacio "${slug}".`,
          notFound: true,
        });
      }

      if (!isAuthorizedForBoard(req, current)) {
        return sendJson(res, 401, {
          error: 'Se requiere el código de acceso para modificar este espacio.',
          requiresAuth: true,
        });
      }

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
        UPDATE boards
        SET
          person_a_name = ${next.person_a_name},
          city_a_name = ${next.city_a_name},
          city_a_tz = ${next.city_a_tz},
          city_a_lat = ${next.city_a_lat},
          city_a_lon = ${next.city_a_lon},
          person_b_name = ${next.person_b_name},
          city_b_name = ${next.city_b_name},
          city_b_tz = ${next.city_b_tz},
          city_b_lat = ${next.city_b_lat},
          city_b_lon = ${next.city_b_lon},
          updated_at = NOW()
        WHERE id = ${current.id}
        RETURNING
          id, slug, access_code,
          person_a_name, city_a_name, city_a_tz, city_a_lat, city_a_lon,
          person_b_name, city_b_name, city_b_tz, city_b_lat, city_b_lon,
          created_at, updated_at
      `;

      return sendJson(res, 200, { config: toPublicBoard(updated[0]) });
    } catch (error) {
      console.error('PUT /api/board error:', error);
      return sendJson(res, 500, {
        error: error.message || 'No se pudo actualizar la configuración del tablero.',
      });
    }
  }

  res.setHeader('Allow', 'GET, POST, PUT, OPTIONS');
  return sendJson(res, 405, { error: `Método ${req.method} no permitido.` });
}
