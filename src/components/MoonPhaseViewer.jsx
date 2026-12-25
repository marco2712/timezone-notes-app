import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { X } from 'lucide-react';
import { formatTemplate, getTranslations } from '../utils/i18n.js';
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

function MoonExpandedModal({
  showRemoteImage,
  moonImage,
  onImageError,
  moonInfo,
  orientation,
  isDark,
  t,
  onClose,
}) {
  const overlayRef = useRef(null);
  const cardRef = useRef(null);
  const moonDiscRef = useRef(null);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    const ctx = gsap.context(() => {
      if (overlayRef.current) {
        gsap.fromTo(
          overlayRef.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.25, ease: 'power2.out' }
        );
      }
      if (cardRef.current) {
        gsap.fromTo(
          cardRef.current,
          { scale: 0.9, opacity: 0, y: 12 },
          { scale: 1, opacity: 1, y: 0, duration: 0.35, ease: 'back.out(1.4)' }
        );
      }
      if (moonDiscRef.current) {
        gsap.fromTo(
          moonDiscRef.current,
          { scale: 0.85 },
          { scale: 1, duration: 0.45, ease: 'power3.out' }
        );
      }
    });

    return () => {
      ctx.revert();
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const modalContent = (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${t.moonPhaseLabel}: ${moonInfo.phaseName}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-5 sm:p-8"
    >
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-sm rounded-3xl border p-7 sm:p-9 text-center shadow-2xl ${
          isDark
            ? 'border-[#2B3759] bg-[#0F1629]/95 text-[#F4F3EE] shadow-black/70'
            : 'border-[#334066]/40 bg-[#12192E]/95 text-[#F4F3EE] shadow-black/50'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          title={t.close}
          className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-[#9EB0DC] hover:text-white hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-300/40"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center gap-6 pt-2">
          <div
            ref={moonDiscRef}
            className="relative w-56 h-56 sm:w-64 sm:h-64 rounded-full overflow-hidden ring-1 ring-white/20 bg-[#090D18]"
            style={{
              boxShadow:
                '0 0 60px 8px rgba(196, 212, 255, 0.22), 0 18px 40px rgba(0, 0, 0, 0.6)',
            }}
          >
            {showRemoteImage ? (
              <img
                src={moonImage}
                alt={`${t.moonPhaseLabel}: ${moonInfo.phaseName}`}
                onError={onImageError}
                className="w-full h-full object-cover scale-[1.18]"
              />
            ) : (
              <MoonFallbackSvg
                phase={moonInfo.phase}
                orientation={orientation}
                isDark
                ariaLabel={t.moonPhaseAria}
              />
            )}
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#8C9CC2]">
              {t.moonPhaseLabel}
            </p>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F7F6F1]">
              {moonInfo.phaseName}
            </h2>
            <p className="text-xs sm:text-sm text-[#A5B4D8] tabular-clock pt-0.5">
              {formatTemplate(t.moonIllumination, { percent: moonInfo.illuminationPercent })}
              {' · '}
              {formatTemplate(t.lunarDay, { day: moonInfo.ageDays })}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modalContent, document.body);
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
  const [expanded, setExpanded] = useState(false);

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
    <>
      <div className="flex flex-col items-center justify-center text-center gap-2.5">
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-label={t.openMoonAria}
          title={t.openMoonAria}
          className={`group relative ${moonSizeClass} rounded-full overflow-hidden ring-1 shadow-md bg-[#090D18] cursor-pointer transition-all duration-300 hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-indigo-300/60 ${
            isDark
              ? 'ring-[#2E3C61] shadow-black/50 hover:shadow-[0_0_28px_rgba(180,200,255,0.28)]'
              : 'ring-[#DED9CE] shadow-black/15 hover:shadow-[0_0_24px_rgba(155,126,86,0.28)]'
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
        </button>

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

      {expanded && (
        <MoonExpandedModal
          showRemoteImage={showRemoteImage}
          moonImage={moonImage}
          onImageError={() => setImageBroken(true)}
          moonInfo={moonInfo}
          orientation={orientation}
          isDark={isDark}
          t={t}
          onClose={() => setExpanded(false)}
        />
      )}
    </>
  );
}

export default MoonPhaseViewer;
