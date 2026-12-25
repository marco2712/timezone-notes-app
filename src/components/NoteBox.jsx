import React, { useEffect, useRef, useState } from 'react';
import { Clock, Loader2, PenLine, RotateCcw, Send } from 'lucide-react';
import LinkifiedText from './LinkifiedText.jsx';
import { formatTemplate, getTranslations } from '../utils/i18n.js';
import {
  formatNoteFullTimestamp,
  formatNoteTimestamp,
  getUtcOffsetMinutes,
} from '../utils/time.js';

const MAX_LENGTH = 280;

function getSideStorageKey(boardSlug) {
  return `bajo_luna_side_${boardSlug || 'board'}`;
}

function getSavedSide(boardSlug) {
  if (typeof window === 'undefined' || !boardSlug) return null;
  try {
    const val = window.localStorage.getItem(getSideStorageKey(boardSlug));
    return val === 'a' || val === 'b' ? val : null;
  } catch {
    return null;
  }
}

function saveSide(boardSlug, side) {
  if (typeof window === 'undefined' || !boardSlug || (side !== 'a' && side !== 'b')) {
    return;
  }
  try {
    window.localStorage.setItem(getSideStorageKey(boardSlug), side);
  } catch {
    // Ignorar si localStorage no está disponible
  }
}

function detectSideByTimeZone(cityATz, cityBTz, now = new Date()) {
  if (typeof Intl === 'undefined' || !cityATz || !cityBTz) return null;
  let deviceTz = '';
  try {
    deviceTz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return null;
  }
  if (!deviceTz) return null;

  // 1. Coincidencia exacta de zona horaria IANA
  const exactA = deviceTz === cityATz;
  const exactB = deviceTz === cityBTz;
  if (exactA && !exactB) return 'a';
  if (exactB && !exactA) return 'b';

  // 2. Coincidencia única por desfase UTC (ej. Madrid vs Roma cuando la otra persona está en América)
  const offsetDevice = getUtcOffsetMinutes(now, deviceTz);
  const offsetA = getUtcOffsetMinutes(now, cityATz);
  const offsetB = getUtcOffsetMinutes(now, cityBTz);
  if (offsetA !== offsetB) {
    if (offsetDevice === offsetA) return 'a';
    if (offsetDevice === offsetB) return 'b';
  }

  return null;
}

