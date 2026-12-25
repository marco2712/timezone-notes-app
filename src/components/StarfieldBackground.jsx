import React, { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';

// Generador determinista para que las estrellas no cambien entre renders
function generateStars(count = 140) {
  let seed = 42197;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  return Array.from({ length: count }, (_, idx) => {
    const isSparkle = idx < 14;
    const size = isSparkle
      ? 10 + Math.round(rand() * 6)
      : idx % 9 === 0
      ? 3.4
      : idx % 3 === 0
      ? 2.3
      : 1.5;
    const tonePick = idx % 6;
    return {
      id: idx,
      isSparkle,
      left: `${(rand() * 98 + 1).toFixed(2)}%`,
      top: `${(rand() * 96 + 1).toFixed(2)}%`,
      size,
      baseOpacity: Number((0.45 + rand() * 0.55).toFixed(2)),
      duration: Number((1.6 + rand() * 3.0).toFixed(2)),
      delay: Number((rand() * 3.2).toFixed(2)),
      bright: size >= 2.8,
      tone: tonePick === 0 ? 'warm' : tonePick === 1 ? 'cool' : 'pure',
    };
  });
}

export default function StarfieldBackground() {
  const containerRef = useRef(null);
  const shootingStar1Ref = useRef(null);
  const shootingStar2Ref = useRef(null);
  const stars = useMemo(() => generateStars(140), []);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || !containerRef.current) return;

    const ctx = gsap.context(() => {
      const starEls = containerRef.current.querySelectorAll('[data-star]');
      starEls.forEach((el, index) => {
        const star = stars[index];
        if (!star) return;
        gsap.to(el, {
          opacity: Math.max(0.15, star.baseOpacity * 0.28),
          scale: star.isSparkle ? 0.65 : star.bright ? 0.72 : 0.85,
          duration: star.duration,
          delay: star.delay,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      });

      if (shootingStar1Ref.current) {
        const tl1 = gsap.timeline({ repeat: -1, repeatDelay: 6.5, delay: 1.4 });
        tl1
          .set(shootingStar1Ref.current, {
            x: '-12vw',
            y: '10vh',
            opacity: 0,
            scaleX: 0.4,
          })
          .to(shootingStar1Ref.current, {
            opacity: 0.95,
            scaleX: 1,
            duration: 0.2,
            ease: 'power2.out',
          })
          .to(
            shootingStar1Ref.current,
            {
              x: '112vw',
              y: '42vh',
              duration: 1.2,
              ease: 'power1.in',
            },
            '-=0.16'
          )
          .to(
            shootingStar1Ref.current,
            {
              opacity: 0,
              duration: 0.28,
              ease: 'power2.in',
            },
            '-=0.3'
          );
      }

      if (shootingStar2Ref.current) {
        const tl2 = gsap.timeline({ repeat: -1, repeatDelay: 9.5, delay: 5.5 });
        tl2
          .set(shootingStar2Ref.current, {
            x: '110vw',
            y: '18vh',
            opacity: 0,
            scaleX: 0.4,
          })
          .to(shootingStar2Ref.current, {
            opacity: 0.8,
            scaleX: 1,
            duration: 0.2,
            ease: 'power2.out',
          })
          .to(
            shootingStar2Ref.current,
            {
              x: '-15vw',
              y: '54vh',
              duration: 1.35,
              ease: 'power1.in',
            },
            '-=0.16'
          )
          .to(
            shootingStar2Ref.current,
            {
              opacity: 0,
              duration: 0.3,
              ease: 'power2.in',
            },
            '-=0.32'
          );
      }
    }, containerRef);

    return () => ctx.revert();
  }, [stars]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      style={{
        background:
          'radial-gradient(ellipse at 50% 0%, #1B2A52 0%, #0E162B 48%, #070B17 100%)',
      }}
    >
      {/* Brillo lunar / nebulosa suave en la parte superior */}
      <div
        style={{
          position: 'absolute',
          top: '-12%',
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'min(760px, 120vw)',
          height: '420px',
          borderRadius: '9999px',
          background:
            'radial-gradient(circle, rgba(132, 165, 255, 0.16) 0%, rgba(72, 102, 190, 0.06) 45%, rgba(0, 0, 0, 0) 72%)',
        }}
      />

      {/* Estrellas y destellos parpadeantes */}
      {stars.map((star) => {
        const color =
          star.tone === 'warm'
            ? '#FFEAB8'
            : star.tone === 'cool'
            ? '#BBD2FF'
            : '#FFFFFF';

        if (star.isSparkle) {
          return (
            <svg
              key={star.id}
              data-star="1"
              viewBox="0 0 24 24"
              fill={color}
              style={{
                position: 'absolute',
                left: star.left,
                top: star.top,
                width: `${star.size}px`,
                height: `${star.size}px`,
                opacity: star.baseOpacity,
                filter: `drop-shadow(0 0 6px ${color})`,
              }}
            >
              <path d="M12 0 L14.4 9.6 L24 12 L14.4 14.4 L12 24 L9.6 14.4 L0 12 L9.6 9.6 Z" />
            </svg>
          );
        }

        return (
          <span
            key={star.id}
            data-star="1"
            style={{
              position: 'absolute',
              left: star.left,
              top: star.top,
              width: `${star.size}px`,
              height: `${star.size}px`,
              borderRadius: '9999px',
              backgroundColor: color,
              opacity: star.baseOpacity,
              boxShadow: star.bright ? `0 0 8px 1.5px ${color}` : undefined,
            }}
          />
        );
      })}

      {/* Estrellas fugaces */}
      <div
        ref={shootingStar1Ref}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '120px',
          height: '2px',
          borderRadius: '9999px',
          transform: 'rotate(16deg)',
          opacity: 0,
          background:
            'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(226,236,255,0.95) 100%)',
          boxShadow: '0 0 10px rgba(200,220,255,0.7)',
        }}
      />
      <div
        ref={shootingStar2Ref}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '105px',
          height: '1.5px',
          borderRadius: '9999px',
          transform: 'rotate(162deg)',
          opacity: 0,
          background:
            'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,240,200,0.9) 100%)',
        }}
      />
    </div>
  );
}
