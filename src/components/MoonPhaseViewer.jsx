import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { X } from 'lucide-react';
import RealisticMoon from './RealisticMoon.jsx';
import { formatTemplate, getTranslations } from '../utils/i18n.js';
import {
  findNextFullMoon,
  getHemisphereOrientation,
  getLunarCycleDays,
  getMoonIllumination,
} from '../utils/moon.js';

function getMoonGlowStyle(fraction = 0.5, scale = 'default') {
  const f = Math.max(0, Math.min(1, Number(fraction) || 0));
  if (scale === 'modal') {
    const innerAlpha = (0.08 + f * 0.24).toFixed(3);
    const outerAlpha = (0.04 + f * 0.14).toFixed(3);
    const spread = Math.round(40 + f * 44);
    return {
      boxShadow: `0 0 ${spread}px 6px rgba(206, 222, 255, ${innerAlpha}), 0 0 ${
        spread * 2
      }px 14px rgba(145, 175, 240, ${outerAlpha}), 0 20px 44px rgba(0, 0, 0, 0.65)`,
    };
  }
  const alpha = (0.08 + f * 0.22).toFixed(3);
  const blur = Math.round((scale === 'large' ? 28 : 18) + f * (scale === 'large' ? 30 : 20));
  return {
    boxShadow: `0 0 ${blur}px 2px rgba(206, 222, 255, ${alpha}), 0 10px 26px rgba(0, 0, 0, 0.45)`,
  };
}

function MoonExpandedModal({ date, lang, orientation, t, onClose }) {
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

        {/* Luna grande fotorrealista interactiva */}
        <div className="flex flex-col items-center text-center gap-4">
          <div
            ref={moonDiscRef}
            className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-full overflow-hidden ring-1 ring-white/15 bg-[#060912] transition-shadow duration-300"
            style={getMoonGlowStyle(selectedDay.fraction, 'modal')}
          >
            <RealisticMoon
              phase={selectedDay.phase}
              orientation={orientation}
              resolution={320}
              ariaLabel={`${t.moonPhaseLabel}: ${selectedDay.phaseName}`}
            />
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

          {/* Tira deslizable de miniaturas lunares fotorrealistas por día */}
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

                  <div className="w-7 h-7 rounded-full overflow-hidden ring-1 ring-white/10 bg-[#060912]">
                    <RealisticMoon
                      phase={day.phase}
                      orientation={orientation}
                      resolution={56}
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
  size = 'default',
  lang = 'es',
}) {
  const t = getTranslations(lang);
  const roundedLat = Number(Number(lat ?? 45.07).toFixed(2));
  const orientation = getHemisphereOrientation(roundedLat);
  const [expanded, setExpanded] = useState(false);

  const handleClose = useCallback(() => setExpanded(false), []);
  const moonInfo = useMemo(() => getMoonIllumination(date, lang), [date, lang]);

  const isLarge = size === 'large';
  const moonSizeClass = isLarge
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
          style={getMoonGlowStyle(moonInfo.fraction, isLarge ? 'large' : 'default')}
          className={`group relative ${moonSizeClass} rounded-full overflow-hidden ring-1 ring-white/15 bg-[#060912] cursor-pointer transition-all duration-300 hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-indigo-300/60`}
        >
          <RealisticMoon
            phase={moonInfo.phase}
            orientation={orientation}
            resolution={isLarge ? 260 : 192}
            ariaLabel={`${t.moonPhaseLabel}: ${moonInfo.phaseName}`}
          />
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
