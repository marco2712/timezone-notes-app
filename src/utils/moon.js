import { getLocaleForLang, getTranslations } from './i18n.js';

const RAD = Math.PI / 180;
const DAY_MS = 1000 * 60 * 60 * 24;
const J1970 = 2440588;
const J2000 = 2451545;
const OBLIQUITY = RAD * 23.4397;
const SYNODIC_MONTH = 29.53058867;

function toDays(date) {
  return date.valueOf() / DAY_MS - 0.5 + J1970 - J2000;
}

function rightAscension(l, b) {
  return Math.atan2(
    Math.sin(l) * Math.cos(OBLIQUITY) - Math.tan(b) * Math.sin(OBLIQUITY),
    Math.cos(l)
  );
}

function declination(l, b) {
  return Math.asin(
    Math.sin(b) * Math.cos(OBLIQUITY) +
      Math.cos(b) * Math.sin(OBLIQUITY) * Math.sin(l)
  );
}

function solarMeanAnomaly(d) {
  return RAD * (357.5291 + 0.98560028 * d);
}

function eclipticLongitude(M) {
  const C =
    RAD *
    (1.9148 * Math.sin(M) +
      0.02 * Math.sin(2 * M) +
      0.0003 * Math.sin(3 * M));
  const P = RAD * 102.9372;
  return M + C + P + Math.PI;
}

function sunCoords(d) {
  const M = solarMeanAnomaly(d);
  const L = eclipticLongitude(M);
  return {
    dec: declination(L, 0),
    ra: rightAscension(L, 0),
  };
}

function moonCoords(d) {
  const L = RAD * (218.316 + 13.176396 * d);
  const M = RAD * (134.963 + 13.064993 * d);
  const F = RAD * (93.272 + 13.22935 * d);

  const l = L + RAD * 6.289 * Math.sin(M);
  const b = RAD * 5.128 * Math.sin(F);
  const dt = 385001 - 20905 * Math.cos(M);

  return {
    ra: rightAscension(l, b),
    dec: declination(l, b),
    dist: dt,
  };
}

/**
 * Calcula matemáticamente la iluminación lunar, fase (0..1), edad en días
 * y nombre de la fase en el idioma detectado (algoritmo de Jean Meeus / SunCalc).
 */
export function getMoonIllumination(date = new Date(), lang = 'es') {
  const safeDate =
    typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? new Date(`${date}T12:00:00Z`)
      : date instanceof Date
      ? date
      : new Date();

  const d = toDays(safeDate);
  const s = sunCoords(d);
  const m = moonCoords(d);

  const sdist = 149598000;
  const phi = Math.acos(
    Math.min(
      1,
      Math.max(
        -1,
        Math.sin(s.dec) * Math.sin(m.dec) +
          Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra)
      )
    )
  );
  const inc = Math.atan2(sdist * Math.sin(phi), m.dist - sdist * Math.cos(phi));
  const angle = Math.atan2(
    Math.cos(s.dec) * Math.sin(s.ra - m.ra),
    Math.sin(s.dec) * Math.cos(m.dec) -
      Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra)
  );

  const fraction = (1 + Math.cos(inc)) / 2;
  const phase = 0.5 + (0.5 * inc * (angle < 0 ? -1 : 1)) / Math.PI;
  const ageDays = phase * SYNODIC_MONTH;

  return {
    fraction,
    illuminationPercent: Math.round(fraction * 100),
    phase,
    ageDays: Number(ageDays.toFixed(1)),
    phaseName: getMoonPhaseName(phase, lang),
  };
}

export function getMoonPhaseKey(phase) {
  if (phase < 0.03 || phase >= 0.97) return 'new';
  if (phase < 0.22) return 'waxingCrescent';
  if (phase < 0.28) return 'firstQuarter';
  if (phase < 0.47) return 'waxingGibbous';
  if (phase < 0.53) return 'full';
  if (phase < 0.72) return 'waningGibbous';
  if (phase < 0.78) return 'lastQuarter';
  return 'waningCrescent';
}

export function getMoonPhaseName(phase, lang = 'es') {
  const t = getTranslations(lang);
  return t.moonPhases[getMoonPhaseKey(phase)];
}

export function getMoonPhaseNameEs(phase) {
  return getMoonPhaseName(phase, 'es');
}

