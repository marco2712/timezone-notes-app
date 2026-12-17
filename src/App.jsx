import React, { useCallback, useEffect, useState } from 'react';
import CityPanel from './components/CityPanel.jsx';
import FlightConnector, { MobileFlightConnector } from './components/FlightConnector.jsx';
import NoteBox from './components/NoteBox.jsx';
import { formatTimeDifference } from './utils/time.js';

const DEFAULT_CONFIG = {
  person_a_name: 'Persona A',
  city_a_name: 'Turín, IT',
  city_a_tz: 'Europe/Rome',
  person_b_name: 'Persona B',
  city_b_name: 'Cali, CO',
  city_b_tz: 'America/Bogota',
};

const POLL_INTERVAL_MS = 15000;

function getSystemPrefersDark() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export default function App() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [latestNote, setLatestNote] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const [savingSide, setSavingSide] = useState(null);
  const [sendingNote, setSendingNote] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [isDark, setIsDark] = useState(getSystemPrefersDark);

  // Escuchar en vivo los cambios del tema claro/oscuro del sistema operativo
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    setIsDark(mediaQuery.matches);

    const handleChange = (event) => setIsDark(event.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  // Sincronizar color de fondo del body con el tema actual
  useEffect(() => {
    document.body.style.backgroundColor = isDark ? '#0D121F' : '#F8F7F4';
  }, [isDark]);

  // Reloj en vivo cada segundo
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Obtener tablero y notas desde /api/board
  const fetchBoard = useCallback(async () => {
    try {
      const response = await fetch('/api/board', { cache: 'no-store' });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('La API /api/board no está activa (usa vercel dev o despliega en Vercel).');
      }
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Error del servidor (HTTP ${response.status})`);
      }
      if (data.config) {
        setConfig(data.config);
      }
      setLatestNote(data.latestNote ?? null);
      setStatusNotice('');
    } catch (err) {
      setStatusNotice(err.message || 'Sin conexión con el servidor. Mostrando estado local.');
    }
  }, []);

  // Carga inicial, polling cada 15s y refresco al recuperar foco
  useEffect(() => {
    fetchBoard();

    const pollTimer = setInterval(fetchBoard, POLL_INTERVAL_MS);

    function handleFocus() {
      fetchBoard();
    }
    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        fetchBoard();
      }
    }

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(pollTimer);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchBoard]);

  async function updateBoard(side, payload) {
    setSavingSide(side);
    setConfig((prev) => ({
      ...prev,
      ...(payload.city_name ? { [`city_${side}_name`]: payload.city_name } : {}),
      ...(payload.city_tz ? { [`city_${side}_tz`]: payload.city_tz } : {}),
      ...(payload.person_name ? { [`person_${side}_name`]: payload.person_name } : {}),
    }));

    try {
      const response = await fetch('/api/board', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ side, ...payload }),
      });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Cambio aplicado solo en local: /api/board no está disponible.');
      }
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Error al guardar cambios (HTTP ${response.status})`);
      }
      if (data.config) {
        setConfig(data.config);
      }
      setStatusNotice('');
    } catch (err) {
      setStatusNotice(err.message || 'No se pudo guardar el cambio en el servidor.');
    } finally {
      setSavingSide(null);
    }
  }

  async function handleSendNote({ author_name, content }) {
    setSendingNote(true);
    try {
      const response = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ author_name, content }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'No se pudo guardar la nota.');
      }
      if (data.note) {
        setLatestNote(data.note);
      }
      setStatusNotice('');
    } finally {
      setSendingNote(false);
    }
  }

  const timeDiffLabel = formatTimeDifference(now, config.city_a_tz, config.city_b_tz);

  return (
    <div
      className={`min-h-screen flex flex-col items-center justify-center px-4 py-5 md:py-12 transition-colors duration-500 ${
        isDark ? 'bg-[#0D121F] text-[#F4F3EE]' : 'bg-[#F8F7F4] text-[#1F1E1C]'
      }`}
    >
      <div className="w-full max-w-4xl space-y-4 md:space-y-5">
        {/* Cabecera sutil */}
        <header className="px-1 space-y-1">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 shrink-0">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className={`w-5 h-5 shrink-0 transition-colors ${
                  isDark ? 'text-[#9CB0E3]' : 'text-[#6E6A63]'
                }`}
                aria-hidden="true"
              >
                <path
                  d="M20.354 14.354A8.5 8.5 0 0 1 9.646 3.646 8.502 8.502 0 1 0 20.354 14.354Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <h1
                className={`whitespace-nowrap text-sm sm:text-[15px] font-medium tracking-tight transition-colors ${
                  isDark ? 'text-[#DCE2F2]' : 'text-[#4A4742]'
                }`}
              >
                Bajo la misma luna
              </h1>
            </div>

            {statusNotice && (
              <span
                className={`hidden md:inline-block text-[11px] truncate max-w-xs ${
                  isDark ? 'text-[#8C98B8]' : 'text-[#9C978E]'
                }`}
                title={statusNotice}
              >
                {statusNotice}
              </span>
            )}
          </div>

          {statusNotice && (
            <p
              className={`md:hidden text-[11px] leading-snug ${
                isDark ? 'text-[#8C98B8]' : 'text-[#9C978E]'
              }`}
            >
              {statusNotice}
            </p>
          )}
        </header>

        {/* Tarjeta principal de relojes y arco de vuelo GSAP */}
        <main
          className={`rounded-2xl border shadow-sm transition-colors duration-500 ${
            isDark
              ? 'border-[#232D47] bg-[#151C2E] shadow-black/25'
              : 'border-[#E7E5E0] bg-white shadow-black/[0.02]'
          }`}
        >
          {/* Arco discontinuo con avión animado por GSAP MotionPath (solo escritorio) */}
          <FlightConnector
            timeDiffLabel={timeDiffLabel}
            flightTriggerKey={`${config.city_a_tz}|${config.city_b_tz}`}
            isDark={isDark}
          />

          {/* Dos lados simétricos + conector compacto móvil entre ambos */}
          <div
            className={`grid grid-cols-1 md:grid-cols-2 md:divide-x ${
              isDark ? 'md:divide-[#232D47]' : 'md:divide-[#EFECE6]'
            }`}
          >
            <CityPanel
              side="a"
              personName={config.person_a_name}
              cityName={config.city_a_name}
              timeZone={config.city_a_tz}
              now={now}
              isDark={isDark}
              saving={savingSide === 'a'}
              onSelectCity={(city) => updateBoard('a', city)}
              onRenamePerson={(person_name) => updateBoard('a', { person_name })}
            />

            {/* Conector compacto animado con GSAP entre Persona A y Persona B (solo móvil) */}
            <MobileFlightConnector
              timeDiffLabel={timeDiffLabel}
              flightTriggerKey={`${config.city_a_tz}|${config.city_b_tz}`}
              isDark={isDark}
            />

            <CityPanel
              side="b"
              personName={config.person_b_name}
              cityName={config.city_b_name}
              timeZone={config.city_b_tz}
              now={now}
              isDark={isDark}
              saving={savingSide === 'b'}
              onSelectCity={(city) => updateBoard('b', city)}
              onRenamePerson={(person_name) => updateBoard('b', { person_name })}
            />
          </div>
        </main>

        {/* Caja única de nota editable con pie de página */}
        <NoteBox
          latestNote={latestNote}
          now={now}
          isDark={isDark}
          sending={sendingNote}
          onSendNote={handleSendNote}
        />
      </div>
    </div>
  );
}
