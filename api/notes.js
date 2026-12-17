import { ensureSchema, getSql, parseJsonBody, sendJson } from './_db.js';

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
    const inserted = await sql`
      INSERT INTO notes (author_name, content)
      VALUES (${authorName}, ${content})
      RETURNING id, author_name, content, created_at
    `;

    return sendJson(res, 201, { note: inserted[0] });
  } catch (error) {
    console.error('POST /api/notes error:', error);
    return sendJson(res, 500, {
      error: error.message || 'No se pudo guardar la nota en la base de datos.',
    });
  }
}
