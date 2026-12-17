import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, Send } from 'lucide-react';
import { formatNoteTimestamp } from '../utils/time.js';

const STORAGE_KEY = 'bajo-la-misma-luna:author-side';
const MAX_LENGTH = 280;

export default function NoteBox({
  personAName,
  personBName,
  latestNote,
  recentNotes = [],
  now,
  sending,
  onSendNote,
}) {
  const [authorSide, setAuthorSide] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'b' ? 'b' : 'a';
    } catch {
      return 'a';
    }
  });
  const [content, setContent] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, authorSide);
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }, [authorSide]);

  const activeAuthorName = authorSide === 'b' ? personBName : personAName;
  const remaining = MAX_LENGTH - content.length;
  const previousNotes = recentNotes.slice(1);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || sending) return;

    setFormError('');
    try {
      await onSendNote({
        author_name: activeAuthorName,
        content: trimmed,
      });
      setContent('');
    } catch (err) {
      setFormError(err.message || 'No se pudo enviar la nota.');
    }
  }

  function handleKeyDown(e) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      handleSubmit(e);
    }
  }

  return (
    <section className="rounded-2xl border border-[#E7E5E0] bg-white shadow-sm shadow-black/[0.02] overflow-hidden">
      {/* Parte superior: última nota */}
      <div className="p-5 sm:p-6 bg-[#FCFBF9] border-b border-[#EFECE6]">
        {latestNote ? (
          <div>
            <p className="text-[15px] sm:text-base leading-relaxed text-[#1F1E1C] whitespace-pre-wrap break-words">
              {latestNote.content}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#8C877E]">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-[#F1EFEA] px-2.5 py-0.5 font-medium text-[#4A4742]">
                  {latestNote.author_name}
                </span>
                <span>{formatNoteTimestamp(latestNote.created_at, now)}</span>
              </div>

              {previousNotes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHistory((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs text-[#8C877E] hover:text-[#1F1E1C] transition-colors"
                >
                  <span>
                    {showHistory
                      ? 'Ocultar anteriores'
                      : `Ver anteriores (${previousNotes.length})`}
                  </span>
                  {showHistory ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>

            {/* Mini historial discreto */}
            {showHistory && previousNotes.length > 0 && (
              <ul className="mt-4 pt-3 border-t border-[#EFECE6] space-y-2.5">
                {previousNotes.map((note) => (
                  <li
                    key={note.id}
                    className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 text-xs"
                  >
                    <p className="text-[#524F49] break-words">
                      <span className="font-medium text-[#1F1E1C] mr-1.5">
                        {note.author_name}:
                      </span>
                      {note.content}
                    </p>
                    <span className="shrink-0 text-[11px] text-[#9C978E]">
                      {formatNoteTimestamp(note.created_at, now)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p className="text-sm text-[#8C877E] italic">
            Todavía no hay notas. Deja la primera nota aquí abajo.
          </p>
        )}
      </div>

      {/* Parte inferior: formulario de nueva nota */}
      <form onSubmit={handleSubmit} className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="inline-flex items-center rounded-full bg-[#F4F2ED] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setAuthorSide('a')}
              className={`rounded-full px-3 py-1 font-medium transition-all ${
                authorSide === 'a'
                  ? 'bg-white text-[#1F1E1C] shadow-sm'
                  : 'text-[#73706A] hover:text-[#1F1E1C]'
              }`}
            >
              {personAName}
            </button>
            <button
              type="button"
              onClick={() => setAuthorSide('b')}
              className={`rounded-full px-3 py-1 font-medium transition-all ${
                authorSide === 'b'
                  ? 'bg-white text-[#1F1E1C] shadow-sm'
                  : 'text-[#73706A] hover:text-[#1F1E1C]'
              }`}
            >
              {personBName}
            </button>
          </div>

          <span
            className={`text-xs tabular-clock ${
              remaining <= 30 ? 'text-amber-700 font-medium' : 'text-[#A39E95]'
            }`}
          >
            {content.length}/{MAX_LENGTH}
          </span>
        </div>

        <div className="flex items-end gap-2.5">
          <textarea
            rows={2}
            value={content}
            maxLength={MAX_LENGTH}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Escribe una nota breve como ${activeAuthorName}...`}
            className="w-full resize-none rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F1E1C] placeholder:text-[#A39E95] focus:bg-white focus:border-[#C8C3B8] focus:outline-none transition-colors"
          />

          <button
            type="submit"
            disabled={!content.trim() || sending}
            aria-label="Enviar nota"
            title="Enviar nota (Ctrl+Enter)"
            className="shrink-0 inline-flex items-center justify-center h-11 w-11 rounded-xl bg-[#1F1E1C] text-white hover:bg-[#35332F] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>

        {formError && (
          <p className="mt-2 text-xs text-red-600">{formError}</p>
        )}
      </form>
    </section>
  );
}
