/**
 * Obtiene la hora, minutos, segundos, fecha corta y estado día/noche
 * usando Intl.DateTimeFormat para respetar automáticamente el horario de verano (DST).
 */
export function getTimeDetails(date, timeZone) {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : 'UTC';

  const timeParts = new Intl.DateTimeFormat('es-ES', {
    timeZone: safeTz,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const partMap = Object.fromEntries(timeParts.map((p) => [p.type, p.value]));
  const hours = partMap.hour ?? '00';
  const minutes = partMap.minute ?? '00';
  const seconds = partMap.second ?? '00';
  const hourNum = parseInt(hours, 10);
  const isDay = hourNum >= 6 && hourNum < 20;

  const dateRaw = new Intl.DateTimeFormat('es-ES', {
    timeZone: safeTz,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date);

  const dateLabel = dateRaw.charAt(0).toUpperCase() + dateRaw.slice(1);

  let tzShort = '';
  try {
    const tzParts = new Intl.DateTimeFormat('es-ES', {
      timeZone: safeTz,
      timeZoneName: 'short',
    }).formatToParts(date);
    tzShort = tzParts.find((p) => p.type === 'timeZoneName')?.value ?? '';
  } catch {
    tzShort = '';
  }

  return {
    hours,
    minutes,
    seconds,
    hourNum,
    isDay,
    dateLabel,
    tzShort,
  };
}

export function isValidTimeZone(tz) {
  if (!tz || typeof tz !== 'string') return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Calcula el desfase UTC exacto en minutos para una zona horaria IANA
 * en el instante dado (respetando cambios de horario de verano).
 */
export function getUtcOffsetMinutes(date, timeZone) {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, Number(p.value)]));
  const asUtc = Date.UTC(
    map.year,
    map.month - 1,
    map.day,
    map.hour,
    map.minute,
    map.second
  );
  const utcNow = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds()
  );

  return Math.round((asUtc - utcNow) / 60000);
}

/**
 * Devuelve la diferencia horaria exacta de Ciudad B respecto a Ciudad A
 * (ej. "-6 h", "+6 h", "0 h", "+5 h 30 m").
 */
export function formatTimeDifference(date, tzA, tzB) {
  const offsetA = getUtcOffsetMinutes(date, tzA);
  const offsetB = getUtcOffsetMinutes(date, tzB);
  const diffMin = offsetB - offsetA;

  if (diffMin === 0) return '0 h';

  const sign = diffMin > 0 ? '+' : '-';
  const absMin = Math.abs(diffMin);
  const hours = Math.floor(absMin / 60);
  const mins = absMin % 60;

  if (mins === 0) {
    return `${sign}${hours} h`;
  }
  return `${sign}${hours} h ${mins} m`;
}

/**
 * Formatea una fecha ISO de nota con tiempo relativo y hora local del dispositivo.
 */
export function formatNoteTimestamp(isoString, now = new Date()) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const diffSec = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));

  let relative;
  if (diffSec < 45) {
    relative = 'hace un momento';
  } else if (diffSec < 3600) {
    const mins = Math.floor(diffSec / 60);
    relative = `hace ${mins} min`;
  } else if (diffSec < 86400) {
    const hrs = Math.floor(diffSec / 3600);
    relative = hrs === 1 ? 'hace 1 h' : `hace ${hrs} h`;
  } else {
    const days = Math.floor(diffSec / 86400);
    relative = days === 1 ? 'ayer' : `hace ${days} días`;
  }

  const localTime = new Intl.DateTimeFormat('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);

  return `${relative} · ${localTime}`;
}
