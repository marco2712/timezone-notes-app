import React from 'react';

function normalizeCity(name = '') {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function getSkylineType(cityName) {
  const normalized = normalizeCity(cityName);
  if (normalized.includes('cali')) return 'cali';
  if (normalized.includes('turin') || normalized.includes('torino')) return 'turin';
  return 'generic';
}

/**
 * Fondo SVG vectorial minimalista por ciudad.
 * Baja opacidad (12%-14%) y color adaptado al estado día/noche.
 */
export default function CitySkyline({ cityName, isDay }) {
  const type = getSkylineType(cityName);
  const toneClass = isDay
    ? 'text-[#9B7E56] opacity-[0.14]'
    : 'text-[#9AB0E8] opacity-[0.18]';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute inset-x-0 bottom-0 overflow-hidden transition-colors duration-700 ${toneClass}`}
    >
      {type === 'turin' && <TurinSkyline />}
      {type === 'cali' && <CaliSkyline />}
      {type === 'generic' && <GenericSkyline />}
    </div>
  );
}

function TurinSkyline() {
  return (
    <svg
      viewBox="0 0 420 130"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-16 md:h-28 object-cover object-bottom"
      preserveAspectRatio="xMidYMax slice"
    >
      {/* Alpes de fondo */}
      <path
        d="M0 108 L36 68 L62 84 L96 46 L132 76 L166 56 L202 80 L248 52 L288 78 L328 42 L366 74 L394 58 L420 82 L420 130 L0 130 Z"
        fill="currentColor"
        fillOpacity="0.28"
      />
      <path
        d="M0 108 L36 68 L62 84 L96 46 L132 76 L166 56 L202 80 L248 52 L288 78 L328 42 L366 74 L394 58 L420 82"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeOpacity="0.55"
      />

      {/* Tejados históricos izquierda */}
      <path
        d="M12 130 V96 H38 V89 L52 82 L66 89 V96 H94 V86 H124 V96 H154 V130 Z"
        fill="currentColor"
        fillOpacity="0.65"
      />
      {/* Pequeña cúpula barroca izquierda */}
      <path
        d="M99 86 C99 74 119 74 119 86"
        fill="currentColor"
        fillOpacity="0.7"
      />
      <line x1="109" y1="70" x2="109" y2="77" stroke="currentColor" strokeWidth="1.4" />

      {/* Mole Antonelliana (elemento central) */}
      <g fill="currentColor">
        {/* Base cuadrada */}
        <rect x="180" y="92" width="60" height="38" fillOpacity="0.9" />
        {/* Tambor columnado */}
        <rect x="186" y="79" width="48" height="14" fillOpacity="0.88" />
        {/* Cúpula piramidal curva característica */}
        <path
          d="M186 79 C194 64 202 52 206 38 H214 C218 52 226 64 234 79 Z"
          fillOpacity="0.95"
        />
        {/* Templete superior */}
        <rect x="206.5" y="29" width="7" height="10" fillOpacity="0.95" />
        {/* Aguja */}
        <path d="M208.5 29 L210 9 L211.5 29 Z" fillOpacity="1" />
      </g>

      {/* Tejados históricos y pórticos derecha */}
      <path
        d="M262 130 V94 H292 V84 L310 78 L328 84 V94 H358 V88 H392 V98 H414 V130 Z"
        fill="currentColor"
        fillOpacity="0.65"
      />
      {/* Línea base */}
      <line x1="0" y1="129" x2="420" y2="129" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function CaliSkyline() {
  return (
    <svg
      viewBox="0 0 420 130"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-16 md:h-28 object-cover object-bottom"
      preserveAspectRatio="xMidYMax slice"
    >
      {/* Farallones de Cali de fondo */}
      <path
        d="M0 105 Q40 58 84 64 Q122 44 166 72 Q204 56 244 76 Q290 50 338 72 Q378 60 420 84 L420 130 L0 130 Z"
        fill="currentColor"
        fillOpacity="0.28"
      />
      <path
        d="M0 105 Q40 58 84 64 Q122 44 166 72 Q204 56 244 76 Q290 50 338 72 Q378 60 420 84"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeOpacity="0.55"
      />

      {/* Cerro y Monumento a Cristo Rey (izquierda-centro) */}
      <g fill="currentColor">
        <path d="M28 130 Q74 72 126 130 Z" fillOpacity="0.5" />
        {/* Pedestal */}
        <rect x="72" y="75" width="8" height="10" fillOpacity="0.92" />
        {/* Cuerpo y brazos abiertos de Cristo Rey */}
        <rect x="74.5" y="61" width="3" height="14" fillOpacity="0.98" />
        <rect x="66" y="64" width="20" height="2.4" rx="1" fillOpacity="0.98" />
        <circle cx="76" cy="59.2" r="1.8" fillOpacity="0.98" />
      </g>

      {/* Iglesia La Ermita (centro, silueta neogótica con 3 agujas) */}
      <g fill="currentColor">
        {/* Nave */}
        <rect x="176" y="94" width="44" height="36" fillOpacity="0.88" />
        {/* Torre central */}
        <rect x="191" y="70" width="14" height="25" fillOpacity="0.92" />
        {/* Aguja central */}
        <path d="M191 70 L198 42 L205 70 Z" fillOpacity="0.96" />
        {/* Pináculos laterales */}
        <path d="M178 94 L182 76 L186 94 Z" fillOpacity="0.88" />
        <path d="M210 94 L214 76 L218 94 Z" fillOpacity="0.88" />
        {/* Cruz superior */}
        <line x1="198" y1="36" x2="198" y2="43" stroke="currentColor" strokeWidth="1.3" />
        <line x1="195.5" y1="38.5" x2="200.5" y2="38.5" stroke="currentColor" strokeWidth="1.2" />
      </g>

      {/* Edificios bajos intermedios */}
      <rect x="234" y="102" width="24" height="28" fill="currentColor" fillOpacity="0.58" />
      <rect x="262" y="96" width="22" height="34" fill="currentColor" fillOpacity="0.62" />

      {/* Torre de Cali (derecha, esbelta y escalonada) */}
      <g fill="currentColor">
        <rect x="304" y="34" width="24" height="96" fillOpacity="0.9" />
        <rect x="308" y="25" width="16" height="9" fillOpacity="0.92" />
        <line x1="316" y1="14" x2="316" y2="25" stroke="currentColor" strokeWidth="1.5" />
      </g>

      {/* Palmera sutil tropical a la derecha */}
      <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.72">
        <path d="M362 129 Q366 108 360 94" />
        <path d="M360 94 Q349 90 344 96" />
        <path d="M360 94 Q353 84 348 86" />
        <path d="M360 94 Q370 86 376 92" />
        <path d="M360 94 Q372 92 377 99" />
      </g>

      <line x1="0" y1="129" x2="420" y2="129" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function GenericSkyline() {
  return (
    <svg
      viewBox="0 0 420 130"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-16 md:h-28 object-cover object-bottom"
      preserveAspectRatio="xMidYMax slice"
    >
      {/* Nubes tenues */}
      <path
        d="M52 46 H98 M296 38 H350 M184 28 H220"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.4"
      />
      {/* Colinas suaves */}
      <path
        d="M0 108 Q85 72 175 94 T350 86 Q390 80 420 96 L420 130 L0 130 Z"
        fill="currentColor"
        fillOpacity="0.28"
      />
      {/* Horizonte urbano abstracto y sereno */}
      <g fill="currentColor" fillOpacity="0.65">
        <rect x="44" y="96" width="22" height="34" rx="1" />
        <rect x="72" y="84" width="18" height="46" rx="1" />
        <rect x="96" y="102" width="28" height="28" rx="1" />
        <rect x="164" y="90" width="20" height="40" rx="1" />
        <rect x="188" y="76" width="26" height="54" rx="1" />
        <rect x="218" y="94" width="22" height="36" rx="1" />
        <rect x="292" y="88" width="24" height="42" rx="1" />
        <rect x="320" y="98" width="32" height="32" rx="1" />
      </g>
      <line x1="0" y1="129" x2="420" y2="129" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
