import { ensureSchema, getSql, sendJson } from './_db.js';

const ASTRONOMY_API_URL = 'https://api.astronomyapi.com/api/v2/studio/moon-phase';
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function getQueryParams(req) {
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

function isValidIsoDate(dateStr) {
  if (!ISO_DATE_RE.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function sendCachedJson(res, statusCode, payload, cacheControl) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  res.end(JSON.stringify(payload));
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'GET, OPTIONS');
    return sendJson(res, 200, { ok: true });
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, OPTIONS');
    return sendJson(res, 405, { error: `Método ${req.method} no permitido.` });
  }

  const query = getQueryParams(req);
  const rawDate =
    typeof query.date === 'string' && query.date.trim()
      ? query.date.trim()
      : new Date().toISOString().slice(0, 10);

  if (!isValidIsoDate(rawDate)) {
    return sendJson(res, 400, {
      error: 'El parámetro date debe tener formato válido YYYY-MM-DD.',
    });
  }

  const latNum = query.lat !== undefined ? Number(query.lat) : 45.07;
  const lonNum = query.lon !== undefined ? Number(query.lon) : 7.69;

  if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
    return sendJson(res, 400, { error: 'La latitud (lat) debe estar entre -90 y 90.' });
  }
  if (!Number.isFinite(lonNum) || lonNum < -180 || lonNum > 180) {
    return sendJson(res, 400, { error: 'La longitud (lon) debe estar entre -180 y 180.' });
  }

  const roundedLat = Number(latNum.toFixed(2));
  const roundedLon = Number(lonNum.toFixed(2));
  const requestedOrientation =
    typeof query.orientation === 'string' ? query.orientation.trim() : '';
  const orientation =
    requestedOrientation === 'north-up' || requestedOrientation === 'south-up'
      ? requestedOrientation
      : roundedLat < 0
      ? 'south-up'
      : 'north-up';

  const hasDatabase = Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
  let sql = null;

  // 1. Consultar primero en Neon si ya existe en caché para (date, lat, lon, orientation)
  if (hasDatabase) {
    try {
      sql = getSql();
      await ensureSchema(sql);

      const cachedRows = await sql`
        SELECT image_url
        FROM moon_phases
        WHERE obs_date = ${rawDate}::date
          AND lat = ${roundedLat}
          AND lon = ${roundedLon}
          AND orientation = ${orientation}
        LIMIT 1
      `;

      if (cachedRows.length > 0 && cachedRows[0].image_url) {
        return sendCachedJson(
          res,
          200,
          {
            imageUrl: cachedRows[0].image_url,
            date: rawDate,
            lat: roundedLat,
            lon: roundedLon,
            orientation,
            cached: true,
            source: 'astronomyapi',
          },
          'public, max-age=3600, s-maxage=86400'
        );
      }
    } catch (dbErr) {
      console.error('Error al leer caché de fases lunares en Neon:', dbErr);
      sql = null;
    }
  }

  // 2. Si no hay credenciales de AstronomyAPI, devolver fallback limpio para renderizado SVG local
  const appId = process.env.ASTRONOMY_APP_ID?.trim();
  const appSecret = process.env.ASTRONOMY_APP_SECRET?.trim();

  if (!appId || !appSecret) {
    return sendJson(res, 200, {
      imageUrl: null,
      fallback: true,
      configured: false,
      date: rawDate,
      lat: roundedLat,
      lon: roundedLon,
      orientation,
      source: 'local-fallback',
    });
  }

  // 3. Solicitar el gráfico de fase lunar a AstronomyAPI Studio
  const authString = Buffer.from(`${appId}:${appSecret}`).toString('base64');

  try {
    const response = await fetch(ASTRONOMY_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authString}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        format: 'png',
        style: {
          moonStyle: 'default',
          backgroundStyle: 'solid',
          backgroundColor: '#000000',
          headingColor: '#ffffff',
          textColor: '#ffffff',
        },
        observer: {
          latitude: roundedLat,
          longitude: roundedLon,
          date: rawDate,
        },
        view: {
          type: 'portrait-simple',
          orientation,
        },
      }),
    });

    const data = await response.json().catch(() => ({}));
    const imageUrl = data?.data?.imageUrl;

    if (!response.ok || !imageUrl) {
      console.error('AstronomyAPI error:', response.status, data);
      return sendJson(res, 502, {
        error: 'Error al generar la fase lunar en AstronomyAPI.',
        fallback: true,
      });
    }

    // 4. Guardar `imageUrl` en Neon asociado a la fecha, coordenadas y orientación
    if (sql) {
      try {
        await sql`
          INSERT INTO moon_phases (obs_date, lat, lon, orientation, image_url)
          VALUES (${rawDate}::date, ${roundedLat}, ${roundedLon}, ${orientation}, ${imageUrl})
          ON CONFLICT (obs_date, lat, lon, orientation)
          DO UPDATE SET image_url = EXCLUDED.image_url
        `;
      } catch (cacheErr) {
        console.error('Error al guardar fase lunar en caché de Neon:', cacheErr);
      }
    }

    return sendCachedJson(
      res,
      200,
      {
        imageUrl,
        date: rawDate,
        lat: roundedLat,
        lon: roundedLon,
        orientation,
        cached: false,
        source: 'astronomyapi',
      },
      'public, max-age=3600, s-maxage=86400'
    );
  } catch (error) {
    console.error('GET /api/moon-phase error:', error);
    return sendJson(res, 500, {
      error: 'Error al generar la fase lunar.',
      fallback: true,
    });
  }
}
