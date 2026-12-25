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
  const [slots, setSlots] = useState(() => [0, 1, 2, 3].map((i) => value[i] || ''));

  useEffect(() => {
    const joined = slots.join('');
    if (value !== joined) {
      setSlots([0, 1, 2, 3].map((i) => value[i] || ''));
    }
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (autoFocus) {
      setTimeout(() => inputsRef.current[0]?.focus(), 30);
    }
  }, [autoFocus]);

  function commitSlots(nextSlots) {
    setSlots(nextSlots);
    onChange(nextSlots.join(''));
  }

  function setDigitAt(index, rawValue) {
    const clean = rawValue.replace(/\D/g, '');
    if (!clean) {
      const next = [...slots];
      next[index] = '';
      commitSlots(next);
      return;
    }

    if (clean.length >= 4) {
      const next = [0, 1, 2, 3].map((i) => clean[i] || '');
      commitSlots(next);
      inputsRef.current[3]?.focus();
      return;
    }

    const prevDigit = slots[index];
    let digit = clean;
    if (clean.length > 1) {
      if (prevDigit && clean.includes(prevDigit)) {
        const idx = clean.indexOf(prevDigit);
        const rest = clean.slice(0, idx) + clean.slice(idx + 1);
        digit = rest.slice(-1);
      } else {
        digit = clean.slice(-1);
      }
    }

    const next = [...slots];
    next[index] = digit;
    commitSlots(next);
    if (index < 3) {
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
    } else if (e.key === 'ArrowRight' && index < 3) {
      inputsRef.current[index + 1]?.focus();
    }
  }

  function handlePaste(e) {
    e.preventDefault();
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 4);
    if (!pasted) return;
    const next = [0, 1, 2, 3].map((i) => pasted[i] || '');
    commitSlots(next);
    const focusIdx = Math.min(3, pasted.length - 1);
    inputsRef.current[Math.max(0, focusIdx)]?.focus();
  }

  return (
    <div className="flex items-center justify-center gap-2.5 sm:gap-3" onPaste={handlePaste}>
      {slots.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputsRef.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          enterKeyHint={idx === 3 ? 'go' : 'next'}
          autoComplete="one-time-code"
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

  // Estado para ingresar con nombre + código de 4 dígitos
  const [enterName, setEnterName] = useState('');
  const [enterCode, setEnterCode] = useState('');
  const [entering, setEntering] = useState(false);
  const [enterError, setEnterError] = useState('');

  // Estado para crear nueva pareja (solo 2 nombres + PIN; ubicación automática)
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

    const cleanName = enterName.trim();
    if (!cleanName) {
      setEnterError(t.errEnterName);
      return;
    }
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
          name: cleanName,
          access_code: enterCode,
        }),
      });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(t.errBoardApiOffline);
      }
      const data = await response.json();
      if (response.status === 401 || response.status === 404) {
        throw new Error(t.errInvalidCredentials);
      }
      if (!response.ok || !data.slug) {
        throw new Error(t.errVerifyCode);
      }
      onEnterBoard(data.slug, data.boardToken, {
        board: data.board || null,
        latestNote: data.latestNote ?? null,
        recentEmojis: Array.isArray(data.recentEmojis) ? data.recentEmojis : [],
        chosenSide: data.matchedSide || null,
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

    if (!cleanA || !cleanB) {
      setCreateError(t.errEnterTwoNames);
      return;
    }
    if (!/^\d{4}$/.test(createCode)) {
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

      setCreatedSession({
        slug: data.slug,
        boardToken: data.boardToken,
        board: data.board || null,
        code: createCode,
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

              <div className="space-y-4">
                <input
                  type="text"
                  required
                  maxLength={60}
                  autoFocus
                  value={enterName}
                  onChange={(e) => setEnterName(e.target.value)}
                  placeholder={t.enterNamePlaceholder}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-center focus:outline-none transition-colors ${inputClass}`}
                />

                <PinCodeInput
                  value={enterCode}
                  onChange={setEnterCode}
                  isDark={isDark}
                  lang={lang}
                  disabled={entering}
                />
              </div>

              {enterError && <p className="text-xs text-red-500">{enterError}</p>}

              <div className="space-y-4">
                <button
                  type="submit"
                  disabled={!enterName.trim() || enterCode.length !== 4 || entering}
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
