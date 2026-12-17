import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { Plane } from 'lucide-react';

export default function FlightConnector({ timeDiffLabel, flightTriggerKey }) {
  const rootRef = useRef(null);
  const planeWrapRef = useRef(null);
  const planeIconRef = useRef(null);
  const pulseRef = useRef(null);
  const badgeRef = useRef(null);
  const prevTriggerRef = useRef(flightTriggerKey);

  // Animación continua suave de crucero con GSAP
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.to(planeWrapRef.current, {
        x: 7,
        duration: 2.6,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });

      gsap.to(planeWrapRef.current, {
        y: -2.5,
        duration: 1.8,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });

      gsap.fromTo(
        planeIconRef.current,
        { rotation: 41 },
        {
          rotation: 49,
          duration: 2.6,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        }
      );

      gsap.fromTo(
        pulseRef.current,
        { scale: 0.95, opacity: 0.5 },
        {
          scale: 1.55,
          opacity: 0,
          duration: 2.2,
          repeat: -1,
          ease: 'power1.out',
        }
      );
    }, rootRef);

    return () => ctx.revert();
  }, []);

  // Animación de despegue/travesía cuando cambia alguna ciudad o al hacer clic
  const playFlyAcross = () => {
    if (!planeIconRef.current || !badgeRef.current) return;

    const tl = gsap.timeline();
    tl.to(planeIconRef.current, {
      x: 20,
      y: -4,
      opacity: 0,
      scale: 0.85,
      duration: 0.35,
      ease: 'power2.in',
    })
      .set(planeIconRef.current, { x: -20, y: 4 })
      .to(planeIconRef.current, {
        x: 0,
        y: 0,
        opacity: 1,
        scale: 1,
        duration: 0.55,
        ease: 'power3.out',
      })
      .fromTo(
        badgeRef.current,
        { scale: 0.92 },
        { scale: 1, duration: 0.35, ease: 'back.out(2)' },
        '-=0.35'
      );
  };

  useEffect(() => {
    if (prevTriggerRef.current !== flightTriggerKey) {
      prevTriggerRef.current = flightTriggerKey;
      playFlyAcross();
    }
  }, [flightTriggerKey]);

  return (
    <div
      ref={rootRef}
      className="relative z-20 flex md:flex-col items-center justify-center px-6 py-3 md:px-2 md:py-8 bg-white border-y md:border-y-0 md:border-x border-[#EFECE6]"
    >
      <div className="flex items-center gap-2 w-full md:w-32 justify-center">
        <span className="h-1.5 w-1.5 rounded-full bg-[#CFCAC0] shrink-0" />
        <div className="flex-1 border-t border-dashed border-[#D5D0C6]" />

        <div className="flex flex-col items-center gap-1.5 px-1">
          <button
            type="button"
            onClick={playFlyAcross}
            title="Vuelo entre ciudades"
            aria-label="Animar vuelo"
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#E7E5E0] bg-[#FAF9F6] text-[#5C5852] hover:border-[#CFCAC0] transition-colors focus:outline-none"
          >
            <span
              ref={pulseRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full border border-[#C8C2B6]"
            />
            <span ref={planeWrapRef} className="inline-flex items-center justify-center">
              <span ref={planeIconRef} className="inline-flex items-center justify-center">
                <Plane className="w-3.5 h-3.5" />
              </span>
            </span>
          </button>

          <span
            ref={badgeRef}
            className="whitespace-nowrap rounded-full bg-[#F5F3EE] px-2.5 py-0.5 text-[11px] font-medium text-[#6B6760] tabular-clock"
          >
            {timeDiffLabel}
          </span>
        </div>

        <div className="flex-1 border-t border-dashed border-[#D5D0C6]" />
        <span className="h-1.5 w-1.5 rounded-full bg-[#CFCAC0] shrink-0" />
      </div>
    </div>
  );
}
