import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Loader2,
  Lock,
  LogIn,
  Share2,
} from 'lucide-react';
import AppFooter from './AppFooter.jsx';
import MoonPhaseViewer from './MoonPhaseViewer.jsx';
import { formatTemplate, getTranslations } from '../utils/i18n.js';
import { cityNameFromTimeZone, getDeviceTimeZone } from '../utils/location.js';
import { getLocalIsoDate } from '../utils/time.js';

export function isValidCreateCode(code = '') {
  return /^[A-Z]{2}\d{4}$/.test(String(code || '').trim().toUpperCase());
}

export function isValidEnterCode(code = '') {
  return /^(?:[A-Z]{2}\d{4}|\d{4})$/.test(String(code || '').trim().toUpperCase());
}

function parseCodeToSlots(raw = '') {
  const clean = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (/^\d{1,4}$/.test(clean) && !/[A-Z]/.test(clean)) {
    return ['', '', clean[0] || '', clean[1] || '', clean[2] || '', clean[3] || ''];
  }
  const letters = clean.replace(/[^A-Z]/g, '').slice(0, 2);
  const digits = clean.replace(/\D/g, '').slice(0, 4);
  return [
    letters[0] || '',
    letters[1] || '',
    digits[0] || '',
    digits[1] || '',
    digits[2] || '',
    digits[3] || '',
  ];
}

function slotsToCode(slots) {
  return `${slots[0] || ''}${slots[1] || ''}${slots[2] || ''}${slots[3] || ''}${slots[4] || ''}${slots[5] || ''}`;
}

