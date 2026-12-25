const REVERSE_GEOCODE_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

/**
 * Obtiene la zona horaria IANA del dispositivo actual.
 */
export function getDeviceTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Convierte una zona horaria IANA (ej. "America/Bogota") en un nombre de ciudad legible ("Bogota").
 */
export function cityNameFromTimeZone(tz = '') {
  if (!tz || typeof tz !== 'string') return '';
  const parts = tz.split('/');
  const last = parts[parts.length - 1] || tz;
  return last.replace(/_/g, ' ');
}

/**
 * Calcula distancia aproximada en km entre dos coordenadas (Haversine).
 */
export function distanceKm(lat1, lon1, lat2, lon2) {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lon1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lon2)
  ) {
    return Infinity;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Convierte coordenadas (lat, lon) en "Ciudad, CC" usando BigDataCloud (gratis, sin API key, CORS).
 */
export async function reverseGeocodeCity(lat, lon, lang = 'es') {
  try {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      localityLanguage: lang || 'es',
    });
    const res = await fetch(`${REVERSE_GEOCODE_URL}?${params.toString()}`);
    if (!res.ok) return '';
    const data = await res.json();
    const city =
      data.city?.trim() ||
      data.locality?.trim() ||
      data.principalSubdivision?.trim() ||
      '';
    const countryCode = data.countryCode?.trim() || '';
    if (!city) return '';
    return countryCode ? `${city}, ${countryCode}` : city;
  } catch {
    return '';
  }
}

/**
 * Solicita la geolocalización del navegador y devuelve { city_name, city_tz, city_lat, city_lon, source }.
 * Si el usuario rechaza el permiso o no hay GPS, hace fallback a la zona horaria del dispositivo.
 */
export function detectCurrentLocation(lang = 'es') {
  const tz = getDeviceTimeZone();
  const fallbackName = cityNameFromTimeZone(tz) || 'UTC';

  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({
        city_name: fallbackName,
        city_tz: tz,
        city_lat: 0,
        city_lon: 0,
        source: 'timezone',
        permissionDenied: false,
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(4));
        const lon = Number(position.coords.longitude.toFixed(4));
        const geocoded = await reverseGeocodeCity(lat, lon, lang);
        resolve({
          city_name: geocoded || fallbackName,
          city_tz: tz,
          city_lat: lat,
          city_lon: lon,
          source: 'gps',
          permissionDenied: false,
        });
      },
      (err) => {
        resolve({
          city_name: fallbackName,
          city_tz: tz,
          city_lat: 0,
          city_lon: 0,
          source: 'timezone',
          permissionDenied: err?.code === 1,
        });
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000,
      }
    );
  });
}