export default function NoteBox({
  boardSlug,
  currentSide = null,
  latestNote,
  now,
  personAName = '',
  personBName = '',
  cityATz,
  cityBTz,
  isDark = false,
  lang = 'es',
  locale = 'es-ES',
  sending,
  extraAction = null,
  onSendNote,
}) {
  const t = getTranslations(lang);
  const authorA = personAName?.trim() || t.personAFallback;
  const authorB = personBName?.trim() || t.personBFallback;
  const authorOptions = [
    { side: 'a', name: authorA },
    { side: 'b', name: authorB },
  ];

  // null = cerrado | 'choose' = elegir persona (solo si no se pudo detectar) | 'write' = escribir nota
  const [step, setStep] = useState(null);
  const [selectedSide, setSelectedSide] = useState(null);
  const [draft, setDraft] = useState('');
  const [formError, setFormError] = useState('');

  const textareaRef = useRef(null);

  const selectedAuthor =
    selectedSide === 'b' ? authorB : selectedSide === 'a' ? authorA : '';

  useEffect(() => {
    if (step === 'write') {
      setTimeout(() => textareaRef.current?.focus(), 30);
    }
  }, [step]);

  function resolveKnownSide() {
    if (currentSide === 'a' || currentSide === 'b') return currentSide;
    const saved = getSavedSide(boardSlug);
    if (saved) return saved;
    const detected = detectSideByTimeZone(cityATz, cityBTz, now);
    if (detected) {
      saveSide(boardSlug, detected);
      return detected;
    }
    return null;
  }

  function startFlow() {
    setDraft('');
    setFormError('');
    const knownSide = resolveKnownSide();
    if (knownSide) {
      setSelectedSide(knownSide);
      setStep('write');
    } else {
      setSelectedSide(null);
      setStep('choose');
    }
  }

  function handleSelectSide(side) {
    saveSide(boardSlug, side);
    setSelectedSide(side);
    setFormError('');
    setStep('write');
  }

  function closeFlow() {
    setDraft('');
    setSelectedSide(null);
    setFormError('');
    setStep(null);
  }

  async function handleSubmit(e) {
    e?.preventDefault();
    const cleanContent = draft.trim();
    if (!selectedAuthor || !cleanContent || sending) return;

    setFormError('');
    try {
      await onSendNote({
        author_name: selectedAuthor,
        content: cleanContent,
      });
      closeFlow();
    } catch (err) {
      setFormError(err.message || t.noteSaveError);
    }
  }

  function handleTextareaKeyDown(e) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    }
  }

  const remaining = MAX_LENGTH - draft.length;
  const postedLabel = formatNoteTimestamp(latestNote?.created_at, now, lang, locale);
  const postedFullLabel = formatNoteFullTimestamp(latestNote?.created_at, lang, locale);

  return (
    <section className="space-y-4">
      {/* Box superior: muestra el último mensaje sin traducir, su autor y la hora localizada */}
      <div
        className={`rounded-2xl border shadow-sm overflow-hidden transition-colors duration-500 ${
          isDark
            ? 'border-[#232D47] bg-[#151C2E] shadow-black/25'
            : 'border-[#E7E5E0] bg-white shadow-black/[0.02]'
        }`}
      >
        <div className="px-5 py-5 sm:px-6 sm:py-6">
          {latestNote?.content ? (
            <p
              className={`text-[15px] sm:text-base leading-relaxed whitespace-pre-wrap break-words text-center ${
                isDark ? 'text-[#F4F3EE]' : 'text-[#1F1E1C]'
              }`}
            >
              <LinkifiedText text={latestNote.content} isDark={isDark} />
            </p>
          ) : (
            <p
              className={`text-sm italic text-center ${
                isDark ? 'text-[#6E7A9C]' : 'text-[#A8A39A]'
              }`}
            >
              {t.noNotesYet}
            </p>
          )}
        </div>

        {(latestNote?.author_name || postedLabel) && (
          <footer
            className={`flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 sm:px-6 border-t text-xs transition-colors duration-500 ${
              isDark
                ? 'bg-[#111728] border-[#232D47] text-[#C6D2F0]'
                : 'bg-[#FAF9F6] border-[#EFECE6] text-[#4A4742]'
            }`}
          >
            <span className="font-medium">
              {latestNote?.author_name ? `— ${latestNote.author_name}` : ''}
            </span>

            {postedLabel && (
              <time
                dateTime={latestNote.created_at}
                title={postedFullLabel}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium tabular-clock border transition-colors ${
                  isDark
                    ? 'bg-[#172038] border-[#263354] text-[#9EB0DC]'
                    : 'bg-white border-[#EAE6DD] text-[#7D786F]'
                }`}
              >
                <Clock className="w-3 h-3 opacity-75 shrink-0" aria-hidden="true" />
                <span>{postedLabel}</span>
              </time>
            )}
          </footer>
        )}
      </div>

      {/* Paso 0: Botón centrado + botón de emojis */}
      {step === null && (
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={startFlow}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium shadow-sm transition-colors ${
              isDark
                ? 'bg-[#E8ECF8] text-[#111728] hover:bg-white'
                : 'bg-[#1F1E1C] text-white hover:bg-[#35332F]'
            }`}
          >
            <PenLine className="w-4 h-4" />
            <span>{t.writeNewNote}</span>
          </button>
          {extraAction}
        </div>
      )}

      {/* Paso 1: Elegir quién escribe la nota según los nombres de la pareja */}
      {step === 'choose' && (
        <div
          className={`rounded-2xl border p-5 shadow-sm text-center transition-colors duration-500 ${
            isDark
              ? 'border-[#232D47] bg-[#151C2E] shadow-black/25'
              : 'border-[#E7E5E0] bg-white shadow-black/[0.02]'
          }`}
        >
          <p
            className={`text-sm font-medium ${
              isDark ? 'text-[#DCE2F2]' : 'text-[#1F1E1C]'
            }`}
          >
            {t.whoWritesNote}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            {authorOptions.map((option) => (
              <button
                key={option.side}
                type="button"
                onClick={() => handleSelectSide(option.side)}
                className={`min-w-[116px] rounded-xl px-5 py-2.5 text-sm font-medium border transition-colors ${
                  isDark
                    ? 'border-[#2E3C61] bg-[#1B243B] text-[#F4F3EE] hover:bg-[#E8ECF8] hover:text-[#111728]'
                    : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#1F1E1C] hover:bg-[#1F1E1C] hover:text-white'
                }`}
              >
                {option.name}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={closeFlow}
            className={`mt-4 text-xs transition-colors ${
              isDark
                ? 'text-[#7F8CAE] hover:text-white'
                : 'text-[#8C877E] hover:text-[#1F1E1C]'
            }`}
          >
            {t.cancel}
          </button>
        </div>
      )}

      {/* Paso 2: Escribir y guardar la nota como el autor elegido */}
      {step === 'write' && (
        <form
          onSubmit={handleSubmit}
          className={`rounded-2xl border p-4 sm:p-5 shadow-sm transition-colors duration-500 ${
            isDark
              ? 'border-[#232D47] bg-[#151C2E] shadow-black/25'
              : 'border-[#E7E5E0] bg-white shadow-black/[0.02]'
          }`}
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                isDark
                  ? 'bg-[#1E2842] text-[#C6D2F0]'
                  : 'bg-[#F3F1EC] text-[#4A4742]'
              }`}
            >
              {selectedAuthor}
            </span>

            <button
              type="button"
              onClick={() => setStep('choose')}
              disabled={sending}
              className={`text-xs transition-colors ${
                isDark
                  ? 'text-[#7F8CAE] hover:text-white'
                  : 'text-[#8C877E] hover:text-[#1F1E1C]'
              }`}
            >
              {t.changePerson}
            </button>
          </div>

          <textarea
            ref={textareaRef}
            rows={3}
            value={draft}
            maxLength={MAX_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            placeholder={formatTemplate(t.writeNotePlaceholder, { name: selectedAuthor })}
            className={`w-full resize-none bg-transparent text-base leading-relaxed focus:outline-none ${
              isDark
                ? 'text-[#F4F3EE] placeholder:text-[#6E7A9C]'
                : 'text-[#1F1E1C] placeholder:text-[#A8A39A]'
            }`}
          />

          {formError && <p className="mt-2 text-xs text-red-500">{formError}</p>}

          <div
            className={`mt-3 flex flex-wrap items-center justify-between gap-2 pt-3 border-t ${
              isDark ? 'border-[#232D47]' : 'border-[#F1EEE8]'
            }`}
          >
            <span
              className={`text-xs tabular-clock ${
                remaining <= 30
                  ? isDark
                    ? 'text-amber-300 font-medium'
                    : 'text-amber-700 font-medium'
                  : isDark
                  ? 'text-[#7F8CAE]'
                  : 'text-[#A39E95]'
              }`}
            >
              {draft.length}/{MAX_LENGTH}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeFlow}
                disabled={sending}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  isDark
                    ? 'text-[#9CA8C7] hover:bg-[#1E2842] hover:text-white'
                    : 'text-[#73706A] hover:bg-[#F4F2ED] hover:text-[#1F1E1C]'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.cancel}</span>
              </button>
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium disabled:opacity-40 transition-colors ${
                  isDark
                    ? 'bg-[#E8ECF8] text-[#111728] hover:bg-white'
                    : 'bg-[#1F1E1C] text-white hover:bg-[#35332F]'
                }`}
              >
                {sending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{t.saveNote}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
