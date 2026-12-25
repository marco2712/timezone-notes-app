import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Loader2, LogIn } from 'lucide-react';
import AppFooter from './AppFooter.jsx';
import CitySearch from './CitySearch.jsx';
import MoonPhaseViewer from './MoonPhaseViewer.jsx';
import { formatTemplate, getTranslations } from '../utils/i18n.js';
import { getLocalIsoDate } from '../utils/time.js';

export function PinCodeInput({
  value,
  onChange,
  isDark,
  lang = 'es',
  autoFocus = false,
  disabled = false,
}) {
  const t = getTranslations(lang);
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
          aria-label={formatTemplate(t.pinDigitAria, { n: idx + 1 })}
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

export default function WelcomeScreen({ isDark = false, lang = 'es', onEnterBoard, onNavigate }) {
  const t = getTranslations(lang);

  // Por defecto solo se muestra el acceso; el formulario de crear aparece únicamente al pedirlo
  const [mode, setMode] = useState('enter'); // 'enter' | 'create'

  // Estado para ingresar con código de 4 dígitos
  const [enterCode, setEnterCode] = useState('');
  const [entering, setEntering] = useState(false);
  const [enterError, setEnterError] = useState('');

  // Estado para crear nueva pareja
  const [personA, setPersonA] = useState('');
  const [cityA, setCityA] = useState(null);
  const [personB, setPersonB] = useState('');
  const [cityB, setCityB] = useState(null);
  const [createCode, setCreateCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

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

  async function handleEnterSubmit(e) {
    e.preventDefault();
    if (entering) return;

    if (!/^\d{4}$/.test(enterCode)) {
      setEnterError(t.errEnterPin4);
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
        throw new Error(t.errBoardApiOffline);
      }
      const data = await response.json();
      if (response.status === 404) {
        throw new Error(t.errCodeNotFound);
      }
      if (!response.ok || !data.slug) {
        throw new Error(t.errVerifyCode);
      }
      onEnterBoard(data.slug, data.boardToken);
    } catch (err) {
      setEnterError(err.message || t.errVerifyCode);
    } finally {
      setEntering(false);
    }
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    if (creating) return;

    const cleanA = personA.trim();
    const cleanB = personB.trim();

    if (!cleanA || !cleanB) {
      setCreateError(t.errEnterTwoNames);
      return;
    }
    if (!cityA || !cityB) {
      setCreateError(t.errSelectTwoCities);
      return;
    }
    if (!/^\d{4}$/.test(createCode)) {
      setCreateError(t.errCreatePin4);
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
        throw new Error(t.errBoardApiOffline);
      }
      const data = await response.json();
      if (response.status === 409) {
        throw new Error(t.errCodeInUse);
      }
      if (!response.ok || !data.slug) {
        throw new Error(t.errCreateCouple);
      }
      onEnterBoard(data.slug, data.boardToken);
    } catch (err) {
      setCreateError(err.message || t.errCreateCouple);
    } finally {
      setCreating(false);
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
      className={`min-h-screen flex flex-col items-center justify-center px-4 py-8 md:py-12 transition-colors duration-500 ${
        isDark ? 'bg-[#0D121F] text-[#F4F3EE]' : 'bg-[#F8F7F4] text-[#1F1E1C]'
      }`}
    >
      <div
        className={`w-full space-y-6 transition-all duration-300 ${
          mode === 'create' ? 'max-w-2xl' : 'max-w-md'
        }`}
      >
        {/* Luna grande centrada en la pantalla de bienvenida */}
        <header className="flex flex-col items-center justify-center">
          <MoonPhaseViewer date={todayIso} isDark={isDark} size="large" lang={lang} />
        </header>

        {/* Tarjeta principal */}
        <main className={`rounded-2xl border shadow-sm transition-colors duration-500 ${cardClass}`}>
          {/* VISTA POR DEFECTO: INGRESAR */}
          {mode === 'enter' && (
            <form onSubmit={handleEnterSubmit} className="p-6 sm:p-8 space-y-6 text-center">
              <div className="space-y-1.5">
                <h2 className="text-lg sm:text-xl font-semibold tracking-tight">
                  {t.enterTitle}
                </h2>
                <p className={`text-xs sm:text-sm ${isDark ? 'text-[#8C98B8]' : 'text-[#73706A]'}`}>
                  {t.enterSubtitle}
                </p>
              </div>

              <PinCodeInput
                value={enterCode}
                onChange={setEnterCode}
                isDark={isDark}
                lang={lang}
                autoFocus
                disabled={entering}
              />

              {enterError && (
                <p className="text-xs text-red-500">{enterError}</p>
              )}

              <div className="space-y-4">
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
                  <span>{t.enterButton}</span>
                </button>

                <p className={`text-xs ${isDark ? 'text-[#8C98B8]' : 'text-[#73706A]'}`}>
                  {t.noAccountPrompt}{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('create')}
                    className={`font-medium underline underline-offset-2 transition-colors ${
                      isDark ? 'text-[#DCE2F2] hover:text-white' : 'text-[#1F1E1C] hover:text-[#4A4742]'
                    }`}
                  >
                    {t.createCoupleLink}
                  </button>
                </p>
              </div>
            </form>
          )}

          {/* VISTA SECUNDARIA: FORMULARIO DE CREAR PAREJA */}
          {mode === 'create' && (
            <form onSubmit={handleCreateSubmit} className="p-5 sm:p-7 space-y-6">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => switchMode('enter')}
                  className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                    isDark ? 'text-[#8C98B8] hover:text-white' : 'text-[#73706A] hover:text-[#1F1E1C]'
                  }`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t.back}</span>
                </button>
              </div>

              <div className="text-center space-y-1">
                <h2 className="text-base sm:text-lg font-semibold tracking-tight">
                  {t.createTitle}
                </h2>
                <p className={`text-xs sm:text-sm ${isDark ? 'text-[#8C98B8]' : 'text-[#73706A]'}`}>
                  {t.createSubtitle}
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
                    {t.person1}
                  </span>

                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={personA}
                    onChange={(e) => setPersonA(e.target.value)}
                    placeholder={t.namePlaceholder1}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none transition-colors ${inputClass}`}
                  />

                  <div className="pt-0.5">
                    <span className={`block text-[11px] mb-1 ${isDark ? 'text-[#7F8CAE]' : 'text-[#8C877E]'}`}>
                      {t.cityLabel}
                    </span>
                    <CitySearch
                      cityName={cityA ? cityA.city_name : t.chooseCity}
                      isDark={isDark}
                      lang={lang}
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
                    {t.person2}
                  </span>

                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={personB}
                    onChange={(e) => setPersonB(e.target.value)}
                    placeholder={t.namePlaceholder2}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none transition-colors ${inputClass}`}
                  />

                  <div className="pt-0.5">
                    <span className={`block text-[11px] mb-1 ${isDark ? 'text-[#7F8CAE]' : 'text-[#8C877E]'}`}>
                      {t.cityLabel}
                    </span>
                    <CitySearch
                      cityName={cityB ? cityB.city_name : t.chooseCity}
                      isDark={isDark}
                      lang={lang}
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
                  {t.accessCodeLabel}
                </label>

                <PinCodeInput
                  value={createCode}
                  onChange={setCreateCode}
                  isDark={isDark}
                  lang={lang}
                  disabled={creating}
                />

                <p className={`text-[11px] ${isDark ? 'text-[#7F8CAE]' : 'text-[#9C978E]'}`}>
                  {t.accessCodeHint}
                </p>
              </div>

              {createError && (
                <p className="text-xs text-red-500 text-center">{createError}</p>
              )}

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
                <span>{t.createCoupleButton}</span>
              </button>
            </form>
          )}
        </main>

        <AppFooter isDark={isDark} lang={lang} onNavigate={onNavigate} />
      </div>
    </div>
  );
}
