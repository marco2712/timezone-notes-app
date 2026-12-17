import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, RotateCcw, Send, X } from 'lucide-react';
import { formatNoteTimestamp } from '../utils/time.js';

const LAST_NAME_KEY = 'bajo-la-misma-luna:last-editor-name';
const MAX_LENGTH = 280;

export default function NoteBox({ latestNote, now, sending, onSendNote }) {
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

  const isDirtyRef = useRef(false);
  const nameInputRef = useRef(null);

  const isDirty = draft.trim() !== savedContent.trim();
  isDirtyRef.current = isDirty;

  // Sincronizar con notas nuevas del polling solo si el usuario no está editando
  useEffect(() => {
    if (!isDirtyRef.current) {
      setDraft(savedContent);
    }
  }, [savedContent]);

  // Autofocus al abrir el box que pregunta el nombre
  useEffect(() => {
    if (askNameOpen) {
      setTimeout(() => {
        nameInputRef.current?.focus();
        nameInputRef.current?.select();
      }, 20);
    }
  }, [askNameOpen]);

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
      <section className="rounded-2xl border border-[#E7E5E0] bg-white shadow-sm shadow-black/[0.02] overflow-hidden">
        {/* Único box editable para el mensaje */}
        <div className="p-5 sm:p-6">
          <textarea
            rows={3}
            value={draft}
            maxLength={MAX_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            placeholder="Escribe aquí una nota compartida..."
            className="w-full resize-none bg-transparent text-[15px] sm:text-base leading-relaxed text-[#1F1E1C] placeholder:text-[#A8A39A] focus:outline-none"
          />

          {/* Barra de acciones cuando el mensaje ha cambiado */}
          {isDirty && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#F1EEE8]">
              <span
                className={`text-xs tabular-clock ${
                  remaining <= 30 ? 'text-amber-700 font-medium' : 'text-[#A39E95]'
                }`}
              >
                {draft.length}/{MAX_LENGTH}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDiscard}
                  disabled={sending}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[#73706A] hover:bg-[#F4F2ED] hover:text-[#1F1E1C] transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Cancelar</span>
                </button>
                <button
                  type="button"
                  onClick={openNamePrompt}
                  disabled={!draft.trim() || sending}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F1E1C] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#35332F] disabled:opacity-40 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Guardar nota</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Pie de página con la última persona que editó */}
        <footer className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 sm:px-6 bg-[#FAF9F6] border-t border-[#EFECE6] text-xs text-[#8C877E]">
          {latestNote ? (
            <span>
              Última edición por{' '}
              <strong className="font-medium text-[#4A4742]">
                {latestNote.author_name}
              </strong>
              {' · '}
              {formatNoteTimestamp(latestNote.created_at, now)}
            </span>
          ) : (
            <span>Aún sin editar · escribe arriba para dejar una nota</span>
          )}

          {!isDirty && (
            <span className="text-[11px] text-[#A8A39A]">
              Haz clic en el texto para editar
            </span>
          )}
        </footer>
      </section>

      {/* Box emergente que pregunta el nombre al guardar el cambio */}
      {askNameOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[2px] px-4"
          onClick={() => !sending && setAskNameOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#E7E5E0] bg-white p-5 sm:p-6 shadow-xl shadow-black/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#1F1E1C]">
                  ¿Quién edita esta nota?
                </h2>
                <p className="mt-1 text-xs text-[#73706A]">
                  Tu nombre aparecerá al pie de la nota como última persona que la editó.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !sending && setAskNameOpen(false)}
                className="rounded-lg p-1 text-[#9C978E] hover:bg-[#F4F2ED] hover:text-[#1F1E1C] transition-colors"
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
                className="w-full rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F1E1C] placeholder:text-[#A39E95] focus:bg-white focus:border-[#C8C3B8] focus:outline-none transition-colors"
              />

              {formError && <p className="text-xs text-red-600">{formError}</p>}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAskNameOpen(false)}
                  disabled={sending}
                  className="rounded-xl px-3.5 py-2 text-xs font-medium text-[#73706A] hover:bg-[#F4F2ED] hover:text-[#1F1E1C] transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!editorName.trim() || sending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F1E1C] px-4 py-2 text-xs font-medium text-white hover:bg-[#35332F] disabled:opacity-40 transition-colors"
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
