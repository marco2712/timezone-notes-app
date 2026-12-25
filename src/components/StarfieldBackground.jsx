import React, { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';

// Generador determinista para que las estrellas no salten entre renders
function generateStars(count = 95) {
  let seed = 42197;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  return Array.from({ length: count }, (_, idx) => {
    const size = idx % 11 === 0 ? 2.8 : idx % 4 === 0 ? 2 : 1.3;
    const tonePick = idx % 7;
    return {
      id: idx,
      left: `${(rand() * 98 + 1).toFixed(2)}%`,
      top: `${(rand() * 96 + 1).toFixed(2)}%`,
      size,
      baseOpacity: Number((0.22 + rand() * 0.58).toFixed(2)),
      duration: Number((1.8 + rand() * 3.4).toFixed(2)),
      delay: Number((rand() * 3.5).toFixed(2)),
      bright: size >= 2.5,
      tone: tonePick === 0 ? 'warm' : tonePick === 1 ? 'cool' : 'pure',
    };
  });
}

export default function StarfieldBackground({ isDark = false }) {
  const containerRef = useRef(null);
  const shootingStarRef = useRef(null);
  const stars = useMemo(() => generateStars(95), []);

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
          opacity: Math.max(0.08, star.baseOpacity * 0.25),
          scale: star.bright ? 0.72 : 0.82,
          duration: star.duration,
          delay: star.delay,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      });

      if (shootingStarRef.current) {
        const tl = gsap.timeline({ repeat: -1, repeatDelay: 7.5, delay: 2.2 });
        tl.set(shootingStarRef.current, {
          x: '-15vw',
          y: '12vh',
          opacity: 0,
          scaleX: 0.4,
        })
          .to(shootingStarRef.current, {
            opacity: isDark ? 0.85 : 0.45,
            scaleX: 1,
            duration: 0.22,
            ease: 'power2.out',
          })
          .to(
            shootingStarRef.current,
            {
              x: '115vw',
              y: '46vh',
              duration: 1.25,
              ease: 'power1.in',
            },
            '-=0.18'
          )
          .to(
            shootingStarRef.current,
            {
              opacity: 0,
              duration: 0.3,
              ease: 'power2.in',
            },
            '-=0.35'
          );
      }
    }, containerRef);

    return () => ctx.revert();
  }, [stars, isDark]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none transition-colors duration-700"
      style={{
        background: isDark
          ? 'radial-gradient(ellipse at 50% 0%, #16213F 0%, #0D121F 55%, #070B15 100%)'
          : 'radial-gradient(ellipse at 50% 0%, #F3EFE4 0%, #F8F7F4 55%, #F2EFE8 100%)',
      }}
    >
      {/* Estrellas parpadeantes */}
      {stars.map((star) => {
        const color = isDark
          ? star.tone === 'warm'
            ? '#FFE9B8'
            : star.tone === 'cool'
            ? '#B8CEFF'
            : '#FFFFFF'
          : star.tone === 'warm'
          ? '#B9985A'
          : '#8D7B5A';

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
              opacity: isDark ? star.baseOpacity : star.baseOpacity * 0.35,
              boxShadow:
                isDark && star.bright
                  ? `0 0 8px 1px ${color}`
                  : undefined,
            }}
          />
        );
      })}

      {/* Estrella fugaz sutil */}
      <div
        ref={shootingStarRef}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '96px',
          height: '1.5px',
          borderRadius: '9999px',
          transform: 'rotate(18deg)',
          opacity: 0,
          background: isDark
            ? 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(210,224,255,0.95) 100%)'
            : 'linear-gradient(90deg, rgba(168,140,86,0) 0%, rgba(168,140,86,0.75) 100%)',
        }}
      />
    </div>
  );
}
