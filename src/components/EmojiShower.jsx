import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Sparkles } from 'lucide-react';
import { getTranslations } from '../utils/i18n.js';

export const EMOJI_CHOICES = [
  '❤️',
  '🥰',
  '😘',
  '🌙',
  '✨',
  '🥺',
  '🤗',
  '💫',
  '🌸',
  '🔥',
  '🫶',
  '💌',
];

function EmojiBurstWave({ burst, onComplete }) {
  const waveRef = useRef(null);
  const particles = useRef(
    Array.from({ length: 16 }, (_, idx) => ({
      id: idx,
      leftPct: 6 + ((idx * 17 + Math.random() * 14) % 88),
      sizePx: 26 + Math.round(Math.random() * 20),
      driftX: (Math.random() - 0.5) * 140,
      swayX: (Math.random() - 0.5) * 70,
      rotation: (Math.random() - 0.5) * 52,
      duration: 2.6 + Math.random() * 1.4,
      delay: idx * 0.07 + Math.random() * 0.12,
    }))
  );

  useEffect(() => {
    if (!waveRef.current) return;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

    const ctx = gsap.context(() => {
      const nodes = waveRef.current.querySelectorAll('[data-flying-emoji]');
      let maxTotal = 0;

      // Posicionar TODOS los emojis debajo de la pantalla inmediatamente antes del delay
      gsap.set(nodes, { y: 0, x: 0, scale: 0.35, opacity: 0 });

      nodes.forEach((node, index) => {
        const p = particles.current[index];
        if (!p) return;
        maxTotal = Math.max(maxTotal, p.delay + p.duration);

        const tl = gsap.timeline({ delay: p.delay });
        tl.to(node, {
          opacity: 1,
          scale: 1,
          rotation: -p.rotation * 0.35,
          duration: 0.32,
          ease: 'back.out(1.8)',
        })
          .to(
            node,
            {
              y: -(vh + 170),
              x: p.driftX,
              rotation: p.rotation,
              duration: p.duration,
              ease: 'power1.out',
            },
            '-=0.26'
          )
          .to(
            node,
            {
              x: `+=${p.swayX}`,
              duration: p.duration * 0.35,
              repeat: 1,
              yoyo: true,
              ease: 'sine.inOut',
            },
            `-=${p.duration * 0.85}`
          )
          .to(
            node,
            {
              opacity: 0,
              scale: 0.72,
              duration: 0.55,
              ease: 'power2.in',
            },
            '-=0.55'
          );
      });

      const cleanupDelay = Math.max(2.8, maxTotal + 0.3);
      gsap.delayedCall(cleanupDelay, () => {
        onComplete?.(burst.key);
      });
    }, waveRef);

    return () => ctx.revert();
  }, [burst.key, onComplete]);

  return (
    <div ref={waveRef} className="fixed inset-0 pointer-events-none overflow-hidden">
      {particles.current.map((p) => (
        <span
          key={p.id}
          data-flying-emoji="1"
          style={{
            position: 'absolute',
            left: `${p.leftPct}%`,
            bottom: '-64px',
            opacity: 0,
            fontSize: `${p.sizePx}px`,
            lineHeight: 1,
            willChange: 'transform, opacity',
            filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.28))',
          }}
        >
          {burst.emoji}
        </span>
      ))}
    </div>
  );
}

/**
 * Capa global que muestra los emojis volando desde abajo hacia arriba con GSAP
 * y un aviso flotante discreto en la parte inferior cuando la pareja envió emojis.
 */
export function EmojiFlightStage({ bursts, toastMessage, isDark = false, onBurstDone }) {
  const toastRef = useRef(null);

  useEffect(() => {
    if (!toastMessage || !toastRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        toastRef.current,
        { y: 18, opacity: 0, scale: 0.94 },
        { y: 0, opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(1.7)' }
      );
    }, toastRef);
    return () => ctx.revert();
  }, [toastMessage]);

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
      {bursts.map((burst) => (
        <EmojiBurstWave key={burst.key} burst={burst} onComplete={onBurstDone} />
      ))}

      {toastMessage && (
        <div className="fixed bottom-6 inset-x-0 flex justify-center px-4">
          <div
            ref={toastRef}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs sm:text-sm font-medium shadow-lg backdrop-blur-md ${
              isDark
                ? 'border-[#2E3C61] bg-[#151C2E]/95 text-[#F4F3EE] shadow-black/50'
                : 'border-[#E7E5E0] bg-white/95 text-[#1F1E1C] shadow-black/20'
            }`}
          >
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Botón de emojis con selector desplegable compacto.
 */
export function EmojiPickerButton({ isDark = false, lang = 'es', sending = false, onSelectEmoji }) {
  const t = getTranslations(lang);
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  function handlePick(emoji) {
    setOpen(false);
    onSelectEmoji?.(emoji);
  }

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={sending}
        className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-sm transition-colors disabled:opacity-50 ${
          isDark
            ? 'border-[#2E3C61] bg-[#1B243B] text-[#E8ECF8] hover:bg-[#243152]'
            : 'border-[#E7E5E0] bg-white text-[#1F1E1C] hover:bg-[#F3F1EC]'
        }`}
        aria-expanded={open}
        aria-label={t.sendEmoji}
      >
        <Sparkles className="w-4 h-4" />
        <span>{t.sendEmoji}</span>
      </button>

      {open && (
        <div
          className={`absolute bottom-full mb-2.5 left-1/2 -translate-x-1/2 z-40 w-64 rounded-2xl border p-3 shadow-xl backdrop-blur-md transition-colors ${
            isDark
              ? 'border-[#2B3759] bg-[#151C2E]/95 shadow-black/50'
              : 'border-[#E7E5E0] bg-white/95 shadow-black/15'
          }`}
        >
          <p
            className={`mb-2 text-center text-[11px] font-medium ${
              isDark ? 'text-[#8C98B8]' : 'text-[#8C877E]'
            }`}
          >
            {t.chooseEmoji}
          </p>
          <div className="grid grid-cols-6 gap-1">
            {EMOJI_CHOICES.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handlePick(emoji)}
                className={`h-9 w-9 rounded-xl flex items-center justify-center text-xl transition-transform hover:scale-125 active:scale-95 ${
                  isDark ? 'hover:bg-white/10' : 'hover:bg-[#F3F1EC]'
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
