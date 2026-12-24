import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, KeyRound, Loader2, LogIn, UserPlus } from 'lucide-react';
import CitySearch from './CitySearch.jsx';
import MoonPhaseViewer from './MoonPhaseViewer.jsx';
import { getLocalIsoDate } from '../utils/time.js';

function PinCodeInput({ value, onChange, isDark, autoFocus = false, disabled = false }) {
  const inputsRef = useRef([]);
  const digits = [0, 1, 2, 3].map((idx) => value[idx] || '');

  useEffect(() => {
    if (autoFocus) {
      setTimeout(() => inputsRef.current[0]?.focus(), 30);
    }
  }, [autoFocus]);

  function setDigitAt(index, char) {
    const clean = char.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[index] = '';
      onChange(next.join(''));
      return;
    }

    // Si pegaron o escribieron varios dígitos a la vez
    if (clean.length > 1) {
      const merged = clean.slice(0, 4);
      onChange(merged);
      const focusIdx = Math.min(3, merged.length);
      inputsRef.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean;
    onChange(next.join(''));
    if (index < 3) {
      inputsRef.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index, e) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 3) {
      inputsRef.current[index + 1]?.focus();
    }
  }

  function handlePaste(e) {
    e.preventDefault();
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 4);
    if (!pasted) return;
    onChange(pasted);
    const focusIdx = Math.min(3, pasted.length);
    inputsRef.current[focusIdx]?.focus();
  }

  return (
    <div className="flex items-center justify-center gap-2.5 sm:gap-3" onPaste={handlePaste}>
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputsRef.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={4}
          disabled={disabled}
          value={digit}
          aria-label={`Dígito ${idx + 1} del código`}
          onChange={(e) => setDigitAt(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onFocus={(e) => e.target.select()}
          className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl border text-center text-xl sm:text-2xl font-semibold tabular-clock focus:outline-none focus:ring-2 transition-colors ${
            isDark
              ? 'border-[#2D3B5E] bg-[#111728] text-[#F5F4F0] focus:border-indigo-400 focus:ring-indigo-400/25'
              : 'border-[#DFDBD2] bg-[#FAF9F6] text-[#1F1E1C] focus:border-[#8C8476] focus:ring-[#D6D2C9]/60'
          }`}
        />
      ))}
    </div>
  );
}

export default function WelcomeScreen({ isDark = false, onEnterBoard }) {
  const [mode, setMode] = useState('create'); // 'create' | 'enter'

  // Estado para crear nueva pareja
  const [personA, setPersonA] = useState('');
  const [cityA, setCityA] = useState(null);
  const [personB, setPersonB] = useState('');
  const [cityB, setCityB] = useState(null);
  const [createCode, setCreateCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  // Estado para ingresar con código de 4 dígitos
  const [enterCode, setEnterCode] = useState('');
  const [entering, setEntering] = useState(false);
  const [enterError, setEnterError] = useState('');

  const localTz =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      : 'UTC';
  const todayIso = getLocalIsoDate(new Date(), localTz);

  function switchMode(nextMode) {
    setMode(nextMode);
    setCreateError('');
    setEnterError('');
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    if (creating) return;

    const cleanA = personA.trim();
    const cleanB = personB.trim();

    if (!cleanA || !cleanB) {
      setCreateError('Escribe los dos nombres para crear la pareja.');
      return;
    }
    if (!cityA || !cityB) {
      setCreateError('Elige las dos ciudades en el buscador.');
      return;
    }
    if (!/^\d{4}$/.test(createCode)) {
      setCreateError('Ingresa un código de exactamente 4 dígitos.');
      return;
    }

    setCreating(true);
    setCreateError('');

    try {
      const response = await fetch('/api/board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          person_a_name: cleanA,
          city_a_name: cityA.city_name,
          city_a_tz: cityA.city_tz,
          city_a_lat: cityA.city_lat,
          city_a_lon: cityA.city_lon,
          person_b_name: cleanB,
          city_b_name: cityB.city_name,
          city_b_tz: cityB.city_tz,
          city_b_lat: cityB.city_lat,
          city_b_lon: cityB.city_lon,
          access_code: createCode,
        }),
      });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('La API /api/board no está activa (usa vercel dev o despliega en Vercel).');
      }
      const data = await response.json();
      if (!response.ok || !data.slug) {
        throw new Error(data.error || 'No se pudo crear la pareja.');
      }
      onEnterBoard(data.slug);
    } catch (err) {
      setCreateError(err.message || 'No se pudo crear la pareja.');
    } finally {
      setCreating(false);
    }
  }

  async function handleEnterSubmit(e) {
    e.preventDefault();
    if (entering) return;

    if (!/^\d{4}$/.test(enterCode)) {
      setEnterError('Ingresa los 4 dígitos de tu código.');
      return;
    }

    setEntering(true);
    setEnterError('');

    try {
      const response = await fetch('/api/board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'enter',
          access_code: enterCode,
        }),
      });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('La API /api/board no está activa (usa vercel dev o despliega en Vercel).');
      }
      const data = await response.json();
      if (!response.ok || !data.slug) {
        throw new Error(data.error || 'No encontramos ninguna pareja con ese código.');
      }
      onEnterBoard(data.slug);
    } catch (err) {
      setEnterError(err.message || 'No se pudo verificar el código.');
    } finally {
      setEntering(false);
    }
  }

  const cardClass = isDark
    ? 'border-[#232D47] bg-[#151C2E] shadow-black/25'
    : 'border-[#E7E5E0] bg-white shadow-black/[0.02]';

  const inputClass = isDark
    ? 'border-[#2A3656] bg-[#111728] text-[#F4F3EE] placeholder:text-[#667396] focus:border-indigo-400/70'
    : 'border-[#E2DED6] bg-[#FAF9F6] text-[#1F1E1C] placeholder:text-[#A39E95] focus:border-[#9E978B]';

  const primaryBtnClass = isDark
    ? 'bg-[#E8ECF8] text-[#111728] hover:bg-white'
    : 'bg-[#1F1E1C] text-white hover:bg-[#35332F]';

  return (
    <div
      className={`min-h-screen flex flex-col items-center justify-center px-4 py-6 md:py-12 transition-colors duration-500 ${
        isDark ? 'bg-[#0D121F] text-[#F4F3EE]' : 'bg-[#F8F7F4] text-[#1F1E1C]'
      }`}
    >
      <div className="w-full max-w-2xl space-y-5">
        {/* Cabecera centrada con la luna y su fase */}
        <header className="flex flex-col items-center justify-center pt-1">
          <MoonPhaseViewer date={todayIso} isDark={isDark} />
        </header>

        {/* Tarjeta principal: Crear nueva pareja o Ingresar con código */}
        <main className={`rounded-2xl border shadow-sm transition-colors duration-500 ${cardClass}`}>
          {/* Selector superior Crear pareja / Ingresar */}
          <div
            className={`grid grid-cols-2 p-1.5 border-b ${
              isDark ? 'border-[#232D47] bg-[#111728]/50' : 'border-[#EFECE6] bg-[#FAF9F6]/70'
            } rounded-t-2xl`}
          >
            <button
              type="button"
              onClick={() => switchMode('create')}
              className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs sm:text-sm font-medium transition-colors ${
                mode === 'create'
                  ? primaryBtnClass
                  : isDark
                  ? 'text-[#96A2C2] hover:text-white'
                  : 'text-[#73706A] hover:text-[#1F1E1C]'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Crear pareja</span>
            </button>

            <button
              type="button"
              onClick={() => switchMode('enter')}
              className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs sm:text-sm font-medium transition-colors ${
                mode === 'enter'
                  ? primaryBtnClass
                  : isDark
                  ? 'text-[#96A2C2] hover:text-white'
                  : 'text-[#73706A] hover:text-[#1F1E1C]'
              }`}
            >
              <LogIn className="w-4 h-4" />
              <span>Ingresar</span>
            </button>
          </div>

          {/* MODO 1: CREAR NUEVA PAREJA */}
          {mode === 'create' && (
            <form onSubmit={handleCreateSubmit} className="p-5 sm:p-7 space-y-6">
              <div className="text-center space-y-1">
                <h2 className="text-base sm:text-lg font-semibold tracking-tight">
                  Crea el espacio para tu pareja
                </h2>
                <p className={`text-xs sm:text-sm ${isDark ? 'text-[#8C98B8]' : 'text-[#73706A]'}`}>
                  Escribe sus dos nombres, elige sus ciudades y define un código de 4 dígitos
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Persona 1 */}
                <div
                  className={`rounded-xl border p-4 space-y-3 ${
                    isDark ? 'border-[#232D47] bg-[#111728]/55' : 'border-[#EFECE6] bg-[#FAF9F6]/70'
                  }`}
                >
                  <span
                    className={`block text-[11px] font-semibold uppercase tracking-[0.12em] ${
                      isDark ? 'text-[#8C98B8]' : 'text-[#8C877E]'
                    }`}
                  >
                    Persona 1
                  </span>

                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={personA}
                    onChange={(e) => setPersonA(e.target.value)}
                    placeholder="Nombre (ej. Sofía)"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none transition-colors ${inputClass}`}
                  />

                  <div className="pt-0.5">
                    <span className={`block text-[11px] mb-1 ${isDark ? 'text-[#7F8CAE]' : 'text-[#8C877E]'}`}>
                      Ciudad
                    </span>
                    <CitySearch
                      cityName={cityA ? cityA.city_name : 'Elegir ciudad'}
                      isDark={isDark}
                      onSelect={(selected) => setCityA(selected)}
                    />
                    {cityA?.city_tz && (
                      <p className={`mt-1 text-[11px] font-mono ${isDark ? 'text-[#7F8CAE]' : 'text-[#9C978E]'}`}>
                        {cityA.city_tz}
                      </p>
                    )}
                  </div>
                </div>

                {/* Persona 2 */}
                <div
                  className={`rounded-xl border p-4 space-y-3 ${
                    isDark ? 'border-[#232D47] bg-[#111728]/55' : 'border-[#EFECE6] bg-[#FAF9F6]/70'
                  }`}
                >
                  <span
                    className={`block text-[11px] font-semibold uppercase tracking-[0.12em] ${
                      isDark ? 'text-[#8C98B8]' : 'text-[#8C877E]'
                    }`}
                  >
                    Persona 2
                  </span>

                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={personB}
                    onChange={(e) => setPersonB(e.target.value)}
                    placeholder="Nombre (ej. Mateo)"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none transition-colors ${inputClass}`}
                  />

                  <div className="pt-0.5">
                    <span className={`block text-[11px] mb-1 ${isDark ? 'text-[#7F8CAE]' : 'text-[#8C877E]'}`}>
                      Ciudad
                    </span>
                    <CitySearch
                      cityName={cityB ? cityB.city_name : 'Elegir ciudad'}
                      isDark={isDark}
                      align="right"
                      onSelect={(selected) => setCityB(selected)}
                    />
                    {cityB?.city_tz && (
                      <p className={`mt-1 text-[11px] font-mono ${isDark ? 'text-[#7F8CAE]' : 'text-[#9C978E]'}`}>
                        {cityB.city_tz}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Código de 4 dígitos */}
              <div className="space-y-2.5 text-center pt-1">
                <label
                  className={`block text-xs font-medium ${
                    isDark ? 'text-[#B5C0DC]' : 'text-[#5C5852]'
                  }`}
                >
                  Código de acceso (4 dígitos)
                </label>

                <PinCodeInput
                  value={createCode}
                  onChange={setCreateCode}
                  isDark={isDark}
                  disabled={creating}
                />

                <p className={`text-[11px] ${isDark ? 'text-[#7F8CAE]' : 'text-[#9C978E]'}`}>
                  Con este código ambos podrán ingresar luego a su espacio
                </p>
              </div>

              {createError && (
                <p className="text-xs text-red-500 text-center">{createError}</p>
              )}

              <div className="space-y-3">
                <button
                  type="submit"
                  disabled={creating}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-medium shadow-sm disabled:opacity-50 transition-colors ${primaryBtnClass}`}
                >
                  {creating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                  <span>Crear pareja</span>
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => switchMode('enter')}
                    className={`text-xs transition-colors ${
                      isDark ? 'text-[#8C98B8] hover:text-white' : 'text-[#73706A] hover:text-[#1F1E1C]'
                    }`}
                  >
                    ¿Ya existe tu pareja? <span className="underline underline-offset-2 font-medium">Ingresar con código</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* MODO 2: INGRESAR CON CÓDIGO DE 4 DÍGITOS */}
          {mode === 'enter' && (
            <form onSubmit={handleEnterSubmit} className="p-6 sm:p-9 space-y-6 text-center">
              <div className="space-y-1.5">
                <div
                  className={`mx-auto w-11 h-11 rounded-2xl flex items-center justify-center border ${
                    isDark
                      ? 'border-[#273352] bg-[#1B243B] text-[#C6D2F0]'
                      : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#4A4742]'
                  }`}
                >
                  <KeyRound className="w-5 h-5" />
                </div>
                <h2 className="pt-2 text-base sm:text-lg font-semibold tracking-tight">
                  Ingresar a tu pareja
                </h2>
                <p className={`text-xs sm:text-sm ${isDark ? 'text-[#8C98B8]' : 'text-[#73706A]'}`}>
                  Escribe tu código de 4 dígitos para ir directamente a tu espacio
                </p>
              </div>

              <PinCodeInput
                value={enterCode}
                onChange={setEnterCode}
                isDark={isDark}
                autoFocus
                disabled={entering}
              />

              {enterError && (
                <p className="text-xs text-red-500">{enterError}</p>
              )}

              <div className="max-w-xs mx-auto space-y-3">
                <button
                  type="submit"
                  disabled={enterCode.length !== 4 || entering}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-medium shadow-sm disabled:opacity-40 transition-colors ${primaryBtnClass}`}
                >
                  {entering ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  <span>Ingresar</span>
                </button>

                <button
                  type="button"
                  onClick={() => switchMode('create')}
                  className={`text-xs transition-colors ${
                    isDark ? 'text-[#8C98B8] hover:text-white' : 'text-[#73706A] hover:text-[#1F1E1C]'
                  }`}
                >
                  ¿Aún no tienen pareja creada? <span className="underline underline-offset-2 font-medium">Crear una ahora</span>
                </button>
              </div>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
