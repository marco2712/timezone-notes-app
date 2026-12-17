import React, { useEffect, useRef, useState } from 'react';
import { Check, Eraser, Loader2, RotateCcw, Send, X } from 'lucide-react';
import { formatNoteTimestamp } from '../utils/time.js';

const LAST_NAME_KEY = 'bajo-la-misma-luna:last-editor-name';
const MAX_LENGTH = 280;

export default function NoteBox({
  latestNote,
  now,
  isDark = false,
  sending,
  onSendNote,
}) {
  const savedContent = latestNote?.content ?? '';

  const [draft, setDraft] = useState(savedContent);
  const [askNameOpen, setAskNameOpen] = useState(false);
  const [editorName, setEditorName] = useState(() => {
    try {
      return localStorage.getItem(LAST_NAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [formError, setFormError] = useState('');

  const lastSyncedContentRef = useRef(savedContent);
  const textareaRef = useRef(null);
  const nameInputRef = useRef(null);

  // Sincronizar con la nota cargada o actualizada por polling si el usuario no ha editado el borrador
  useEffect(() => {
    if (savedContent !== lastSyncedContentRef.current) {
      setDraft((currentDraft) =>
        currentDraft === lastSyncedContentRef.current ? savedContent : currentDraft
      );
      lastSyncedContentRef.current = savedContent;
    }
  }, [savedContent]);

  // Autofocus al abrir el box que pregunta el nombre
  useEffect(() => {
    if (askNameOpen) {
      setTimeout(() => {
        nameInputRef.current?.focus();
      }, 40);
    }
  }, [askNameOpen]);

  const isDirty = draft.trim() !== savedContent.trim();

  function openNamePrompt() {
    if (!draft.trim() || !isDirty || sending) return;
    setFormError('');
    setAskNameOpen(true);
  }

  function handleTextareaKeyDown(e) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      openNamePrompt();
    }
  }

  function handleStartNewNote() {
    setDraft('');
    setFormError('');
    setTimeout(() => textareaRef.current?.focus(), 20);
  }

  function handleDiscard() {
    setDraft(savedContent);
    setFormError('');
    setAskNameOpen(false);
  }

  async function handleConfirmSave(e) {
    e.preventDefault();
    const cleanName = editorName.trim();
    const cleanContent = draft.trim();

    if (!cleanName) {
      setFormError('Escribe tu nombre para guardar el mensaje.');
      return;
    }
    if (!cleanContent) {
      setFormError('El mensaje no puede estar vacío.');
      return;
    }

    setFormError('');
    try {
      await onSendNote({
        author_name: cleanName,
        content: cleanContent,
      });
      lastSyncedContentRef.current = cleanContent;
      setDraft(cleanContent);
      try {
        localStorage.setItem(LAST_NAME_KEY, cleanName);
      } catch {
        // Ignorar si localStorage no está disponible
      }
      setAskNameOpen(false);
    } catch (err) {
      setFormError(err.message || 'No se pudo guardar el mensaje.');
    }
  }

  const remaining = MAX_LENGTH - draft.length;

  return (
    <>
      <section
        className={`rounded-2xl border shadow-sm overflow-hidden transition-colors duration-500 ${
          isDark
            ? 'border-[#232D47] bg-[#151C2E] shadow-black/25'
            : 'border-[#E7E5E0] bg-white shadow-black/[0.02]'
        }`}
      >
        {/* Único box editable para el mensaje */}
        <div className="p-4 sm:p-6">
          <textarea
            ref={textareaRef}
            rows={3}
            value={draft}
            maxLength={MAX_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            placeholder="Escribe aquí una nota compartida..."
            className={`w-full resize-none bg-transparent text-base leading-relaxed focus:outline-none ${
              isDark
                ? 'text-[#F4F3EE] placeholder:text-[#6E7A9C]'
                : 'text-[#1F1E1C] placeholder:text-[#A8A39A]'
            }`}
          />

          {/* Barra de acciones cuando el mensaje ha cambiado */}
          {isDirty && (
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
                  onClick={handleDiscard}
                  disabled={sending}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    isDark
                      ? 'text-[#9CA8C7] hover:bg-[#1E2842] hover:text-white'
                      : 'text-[#73706A] hover:bg-[#F4F2ED] hover:text-[#1F1E1C]'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Cancelar</span>
                </button>
                <button
                  type="button"
                  onClick={openNamePrompt}
                  disabled={!draft.trim() || sending}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium disabled:opacity-40 transition-colors ${
                    isDark
                      ? 'bg-[#E8ECF8] text-[#111728] hover:bg-white'
                      : 'bg-[#1F1E1C] text-white hover:bg-[#35332F]'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Guardar nota</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Pie de página con la última persona que editó */}
        <footer
          className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6 border-t text-xs transition-colors duration-500 ${
            isDark
              ? 'bg-[#111728] border-[#232D47] text-[#8C98B8]'
              : 'bg-[#FAF9F6] border-[#EFECE6] text-[#8C877E]'
          }`}
        >
          {latestNote ? (
            <span>
              Última edición por{' '}
              <strong
                className={`font-medium ${isDark ? 'text-[#DCE2F2]' : 'text-[#4A4742]'}`}
              >
                {latestNote.author_name}
              </strong>
              {' · '}
              {formatNoteTimestamp(latestNote.created_at, now)}
            </span>
          ) : (
            <span>Aún sin editar · escribe arriba para dejar una nota</span>
          )}

          {!isDirty && savedContent && (
            <button
              type="button"
              onClick={handleStartNewNote}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                isDark
                  ? 'text-[#9CA8C7] hover:bg-[#1E2842] hover:text-white'
                  : 'text-[#73706A] hover:bg-[#ECE9E2] hover:text-[#1F1E1C]'
              }`}
            >
              <Eraser className="w-3 h-3" />
              <span>Escribir nueva</span>
            </button>
          )}
        </footer>
      </section>

      {/* Box emergente que pregunta el nombre al guardar el cambio */}
      {askNameOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/45 backdrop-blur-[2px] px-4 pt-16 sm:pt-0 overflow-y-auto"
          onClick={() => !sending && setAskNameOpen(false)}
        >
          <div
            className={`w-full max-w-sm rounded-2xl border p-5 sm:p-6 shadow-xl ${
              isDark
                ? 'border-[#2A3555] bg-[#161E33] text-[#F4F3EE] shadow-black/50'
                : 'border-[#E7E5E0] bg-white text-[#1F1E1C] shadow-black/10'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">¿Quién edita esta nota?</h2>
                <p
                  className={`mt-1 text-xs ${
                    isDark ? 'text-[#96A2C2]' : 'text-[#73706A]'
                  }`}
                >
                  Tu nombre aparecerá al pie de la nota como última persona que la editó.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !sending && setAskNameOpen(false)}
                className={`rounded-lg p-1 transition-colors ${
                  isDark
                    ? 'text-[#7F8CAE] hover:bg-[#222D4A] hover:text-white'
                    : 'text-[#9C978E] hover:bg-[#F4F2ED] hover:text-[#1F1E1C]'
                }`}
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmSave} className="mt-4 space-y-3">
              <input
                ref={nameInputRef}
                type="text"
                maxLength={60}
                value={editorName}
                onChange={(e) => setEditorName(e.target.value)}
                placeholder="Tu nombre..."
                className={`w-full rounded-xl border px-3.5 py-2.5 text-base sm:text-sm focus:outline-none transition-colors ${
                  isDark
                    ? 'border-[#2D3A5C] bg-[#111728] text-[#F4F3EE] placeholder:text-[#6E7A9C] focus:border-[#4D6196]'
                    : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#1F1E1C] placeholder:text-[#A39E95] focus:bg-white focus:border-[#C8C3B8]'
                }`}
              />

              {formError && <p className="text-xs text-red-500">{formError}</p>}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAskNameOpen(false)}
                  disabled={sending}
                  className={`rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                    isDark
                      ? 'text-[#9CA8C7] hover:bg-[#222D4A] hover:text-white'
                      : 'text-[#73706A] hover:bg-[#F4F2ED] hover:text-[#1F1E1C]'
                  }`}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!editorName.trim() || sending}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium disabled:opacity-40 transition-colors ${
                    isDark
                      ? 'bg-[#E8ECF8] text-[#111728] hover:bg-white'
                      : 'bg-[#1F1E1C] text-white hover:bg-[#35332F]'
                  }`}
                >
                  {sending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>Guardar</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