export function PinCodeInput({
  value,
  onChange,
  isDark,
  lang = 'es',
  autoFocus = false,
  disabled = false,
  allowLegacyDigits = false,
}) {
  const t = getTranslations(lang);
  const inputsRef = useRef([]);
  const [slots, setSlots] = useState(() => parseCodeToSlots(value));

  useEffect(() => {
    const joined = slotsToCode(slots);
    if ((value || '').toUpperCase() !== joined) {
      setSlots(parseCodeToSlots(value));
    }
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (autoFocus) {
      setTimeout(() => inputsRef.current[0]?.focus(), 30);
    }
  }, [autoFocus]);

  function commitSlots(nextSlots) {
    setSlots(nextSlots);
    onChange(slotsToCode(nextSlots));
  }

  function applyFullString(rawText) {
    const clean = String(rawText || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (!clean) return false;

    const letters = clean.replace(/[^A-Z]/g, '').slice(0, 2);
    const digits = clean.replace(/\D/g, '').slice(0, 4);

    if (letters.length === 2 && digits.length > 0) {
      const next = [
        letters[0],
        letters[1],
        digits[0] || '',
        digits[1] || '',
        digits[2] || '',
        digits[3] || '',
      ];
      commitSlots(next);
      const focusIdx = Math.min(5, 1 + digits.length);
      inputsRef.current[focusIdx]?.focus();
      return true;
    }

    if (letters.length === 0 && digits.length > 0) {
      const next = allowLegacyDigits
        ? ['', '', digits[0] || '', digits[1] || '', digits[2] || '', digits[3] || '']
        : [
            slots[0],
            slots[1],
            digits[0] || '',
            digits[1] || '',
            digits[2] || '',
            digits[3] || '',
          ];
      commitSlots(next);
      const focusIdx = Math.min(5, 2 + digits.length - 1);
      inputsRef.current[focusIdx]?.focus();
      return true;
    }

    if (letters.length > 0) {
      const next = [
        letters[0] || '',
        letters[1] || '',
        digits[0] || slots[2],
        digits[1] || slots[3],
        digits[2] || slots[4],
        digits[3] || slots[5],
      ];
      commitSlots(next);
      const focusIdx = letters.length < 2 ? letters.length : Math.min(5, 2 + digits.length);
      inputsRef.current[focusIdx]?.focus();
      return true;
    }

    return false;
  }

  function setCharAt(index, rawValue) {
    const isLetterSlot = index < 2;
    const upper = String(rawValue || '').toUpperCase();
    const alphaNum = upper.replace(/[^A-Z0-9]/g, '');

    if (!alphaNum) {
      const next = [...slots];
      next[index] = '';
      commitSlots(next);
      return;
    }

    // Autocompletar si el usuario pega o usa autofill de un código completo
    if (alphaNum.length >= 6 || (alphaNum.length === 4 && /^\d{4}$/.test(alphaNum))) {
      if (applyFullString(alphaNum)) return;
    }

    // Compatibilidad fluida: si un usuario con PIN antiguo de 4 dígitos empieza a escribir números en la casilla 1
    if (
      isLetterSlot &&
      allowLegacyDigits &&
      !slots[0] &&
      !slots[1] &&
      /^\d+$/.test(alphaNum)
    ) {
      const digits = alphaNum.slice(0, 4);
      const next = ['', '', digits[0] || '', digits[1] || '', digits[2] || '', digits[3] || ''];
      commitSlots(next);
      const focusIdx = Math.min(5, 2 + digits.length);
      inputsRef.current[focusIdx]?.focus();
      return;
    }

    const filtered = isLetterSlot
      ? alphaNum.replace(/[^A-Z]/g, '')
      : alphaNum.replace(/\D/g, '');

    if (!filtered) {
      return;
    }

    const prevChar = slots[index];
    let char = filtered;
    if (filtered.length > 1) {
      if (prevChar && filtered.includes(prevChar)) {
        const idx = filtered.indexOf(prevChar);
        const rest = filtered.slice(0, idx) + filtered.slice(idx + 1);
        char = rest.slice(-1);
      } else {
        char = filtered.slice(-1);
      }
    }

    const next = [...slots];
    next[index] = char;
    commitSlots(next);
    if (index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index, e) {
    if (e.key === 'Backspace') {
      if (slots[index]) {
        e.preventDefault();
        const next = [...slots];
        next[index] = '';
        commitSlots(next);
      } else if (index > 0) {
        e.preventDefault();
        const next = [...slots];
        next[index - 1] = '';
        commitSlots(next);
        inputsRef.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  }

  function handlePaste(e) {
    e.preventDefault();
    const pasted = e.clipboardData?.getData('text') || '';
    applyFullString(pasted);
  }

  const slotBaseClass = `w-9 h-11 sm:w-11 sm:h-12 rounded-xl border text-center text-lg sm:text-xl font-semibold uppercase tabular-clock focus:outline-none focus:ring-2 transition-colors ${
    isDark
      ? 'border-[#2D3B5E] bg-[#111728] text-[#F5F4F0] placeholder:text-[#3A4A73] focus:border-indigo-400 focus:ring-indigo-400/25'
      : 'border-[#DFDBD2] bg-[#FAF9F6] text-[#1F1E1C] placeholder:text-[#CCC7BD] focus:border-[#8C8476] focus:ring-[#D6D2C9]/60'
  }`;

  const hintClass = `text-[10px] font-medium uppercase tracking-[0.12em] ${
    isDark ? 'text-[#7F8CAE]' : 'text-[#9C978E]'
  }`;

  return (
    <div className="flex flex-col items-center gap-1.5" onPaste={handlePaste}>
      <div className="flex items-start justify-center gap-2 sm:gap-2.5">
        {/* Grupo de 2 letras */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {[0, 1].map((idx) => (
              <input
                key={idx}
                ref={(el) => {
                  inputsRef.current[idx] = el;
                }}
                type="text"
                inputMode="text"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                autoComplete="off"
                maxLength={6}
                disabled={disabled}
                value={slots[idx]}
                placeholder="A"
                aria-label={formatTemplate(t.pinLetterAria, { n: idx + 1 })}
                onChange={(e) => setCharAt(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                onFocus={(e) => e.target.select()}
                className={slotBaseClass}
              />
            ))}
          </div>
          <span className={hintClass}>{t.codeLettersHint}</span>
        </div>

        {/* Separador */}
        <span
          aria-hidden="true"
          className={`pt-2.5 sm:pt-3 text-base font-medium select-none ${
            isDark ? 'text-[#55648A]' : 'text-[#BFB9AE]'
          }`}
        >
          –
        </span>

        {/* Grupo de 4 números */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {[2, 3, 4, 5].map((idx) => (
              <input
                key={idx}
                ref={(el) => {
                  inputsRef.current[idx] = el;
                }}
                type="text"
                inputMode="numeric"
                enterKeyHint={idx === 5 ? 'go' : 'next'}
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                disabled={disabled}
                value={slots[idx]}
                placeholder="0"
                aria-label={formatTemplate(t.pinDigitAria, { n: idx - 1 })}
                onChange={(e) => setCharAt(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                onFocus={(e) => e.target.select()}
                className={slotBaseClass}
              />
            ))}
          </div>
          <span className={hintClass}>{t.codeDigitsHint}</span>
        </div>
      </div>
    </div>
  );
}

export default function WelcomeScreen({
  isDark = false,
  lang = 'es',
  initialMode = 'enter',
  onEnterBoard,
  onNavigate,
}) {
  const t = getTranslations(lang);

  // 'enter' (por defecto) | 'create' | 'created' (compartir link con la pareja)
  const [mode, setMode] = useState(initialMode === 'create' ? 'create' : 'enter');

  // Estado para ingresar con código (2 letras + 4 números, o código antiguo de 4 dígitos)
  const [enterCode, setEnterCode] = useState('');
  const [entering, setEntering] = useState(false);
  const [enterError, setEnterError] = useState('');

  // Estado para crear nueva pareja (2 nombres + código de 2 letras y 4 números; ubicación automática)
  const [personA, setPersonA] = useState('');
  const [personB, setPersonB] = useState('');
  const [createCode, setCreateCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  // Datos de la pareja recién creada para compartir el enlace
  const [createdSession, setCreatedSession] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const localTz = getDeviceTimeZone();
  const todayIso = getLocalIsoDate(new Date(), localTz);

  useEffect(() => {
    if (initialMode === 'create' || initialMode === 'enter') {
      setMode(initialMode);
    }
  }, [initialMode]);

  function switchMode(nextMode) {
    setMode(nextMode);
    setCreateError('');
    setEnterError('');
  }

  async function handleEnterSubmit(e) {
    e.preventDefault();
    if (entering) return;

    if (!isValidEnterCode(enterCode)) {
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
      if (response.status === 401 || response.status === 404) {
        throw new Error(t.errWrongCode);
      }
      if (!response.ok || !data.slug) {
        throw new Error(t.errVerifyCode);
      }
      onEnterBoard(data.slug, data.boardToken, {
        board: data.board || null,
        latestNote: data.latestNote ?? null,
        recentEmojis: Array.isArray(data.recentEmojis) ? data.recentEmojis : [],
      });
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
    const cleanCode = String(createCode || '').trim().toUpperCase();

    if (!cleanA || !cleanB) {
      setCreateError(t.errEnterTwoNames);
      return;
    }
    if (!isValidCreateCode(cleanCode)) {
      setCreateError(t.errCreatePin4);
      return;
    }

    setCreating(true);
    setCreateError('');

    try {
      const tzA = getDeviceTimeZone();
      const fallbackCityA = cityNameFromTimeZone(tzA);

      const response = await fetch('/api/board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          person_a_name: cleanA,
          city_a_name: fallbackCityA,
          city_a_tz: tzA,
          city_a_lat: 0,
          city_a_lon: 0,
          person_b_name: cleanB,
          city_b_name: '',
          city_b_tz: '',
          city_b_lat: 0,
          city_b_lon: 0,
          access_code: cleanCode,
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

      setCreatedSession({
        slug: data.slug,
        boardToken: data.boardToken,
        board: data.board || null,
        code: cleanCode,
        partnerName: cleanB,
      });
      setMode('created');
    } catch (err) {
      setCreateError(err.message || t.errCreateCouple);
    } finally {
      setCreating(false);
    }
  }

  async function handleShareCreatedLink() {
    if (!createdSession) return;
    const shareUrl = `${window.location.origin}/${createdSession.slug}`;
    const shareText = formatTemplate(t.shareMessageText, {
      appName: t.appName,
      code: createdSession.code,
      url: shareUrl,
    });

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: t.appName,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      window.prompt(t.copyPrompt, shareUrl);
    }
  }

  async function handleCopyCreatedLink() {
    if (!createdSession) return;
    const shareUrl = `${window.location.origin}/${createdSession.slug}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      window.prompt(t.copyPrompt, shareUrl);
    }
  }

  function handleEnterCreatedSpace() {
    if (!createdSession) return;
    onEnterBoard(createdSession.slug, createdSession.boardToken, {
      board: createdSession.board,
      latestNote: null,
      chosenSide: 'a',
    });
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

  const subtleBtnClass = isDark
    ? 'border-[#273352] bg-[#1B243B] text-[#DCE2F2] hover:bg-[#232F4D]'
    : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#4A4742] hover:bg-[#F1EFE9]';

  return (
    <div
      className={`relative z-10 min-h-screen flex flex-col items-center justify-center px-4 py-8 md:py-12 transition-colors duration-500 ${
        isDark ? 'text-[#F4F3EE]' : 'text-[#1F1E1C]'
      }`}
    >
      <div className="w-full max-w-md space-y-6">
        {/* Luna grande centrada */}
        <header className="flex flex-col items-center justify-center">
          <MoonPhaseViewer date={todayIso} isDark={isDark} size="large" lang={lang} />
        </header>

        {/* Tarjeta principal */}
        <main className={`rounded-2xl border shadow-sm transition-colors duration-500 ${cardClass}`}>
          {/* VISTA 1 (POR DEFECTO): INGRESAR */}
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
                allowLegacyDigits
                disabled={entering}
              />

              {enterError && <p className="text-xs text-red-500">{enterError}</p>}

              <div className="space-y-4">
                <button
                  type="submit"
                  disabled={!isValidEnterCode(enterCode) || entering}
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
                      isDark
                        ? 'text-[#DCE2F2] hover:text-white'
                        : 'text-[#1F1E1C] hover:text-[#4A4742]'
                    }`}
                  >
                    {t.createCoupleLink}
                  </button>
                </p>
              </div>
            </form>
          )}

          {/* VISTA 2: CREAR PAREJA (SOLO 2 NOMBRES + PIN DE 4 DÍGITOS) */}
          {mode === 'create' && (
            <form onSubmit={handleCreateSubmit} className="p-6 sm:p-7 space-y-5">
              <div>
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

              <div className="space-y-3.5">
                <div>
                  <label
                    className={`block text-xs font-medium mb-1.5 ${
                      isDark ? 'text-[#B5C0DC]' : 'text-[#5C5852]'
                    }`}
                  >
                    {t.yourNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    autoFocus
                    value={personA}
                    onChange={(e) => setPersonA(e.target.value)}
                    placeholder={t.namePlaceholder1}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none transition-colors ${inputClass}`}
                  />
                </div>

                <div>
                  <label
                    className={`block text-xs font-medium mb-1.5 ${
                      isDark ? 'text-[#B5C0DC]' : 'text-[#5C5852]'
                    }`}
                  >
                    {t.partnerNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={personB}
                    onChange={(e) => setPersonB(e.target.value)}
                    placeholder={t.namePlaceholder2}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none transition-colors ${inputClass}`}
                  />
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

          {/* VISTA 3: COMPARTIR ENLACE CON LA PAREJA RECIÉN CREADA */}
          {mode === 'created' && createdSession && (
            <div className="p-6 sm:p-8 space-y-6 text-center">
              <div className="space-y-1.5">
                <h2 className="text-lg sm:text-xl font-semibold tracking-tight">
                  {t.coupleCreatedTitle}
                </h2>
                <p className={`text-xs sm:text-sm ${isDark ? 'text-[#8C98B8]' : 'text-[#73706A]'}`}>
                  {formatTemplate(t.coupleCreatedSubtitle, {
                    partner: createdSession.partnerName,
                  })}
                </p>
              </div>

              {/* Enlace + código */}
              <div
                className={`rounded-xl border p-4 space-y-2.5 ${
                  isDark
                    ? 'border-[#232D47] bg-[#111728]/75'
                    : 'border-[#EFECE6] bg-[#FAF9F6]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-mono truncate ${
                      isDark ? 'text-[#C6D2F0]' : 'text-[#4A4742]'
                    }`}
                  >
                    {typeof window !== 'undefined'
                      ? `${window.location.origin}/${createdSession.slug}`
                      : `/${createdSession.slug}`}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCreatedLink}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${subtleBtnClass}`}
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" />
                        <span>{t.copied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>{t.copyLink}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-center">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-mono font-semibold border ${
                      isDark
                        ? 'border-indigo-400/25 bg-indigo-400/10 text-indigo-200'
                        : 'border-[#E5DEC9] bg-[#FAF6EC] text-[#6E5C38]'
                    }`}
                  >
                    <Lock className="w-3 h-3" />
                    <span>{createdSession.code}</span>
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleShareCreatedLink}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-medium shadow-sm transition-colors ${primaryBtnClass}`}
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{t.linkCopied}</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-4 h-4" />
                      <span>{t.shareLinkButton}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleEnterCreatedSpace}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-medium transition-colors ${subtleBtnClass}`}
                >
                  <span>{t.enterOurSpace}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </main>

        <AppFooter isDark={isDark} lang={lang} onNavigate={onNavigate} />
      </div>
    </div>
  );
}
