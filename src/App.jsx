import React, { useCallback, useEffect, useState } from 'react';
import { Plane } from 'lucide-react';
import CityPanel from './components/CityPanel.jsx';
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

export default function App() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [latestNote, setLatestNote] = useState(null);
  const [recentNotes, setRecentNotes] = useState([]);
  const [now, setNow] = useState(() => new Date());
  const [savingSide, setSavingSide] = useState(null);
  const [sendingNote, setSendingNote] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');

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
      setRecentNotes(Array.isArray(data.recentNotes) ? data.recentNotes : []);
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
    // Actualización optimista inmediata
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
        throw new Error(
          'Cambio aplicado solo en local: /api/board no está disponible.'
        );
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
        setRecentNotes((prev) => [data.note, ...prev].slice(0, 5));
      }
      setStatusNotice('');
    } finally {
      setSendingNote(false);
    }
  }

  const timeDiffLabel = formatTimeDifference(now, config.city_a_tz, config.city_b_tz);

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#1F1E1C] flex flex-col items-center justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-4xl space-y-5">
        {/* Cabecera sutil */}
        <header className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-5 h-5 text-[#6E6A63]"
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
            <h1 className="text-sm sm:text-[15px] font-medium tracking-tight text-[#4A4742]">
              Bajo la misma luna
            </h1>
          </div>

          {statusNotice && (
            <span className="text-[11px] text-[#9C978E]">{statusNotice}</span>
          )}
        </header>

        {/* Tarjeta principal de relojes y conexión */}
        <main className="rounded-2xl border border-[#E7E5E0] bg-white shadow-sm shadow-black/[0.02]">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-stretch">
            {/* Lado A */}
            <CityPanel
              side="a"
              personName={config.person_a_name}
              cityName={config.city_a_name}
              timeZone={config.city_a_tz}
              now={now}
              saving={savingSide === 'a'}
              onSelectCity={(city) => updateBoard('a', city)}
              onRenamePerson={(person_name) => updateBoard('a', { person_name })}
            />

            {/* Conexión central */}
            <div className="flex md:flex-col items-center justify-center px-6 py-3 md:px-2 md:py-8 border-y md:border-y-0 border-[#EFECE6]">
              {/* En móvil: línea horizontal compacta; en escritorio: línea horizontal con puntos + avión */}
              <div className="flex items-center gap-2 w-full md:w-28 justify-center">
                <span className="h-1.5 w-1.5 rounded-full bg-[#CFCAC0] shrink-0" />
                <div className="flex-1 border-t border-dashed border-[#D5D0C6]" />
                <div className="flex flex-col items-center gap-1.5 px-1">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E7E5E0] bg-[#FAF9F6] text-[#73706A]">
                    <Plane className="w-3.5 h-3.5 rotate-45" />
                  </div>
                  <span className="whitespace-nowrap rounded-full bg-[#F5F3EE] px-2.5 py-0.5 text-[11px] font-medium text-[#6B6760] tabular-clock">
                    {timeDiffLabel}
                  </span>
                </div>
                <div className="flex-1 border-t border-dashed border-[#D5D0C6]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#CFCAC0] shrink-0" />
              </div>
            </div>

            {/* Lado B */}
            <CityPanel
              side="b"
              personName={config.person_b_name}
              cityName={config.city_b_name}
              timeZone={config.city_b_tz}
              now={now}
              saving={savingSide === 'b'}
              onSelectCity={(city) => updateBoard('b', city)}
              onRenamePerson={(person_name) => updateBoard('b', { person_name })}
            />
          </div>
        </main>

        {/* Caja de notas */}
        <NoteBox
          personAName={config.person_a_name}
          personBName={config.person_b_name}
          latestNote={latestNote}
          recentNotes={recentNotes}
          now={now}
          sending={sendingNote}
          onSendNote={handleSendNote}
        />
      </div>
    </div>
  );
}
