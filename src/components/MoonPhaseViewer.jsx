import React, { useEffect, useId, useMemo, useState } from 'react';
import { getTranslations } from '../utils/i18n.js';
import {
  buildLitMoonPath,
  getHemisphereOrientation,
  getMoonIllumination,
} from '../utils/moon.js';

// Caché en memoria en el cliente para evitar llamadas repetidas
const clientMoonCache = new Map();

function MoonFallbackSvg({ phase, orientation, isDark, ariaLabel }) {
  const clipId = useId();
  const litPath = buildLitMoonPath(phase, 50, 50, 44);
  const isSouthUp = orientation === 'south-up';

  return (
    <svg
      viewBox="0 0 100 100"
      className="w-full h-full block"
      role="img"
      aria-label={ariaLabel}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="50" cy="50" r="44" />
        </clipPath>
        <radialGradient id={`${clipId}-lit`} cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor={isDark ? '#F7F4E9' : '#FFFDF6'} />
          <stop offset="70%" stopColor={isDark ? '#E4DFCD' : '#ECE6D4'} />
          <stop offset="100%" stopColor={isDark ? '#CFC8B4' : '#D9D2BE'} />
        </radialGradient>
        <radialGradient id={`${clipId}-dark`} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#1A2238" />
          <stop offset="100%" stopColor="#0C111E" />
        </radialGradient>
      </defs>

      {/* Fondo de cielo nocturno circular */}
      <circle cx="50" cy="50" r="50" fill="#090D18" />

      <g transform={isSouthUp ? 'rotate(180 50 50)' : undefined}>
        {/* Disco lunar en sombra */}
        <circle cx="50" cy="50" r="44" fill={`url(#${clipId}-dark)`} />

        {/* Porción iluminada */}
        {litPath && (
          <g clipPath={`url(#${clipId})`}>
            <path d={litPath} fill={`url(#${clipId}-lit)`} />
            {/* Cráteres sutiles visibles sobre la superficie iluminada */}
            <g fill="#B9B19C" fillOpacity="0.22">
              <circle cx="37" cy="34" r="6.5" />
              <circle cx="63" cy="40" r="9" />
              <circle cx="53" cy="64" r="7.5" />
              <circle cx="34" cy="58" r="4.5" />
              <circle cx="67" cy="63" r="4" />
              <circle cx="48" cy="25" r="3.5" />
            </g>
          </g>
        )}
      </g>

      {/* Borde sutil del disco */}
      <circle
        cx="50"
        cy="50"
        r="44"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.12"
        strokeWidth="1"
      />
    </svg>
  );
}

export function MoonPhaseViewer({
  date,
  lat = 45.0703,
  lon = 7.6869,
  isDark = false,
  size = 'default',
  lang = 'es',
}) {
  const t = getTranslations(lang);
  const roundedLat = Number(Number(lat ?? 45.07).toFixed(2));
  const roundedLon = Number(Number(lon ?? 7.69).toFixed(2));
  const orientation = getHemisphereOrientation(roundedLat);
  const cacheKey = `${date}|${roundedLat}|${roundedLon}|${orientation}`;

  const [moonImage, setMoonImage] = useState(() => clientMoonCache.get(cacheKey) ?? null);
  const [imageBroken, setImageBroken] = useState(false);
  const [loading, setLoading] = useState(() => !clientMoonCache.has(cacheKey));

  const moonInfo = useMemo(() => getMoonIllumination(date, lang), [date, lang]);

  useEffect(() => {
    setImageBroken(false);

    if (clientMoonCache.has(cacheKey)) {
      setMoonImage(clientMoonCache.get(cacheKey));
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let active = true;

    async function fetchMoon() {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          date,
          lat: String(roundedLat),
          lon: String(roundedLon),
          orientation,
        });
        const res = await fetch(`/api/moon-phase?${params.toString()}`, {
          signal: controller.signal,
        });
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error('Endpoint /api/moon-phase no disponible');
        }
        const data = await res.json();
        const url = res.ok && data?.imageUrl ? data.imageUrl : null;
        if (active) {
          clientMoonCache.set(cacheKey, url);
          setMoonImage(url);
        }
      } catch (err) {
        if (err.name !== 'AbortError' && active) {
          setMoonImage(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchMoon();

    return () => {
      active = false;
      controller.abort();
    };
  }, [cacheKey, date, roundedLat, roundedLon, orientation]);

  const showRemoteImage = Boolean(moonImage) && !imageBroken;
  const moonSizeClass =
    size === 'large'
      ? 'w-32 h-32 sm:w-40 sm:h-40'
      : 'w-20 h-20 sm:w-24 sm:h-24';

  return (
    <div className="flex flex-col items-center justify-center text-center gap-2.5">
      <div
        className={`relative ${moonSizeClass} rounded-full overflow-hidden ring-1 shadow-md bg-[#090D18] transition-all duration-500 ${
          isDark
            ? 'ring-[#2E3C61] shadow-black/50'
            : 'ring-[#DED9CE] shadow-black/15'
        }`}
      >
        {showRemoteImage ? (
          <img
            src={moonImage}
            alt={`${t.moonPhaseLabel}: ${moonInfo.phaseName}`}
            onError={() => setImageBroken(true)}
            className="w-full h-full object-cover scale-[1.18]"
          />
        ) : (
          <MoonFallbackSvg
            phase={moonInfo.phase}
            orientation={orientation}
            isDark={isDark}
            ariaLabel={t.moonPhaseAria}
          />
        )}

        {loading && (
          <span
            className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-inset ring-indigo-300/30 animate-pulse"
            aria-hidden="true"
          />
        )}
      </div>

      <div className="space-y-0.5">
        <p
          className={`text-[11px] font-medium uppercase tracking-[0.14em] transition-colors ${
            isDark ? 'text-[#8C98B8]' : 'text-[#8C877E]'
          }`}
        >
          {t.moonPhaseLabel}
        </p>
        <h1
          className={`text-sm sm:text-base font-semibold tracking-tight transition-colors ${
            isDark ? 'text-[#F5F4F0]' : 'text-[#1F1E1C]'
          }`}
        >
          {moonInfo.phaseName}
        </h1>
      </div>
    </div>
  );
}

export default MoonPhaseViewer;