export function getHemisphereOrientation(lat = 0) {
  return Number(lat) < 0 ? 'south-up' : 'north-up';
}

/**
 * Genera el path SVG de la porción iluminada de la luna para un círculo centrado
 * en (cx, cy) con radio r en vista north-up (rotar 180° para south-up).
 */
export function buildLitMoonPath(phase, cx = 50, cy = 50, r = 44) {
  if (phase <= 0.015 || phase >= 0.985) {
    return '';
  }
  if (phase >= 0.485 && phase <= 0.515) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx} ${cy + r} A ${r} ${r} 0 1 1 ${cx} ${cy - r} Z`;
  }

  const isWaxing = phase < 0.5;
  const outerSweep = isWaxing ? 1 : 0;
  const cosVal = Math.cos(phase * 2 * Math.PI);
  const rx = Math.max(0.01, Math.abs(cosVal) * r);
  const innerSweep = isWaxing ? (cosVal >= 0 ? 0 : 1) : cosVal >= 0 ? 1 : 0;

  return [
    `M ${cx} ${cy - r}`,
    `A ${r} ${r} 0 0 ${outerSweep} ${cx} ${cy + r}`,
    `A ${rx.toFixed(2)} ${r} 0 0 ${innerSweep} ${cx} ${cy - r}`,
    'Z',
  ].join(' ');
}

/**
 * Genera los próximos `count` días (por defecto 30 = un ciclo lunar completo)
 * a partir de `baseIsoDate` ("YYYY-MM-DD") con fase, iluminación y fechas localizadas.
 */
export function getLunarCycleDays(baseIsoDate, count = 30, lang = 'es', locale = null) {
  const safeLocale = locale || getLocaleForLang(lang);
  const startUtc =
    typeof baseIsoDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(baseIsoDate)
      ? new Date(`${baseIsoDate}T12:00:00Z`)
      : new Date();

  const days = [];
  for (let offset = 0; offset < count; offset++) {
    const dt = new Date(startUtc.getTime() + offset * DAY_MS);
    const isoDate = dt.toISOString().slice(0, 10);
    const illum = getMoonIllumination(dt, lang);

    const weekdayRaw = new Intl.DateTimeFormat(safeLocale, {
      timeZone: 'UTC',
      weekday: 'short',
    }).format(dt);
    const monthRaw = new Intl.DateTimeFormat(safeLocale, {
      timeZone: 'UTC',
      month: 'short',
    }).format(dt);
    const shortDateRaw = new Intl.DateTimeFormat(safeLocale, {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
    }).format(dt);

    days.push({
      offset,
      isoDate,
      dayNumber: dt.getUTCDate(),
      weekdayShort: weekdayRaw.replace(/\.$/, ''),
      monthShort: monthRaw.replace(/\.$/, ''),
      shortDateLabel: shortDateRaw,
      ...illum,
      milestone: null,
    });
  }

  // Marcar el día más cercano a cada uno de los 4 hitos principales del ciclo
  const targets = [
    { key: 'new', value: 0 },
    { key: 'firstQuarter', value: 0.25 },
    { key: 'full', value: 0.5 },
    { key: 'lastQuarter', value: 0.75 },
  ];

  for (const target of targets) {
    let bestIdx = -1;
    let bestDist = Infinity;
    days.forEach((day, idx) => {
      let diff = Math.abs(day.phase - target.value);
      if (diff > 0.5) diff = 1 - diff;
      if (diff < bestDist) {
        bestDist = diff;
        bestIdx = idx;
      }
    });
    if (bestIdx >= 0 && bestDist < 0.04) {
      days[bestIdx].milestone = target.key;
    }
  }

  return days;
}

/**
 * Devuelve la próxima luna llena dentro del ciclo de 30 días.
 */
export function findNextFullMoon(cycleDays = []) {
  if (!Array.isArray(cycleDays) || cycleDays.length === 0) return null;
  const milestoneFull = cycleDays.find((d) => d.milestone === 'full');
  if (milestoneFull) return milestoneFull;

  let best = cycleDays[0];
  let bestDist = Math.abs(best.phase - 0.5);
  for (const d of cycleDays) {
    const dist = Math.abs(d.phase - 0.5);
    if (dist < bestDist) {
      best = d;
      bestDist = dist;
    }
  }
  return best;
}
