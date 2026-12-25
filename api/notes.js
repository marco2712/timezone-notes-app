import {
  ensureSchema,
  getSql,
  normalizeSlug,
  parseJsonBody,
  sendJson,
} from './_db.js';
import { isAuthorizedForBoard } from './_boardAuth.js';

const MAX_NOTE_LENGTH = 280;

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return sendJson(res, 200, { ok: true });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return sendJson(res, 405, { error: `Método ${req.method} no permitido.` });
  }

  let body;
  try {
    body = await parseJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: 'JSON inválido en el cuerpo de la petición.' });
  }

  const authorName = typeof body.author_name === 'string' ? body.author_name.trim() : '';
  const content = typeof body.content === 'string' ? body.content.trim() : '';
  const slug =
    typeof body.slug === 'string' && body.slug.trim()
      ? normalizeSlug(body.slug)
      : '';

  if (!slug || slug === 'default') {
    return sendJson(res, 404, { error: 'Debes indicar una pareja válida.' });
  }

  if (!authorName) {
    return sendJson(res, 400, { error: 'Debes indicar quién escribe la nota.' });
  }
  if (authorName.length > 60) {
    return sendJson(res, 400, { error: 'El nombre del autor no puede superar los 60 caracteres.' });
  }
  if (!content) {
    return sendJson(res, 400, { error: 'La nota no puede estar vacía.' });
  }
  if (content.length > MAX_NOTE_LENGTH) {
    return sendJson(res, 400, {
      error: `La nota no puede superar los ${MAX_NOTE_LENGTH} caracteres.`,
    });
  }

  try {
    const sql = getSql();
    await ensureSchema(sql);

    const boards = await sql`
      SELECT id, slug, access_code FROM boards WHERE slug = ${slug} LIMIT 1
    `;
    const board = boards[0];
    if (!board) {
      return sendJson(res, 404, {
        error: `No encontramos el espacio "${slug}".`,
      });
    }

    if (!isAuthorizedForBoard(req, board)) {
      return sendJson(res, 401, {
        error: 'Se requiere el código de acceso para publicar notas en este espacio.',
        requiresAuth: true,
      });
    }

    const inserted = await sql`
      INSERT INTO notes (board_id, author_name, content)
      VALUES (${board.id}, ${authorName}, ${content})
      RETURNING id, board_id, author_name, content, created_at
    `;

    return sendJson(res, 201, { note: inserted[0] });
  } catch (error) {
    console.error('POST /api/notes error:', error);
    return sendJson(res, 500, {
      error: error.message || 'No se pudo guardar la nota en la base de datos.',
    });
  }
}
