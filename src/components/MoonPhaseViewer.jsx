import React, { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { X } from 'lucide-react';
import { formatTemplate, getTranslations } from '../utils/i18n.js';
import {
  buildLitMoonPath,
  findNextFullMoon,
  getHemisphereOrientation,
  getLunarCycleDays,
  getMoonIllumination,
} from '../utils/moon.js';

// Caché en memoria en el cliente para evitar llamadas repetidas
const clientMoonCache = new Map();

function MoonFallbackSvg({ phase, orientation, isDark, ariaLabel, compact = false }) {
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
            {!compact && (
              <g fill="#B9B19C" fillOpacity="0.22">
                <circle cx="37" cy="34" r="6.5" />
                <circle cx="63" cy="40" r="9" />
                <circle cx="53" cy="64" r="7.5" />
                <circle cx="34" cy="58" r="4.5" />
                <circle cx="67" cy="63" r="4" />
                <circle cx="48" cy="25" r="3.5" />
              </g>
            )}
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
        strokeOpacity="0.16"
        strokeWidth={compact ? '2' : '1'}
      />
    </svg>
  );
}

function MoonExpandedModal({
  date,
  lang,
  showRemoteImage,
  moonImage,
  onImageError,
  orientation,
  t,
  onClose,
}) {
  const overlayRef = useRef(null);
  const cardRef = useRef(null);
  const moonDiscRef = useRef(null);
  const itemRefs = useRef([]);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [selectedOffset, setSelectedOffset] = useState(0);

  const cycleDays = useMemo(() => getLunarCycleDays(date, 30, lang), [date, lang]);
  const selectedDay = cycleDays[selectedOffset] || cycleDays[0];
  const nextFullMoon = useMemo(() => findNextFullMoon(cycleDays), [cycleDays]);

  // Animación de entrada UNA SOLA VEZ al abrirse el modal
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        onCloseRef.current?.();
      } else if (e.key === 'ArrowRight') {
        setSelectedOffset((prev) => Math.min(29, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setSelectedOffset((prev) => Math.max(0, prev - 1));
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
          { opacity: 1, duration: 0.22, ease: 'power2.out' }
        );
      }
      if (cardRef.current) {
        gsap.fromTo(
          cardRef.current,
          { scale: 0.92, opacity: 0, y: 10 },
          { scale: 1, opacity: 1, y: 0, duration: 0.3, ease: 'power3.out' }
        );
      }
      if (moonDiscRef.current) {
        gsap.fromTo(
          moonDiscRef.current,
          { scale: 0.9 },
          { scale: 1, duration: 0.38, ease: 'power3.out' }
        );
      }
    });

    return () => {
      ctx.revert();
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Centrar suavemente el día seleccionado en la barra horizontal estilo Apple Weather
  useEffect(() => {
    const el = itemRefs.current[selectedOffset];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [selectedOffset]);

  const showTodayPhoto = selectedOffset === 0 && showRemoteImage;

  const nextFullLabel = nextFullMoon
    ? nextFullMoon.offset === 0
      ? t.today
      : nextFullMoon.offset === 1
      ? `${t.inOneDay} · ${nextFullMoon.shortDateLabel}`
      : `${formatTemplate(t.inDays, { days: nextFullMoon.offset })} · ${nextFullMoon.shortDateLabel}`
    : '';

  const modalContent = (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${t.moonPhaseLabel}: ${selectedDay.phaseName}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 sm:p-6"
    >
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-3xl border border-[#2B3759] bg-[#0D1426]/95 p-5 sm:p-7 text-[#F4F3EE] shadow-2xl shadow-black/75 space-y-5"
      >
        {/* Cabecera del modal */}
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#8C9CC2]">
            {t.moonPhaseLabel}
          </p>

          <div className="flex items-center gap-2">
            {selectedOffset !== 0 && (
              <button
                type="button"
                onClick={() => setSelectedOffset(0)}
                className="rounded-full border border-indigo-300/30 bg-indigo-400/15 px-3 py-1 text-[11px] font-medium text-indigo-200 hover:bg-indigo-400/25 transition-colors"
              >
                {t.backToToday}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              title={t.close}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#9EB0DC] hover:text-white hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-300/40"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Luna grande interactiva */}
        <div className="flex flex-col items-center text-center gap-4">
          <div
            ref={moonDiscRef}
            className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-full overflow-hidden ring-1 ring-white/20 bg-[#090D18]"
            style={{
              boxShadow:
                '0 0 56px 8px rgba(196, 212, 255, 0.2), 0 18px 40px rgba(0, 0, 0, 0.6)',
            }}
          >
            {showTodayPhoto ? (
              <img
                src={moonImage}
                alt={`${t.moonPhaseLabel}: ${selectedDay.phaseName}`}
                onError={onImageError}
                className="w-full h-full object-cover scale-[1.18]"
              />
            ) : (
              <MoonFallbackSvg
                phase={selectedDay.phase}
                orientation={orientation}
                isDark
                ariaLabel={t.moonPhaseAria}
              />
            )}
          </div>

          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F7F6F1]">
              {selectedDay.phaseName}
            </h2>
            <p className="text-xs sm:text-sm text-[#A5B4D8] tabular-clock">
              {selectedOffset === 0 ? t.today : selectedDay.shortDateLabel}
              {' · '}
              {formatTemplate(t.moonIllumination, { percent: selectedDay.illuminationPercent })}
              {' · '}
              {formatTemplate(t.lunarDay, { day: selectedDay.ageDays })}
            </p>
          </div>
        </div>

        {/* Barra horizontal de fases estilo Apple Weather */}
        <div className="rounded-2xl border border-[#222D4C] bg-[#080D1B]/80 p-3.5 space-y-3">
          <div className="flex items-center justify-between text-[11px] text-[#8C9CC2] px-1">
            <span className="font-medium">{t.moonTimelineTitle}</span>
            <span className="tabular-clock text-[#B5C4E8]">
              {selectedDay.shortDateLabel}
            </span>
          </div>

          {/* Tira deslizable de miniaturas lunares por día */}
          <div className="flex items-stretch gap-1.5 overflow-x-auto pb-1.5 snap-x">
            {cycleDays.map((day, idx) => {
              const isSelected = idx === selectedOffset;
              const isMilestone = Boolean(day.milestone);

              return (
                <button
                  key={day.isoDate}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => setSelectedOffset(idx)}
                  className={`snap-center shrink-0 w-14 rounded-xl py-2 px-1 flex flex-col items-center justify-between gap-1.5 border transition-colors ${
                    isSelected
                      ? 'border-indigo-300/60 bg-indigo-400/20 text-white'
                      : 'border-transparent bg-white/[0.03] text-[#96A5CB] hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  <span className="text-[10px] font-medium uppercase tracking-wide truncate max-w-full">
                    {idx === 0 ? t.today : day.weekdayShort}
                  </span>

                  <div className="w-7 h-7 rounded-full overflow-hidden ring-1 ring-white/15 bg-[#090D18]">
                    <MoonFallbackSvg
                      phase={day.phase}
                      orientation={orientation}
                      isDark
                      compact
                      ariaLabel={day.phaseName}
                    />
                  </div>

                  <div className="flex flex-col items-center leading-none gap-1">
                    <span className="text-[11px] font-semibold tabular-clock">
                      {day.dayNumber}
                    </span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isMilestone
                          ? day.milestone === 'full'
                            ? 'bg-amber-200'
                            : 'bg-indigo-300'
                          : 'bg-transparent'
                      }`}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Deslizador suave tipo scrubber */}
          <div className="px-1">
            <input
              type="range"
              min={0}
              max={cycleDays.length - 1}
              value={selectedOffset}
              onChange={(e) => setSelectedOffset(Number(e.target.value))}
              aria-label={t.moonTimelineTitle}
              className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-[#1E2A4A] accent-[#C6D5FF]"
            />
          </div>
        </div>

        {/* Dato inferior: Próxima luna llena */}
        {nextFullLabel && (
          <div className="flex items-center justify-between rounded-xl border border-[#202B48] bg-[#0A1020]/70 px-3.5 py-2.5 text-xs">
            <span className="text-[#8C9CC2]">{t.nextFullMoon}</span>
            <span className="font-medium text-[#E8ECF8] tabular-clock">{nextFullLabel}</span>
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modalContent, document.body);
}

function MoonPhaseViewerBase({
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

  const handleClose = useCallback(() => setExpanded(false), []);
  const handleImageError = useCallback(() => setImageBroken(true), []);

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
              onError={handleImageError}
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
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#9EB0DC]">
            {t.moonPhaseLabel}
          </p>
          <h1 className="text-sm sm:text-base font-semibold tracking-tight text-[#F5F4F0]">
            {moonInfo.phaseName}
          </h1>
        </div>
      </div>

      {expanded && (
        <MoonExpandedModal
          date={date}
          lang={lang}
          showRemoteImage={showRemoteImage}
          moonImage={moonImage}
          onImageError={handleImageError}
          orientation={orientation}
          t={t}
          onClose={handleClose}
        />
      )}
    </>
  );
}

export const MoonPhaseViewer = memo(MoonPhaseViewerBase);
export default MoonPhaseViewer;
