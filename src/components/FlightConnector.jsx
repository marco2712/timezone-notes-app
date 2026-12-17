import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';

gsap.registerPlugin(MotionPathPlugin);

export default function FlightConnector({
  timeDiffLabel,
  flightTriggerKey,
  isDark = false,
}) {
  const rootRef = useRef(null);
  const pathRef = useRef(null);
  const planeRef = useRef(null);
  const badgeRef = useRef(null);
  const tlRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (!pathRef.current || !planeRef.current) return;

      const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.7 });

      // Posicionar en el origen antes de despegar
      tl.set(planeRef.current, {
        opacity: 0,
        scale: 0.7,
        motionPath: {
          path: pathRef.current,
          align: pathRef.current,
          alignOrigin: [0.5, 0.5],
          autoRotate: true,
          start: 0,
          end: 0,
        },
      })
        // Despegue suave y vuelo completo de un lado al otro siguiendo el arco
        .to(planeRef.current, {
          opacity: 1,
          scale: 1,
          duration: 0.45,
          ease: 'power2.out',
        })
        .to(
          planeRef.current,
          {
            duration: 4.8,
            ease: 'power1.inOut',
            motionPath: {
              path: pathRef.current,
              align: pathRef.current,
              alignOrigin: [0.5, 0.5],
              autoRotate: true,
              start: 0,
              end: 1,
            },
          },
          '-=0.35'
        )
        // Aterrizaje y desvanecimiento suave
        .to(
          planeRef.current,
          {
            opacity: 0,
            scale: 0.72,
            duration: 0.4,
            ease: 'power2.in',
          },
          '-=0.38'
        );

      tlRef.current = tl;
    }, rootRef);

    return () => {
      tlRef.current = null;
      ctx.revert();
    };
  }, []);

  // Al cambiar de ciudad, reinicia el vuelo y resalta la diferencia horaria
  useEffect(() => {
    if (tlRef.current) {
      tlRef.current.restart();
    }
    if (badgeRef.current) {
      gsap.fromTo(
        badgeRef.current,
        { scale: 0.9 },
        { scale: 1, duration: 0.4, ease: 'back.out(2)' }
      );
    }
  }, [flightTriggerKey]);

  const strokeColor = isDark ? '#7E93C9' : '#8A7344';
  const dotCoreColor = isDark ? '#E8ECF8' : '#2C2418';
  const planeColor = isDark ? '#E8ECF8' : '#7A6232';

  return (
    <div
      ref={rootRef}
      className={`hidden md:block relative px-4 pt-5 pb-2 sm:px-8 sm:pt-6 border-b transition-colors duration-500 ${
        isDark ? 'border-[#232D47]' : 'border-[#EFECE6]'
      }`}
    >
      <div className="relative mx-auto max-w-2xl">
        <svg
          viewBox="0 0 640 98"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-20 sm:h-24 overflow-visible"
          aria-hidden="true"
        >
          {/* Arco discontinuo entre las dos ciudades */}
          <path
            ref={pathRef}
            d="M 86 76 Q 320 -10 554 76"
            stroke={strokeColor}
            strokeWidth="2"
            strokeDasharray="6 7"
            strokeLinecap="round"
            strokeOpacity={isDark ? '0.65' : '0.75'}
          />

          {/* Punto concéntrico izquierdo (Ciudad A) */}
          <g>
            <circle
              cx="76"
              cy="80"
              r="9.5"
              stroke={strokeColor}
              strokeWidth="1.8"
              fill={isDark ? '#151C2E' : '#FFFFFF'}
            />
            <circle cx="76" cy="80" r="4.2" fill={dotCoreColor} />
          </g>

          {/* Punto concéntrico derecho (Ciudad B) */}
          <g>
            <circle
              cx="564"
              cy="80"
              r="9.5"
              stroke={strokeColor}
              strokeWidth="1.8"
              fill={isDark ? '#151C2E' : '#FFFFFF'}
            />
            <circle cx="564" cy="80" r="4.2" fill={dotCoreColor} />
          </g>

          {/* Avión orientado a la derecha (+X) para autoRotate exacto sobre el arco */}
          <g ref={planeRef} style={{ cursor: 'pointer' }} onClick={() => tlRef.current?.restart()}>
            <path
              d="M 11 0 L -2 -2.6 L -8 -10.5 L -10.5 -10.5 L -7 -2.2 L -12 -1.4 L -14.5 -4.2 L -16 -4.2 L -14.6 0 L -16 4.2 L -14.5 4.2 L -12 1.4 L -7 2.2 L -10.5 10.5 L -8 10.5 L -2 2.6 Z"
              fill={planeColor}
            />
          </g>
        </svg>

        {/* Etiqueta discreta de diferencia horaria centrada bajo el arco */}
        <div className="flex justify-center -mt-5 pb-1">
          <span
            ref={badgeRef}
            className={`inline-flex items-center rounded-full px-3 py-0.5 text-xs font-medium tabular-clock border transition-colors duration-500 ${
              isDark
                ? 'bg-[#1C253D] text-[#C6D2F0] border-[#2C395B]'
                : 'bg-[#F8F5EE] text-[#6E5C38] border-[#E8DFCE]'
            }`}
          >
            {timeDiffLabel}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Conector compacto para móvil (entre Persona A y Persona B)
 * con la misma animación de vuelo GSAP MotionPath a lo largo de la línea horizontal discontinua.
 */
export function MobileFlightConnector({
  timeDiffLabel,
  flightTriggerKey,
  isDark = false,
}) {
  const rootRef = useRef(null);
  const pathRef = useRef(null);
  const planeRef = useRef(null);
  const badgeRef = useRef(null);
  const tlRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (!pathRef.current || !planeRef.current) return;

      const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.6 });

      tl.set(planeRef.current, {
        opacity: 0,
        scale: 0.7,
        motionPath: {
          path: pathRef.current,
          align: pathRef.current,
          alignOrigin: [0.5, 0.5],
          autoRotate: true,
          start: 0,
          end: 0,
        },
      })
        .to(planeRef.current, {
          opacity: 1,
          scale: 1,
          duration: 0.35,
          ease: 'power2.out',
        })
        .to(
          planeRef.current,
          {
            duration: 3.8,
            ease: 'power1.inOut',
            motionPath: {
              path: pathRef.current,
              align: pathRef.current,
              alignOrigin: [0.5, 0.5],
              autoRotate: true,
              start: 0,
              end: 1,
            },
          },
          '-=0.25'
        )
        .to(
          planeRef.current,
          {
            opacity: 0,
            scale: 0.72,
            duration: 0.35,
            ease: 'power2.in',
          },
          '-=0.35'
        );

      tlRef.current = tl;
    }, rootRef);

    return () => {
      tlRef.current = null;
      ctx.revert();
    };
  }, []);

  useEffect(() => {
    if (tlRef.current) {
      tlRef.current.restart();
    }
    if (badgeRef.current) {
      gsap.fromTo(
        badgeRef.current,
        { scale: 0.9 },
        { scale: 1, duration: 0.35, ease: 'back.out(2)' }
      );
    }
  }, [flightTriggerKey]);

  const strokeColor = isDark ? '#7E93C9' : '#8A7344';
  const dotCoreColor = isDark ? '#E8ECF8' : '#2C2418';
  const planeColor = isDark ? '#E8ECF8' : '#7A6232';

  return (
    <div
      ref={rootRef}
      className={`flex md:hidden items-center justify-center px-4 py-2 border-y transition-colors duration-500 ${
        isDark
          ? 'border-[#232D47] bg-[#111728]/70'
          : 'border-[#EFECE6] bg-[#FAF9F6]/70'
      }`}
    >
      <div className="relative w-full flex items-center justify-center">
        <svg
          viewBox="0 0 360 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-9 overflow-visible"
          aria-hidden="true"
        >
          {/* Línea horizontal discontinua */}
          <path
            ref={pathRef}
            d="M 24 18 L 336 18"
            stroke={strokeColor}
            strokeWidth="1.8"
            strokeDasharray="5 6"
            strokeLinecap="round"
            strokeOpacity={isDark ? '0.65' : '0.75'}
          />

          {/* Punto izquierdo */}
          <g>
            <circle
              cx="16"
              cy="18"
              r="6.5"
              stroke={strokeColor}
              strokeWidth="1.5"
              fill={isDark ? '#111728' : '#FAF9F6'}
            />
            <circle cx="16" cy="18" r="2.8" fill={dotCoreColor} />
          </g>

          {/* Punto derecho */}
          <g>
            <circle
              cx="344"
              cy="18"
              r="6.5"
              stroke={strokeColor}
              strokeWidth="1.5"
              fill={isDark ? '#111728' : '#FAF9F6'}
            />
            <circle cx="344" cy="18" r="2.8" fill={dotCoreColor} />
          </g>

          {/* Avión volando de lado a lado con GSAP */}
          <g ref={planeRef} style={{ cursor: 'pointer' }} onClick={() => tlRef.current?.restart()}>
            <path
              d="M 9 0 L -1.5 -2.2 L -6.5 -8.5 L -8.5 -8.5 L -5.5 -1.8 L -9.5 -1.2 L -11.5 -3.4 L -12.8 -3.4 L -11.6 0 L -12.8 3.4 L -11.5 3.4 L -9.5 1.2 L -5.5 1.8 L -8.5 8.5 L -6.5 8.5 L -1.5 2.2 Z"
              fill={planeColor}
            />
          </g>
        </svg>

        {/* Badge de diferencia horaria centrado */}
        <span
          ref={badgeRef}
          className={`pointer-events-none absolute inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium tabular-clock border ${
            isDark
              ? 'bg-[#1C253D] text-[#C6D2F0] border-[#2C395B]'
              : 'bg-[#F8F5EE] text-[#6E5C38] border-[#E8DFCE]'
          }`}
        >
          {timeDiffLabel}
        </span>
      </div>
    </div>
  );
}
