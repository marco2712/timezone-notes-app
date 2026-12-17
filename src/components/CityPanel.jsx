import React, { useEffect, useState } from 'react';
import { Moon, Pencil, Sun } from 'lucide-react';
import CitySearch from './CitySearch.jsx';
import CitySkyline from './CitySkyline.jsx';
import { getTimeDetails } from '../utils/time.js';

export default function CityPanel({
  side,
  personName,
  cityName,
  timeZone,
  now,
  saving,
  onSelectCity,
  onRenamePerson,
}) {
  const { hours, minutes, seconds, isDay, dateLabel, tzShort } = getTimeDetails(
    now,
    timeZone
  );

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(personName);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    setDraftName(personName);
  }, [personName]);

  function commitName() {
    setEditingName(false);
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== personName) {
      onRenamePerson(trimmed);
    } else {
      setDraftName(personName);
    }
  }

  const isDark = !isDay;
  const cornerClass =
    side === 'a'
      ? 'rounded-t-2xl md:rounded-l-2xl md:rounded-tr-none'
      : 'rounded-b-2xl md:rounded-r-2xl md:rounded-bl-none';

  return (
    <div
      className={`relative flex flex-col justify-between px-6 py-7 sm:px-8 sm:py-9 min-h-[255px] sm:min-h-[285px] transition-colors duration-700 ${
        searchOpen ? 'z-30' : 'z-10'
      }`}
    >
      {/* Capa de fondo claro/oscuro + estrellas sutiles + skyline recortada a los bordes */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-hidden transition-colors duration-700 ${cornerClass} ${
          isDark
            ? 'bg-gradient-to-b from-[#161D31] via-[#12182A] to-[#0E1322]'
            : 'bg-gradient-to-b from-[#FFFFFF] via-[#FFFDF9] to-[#FAF6EE]'
        }`}
      >
        {isDark && (
          <svg
            viewBox="0 0 300 120"
            className="absolute inset-x-0 top-0 w-full h-28 opacity-40 text-indigo-200"
            fill="currentColor"
          >
            <circle cx="34" cy="26" r="1" />
            <circle cx="88" cy="18" r="1.2" />
            <circle cx="156" cy="30" r="0.9" />
            <circle cx="218" cy="20" r="1.1" />
            <circle cx="264" cy="36" r="0.9" />
            <circle cx="122" cy="48" r="0.8" />
            <circle cx="242" cy="60" r="0.8" />
          </svg>
        )}

        <CitySkyline cityName={cityName} isDay={isDay} />
      </div>

      {/* Encabezado del lado: nombre editable + indicador día/noche */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="min-w-0">
          {editingName ? (
            <input
              type="text"
              value={draftName}
              maxLength={60}
              autoFocus
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitName();
                if (e.key === 'Escape') {
                  setDraftName(personName);
                  setEditingName(false);
                }
              }}
              className={`w-36 rounded-md border px-2 py-0.5 text-xs font-medium focus:outline-none focus:ring-2 ${
                isDark
                  ? 'border-indigo-300/30 bg-[#1C243D] text-[#F5F4F0] focus:ring-indigo-400/40'
                  : 'border-[#D8D4CB] bg-white/90 text-[#1F1E1C] focus:ring-[#D6D2C9]'
              }`}
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingName(true)}
              className={`group inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.12em] transition-colors ${
                isDark
                  ? 'text-[#9AA4C0] hover:text-white'
                  : 'text-[#8C877E] hover:text-[#1F1E1C]'
              }`}
              title="Editar nombre"
            >
              <span className="truncate max-w-[140px]">{personName}</span>
              <Pencil className="w-3 h-3 opacity-0 group-hover:opacity-75 transition-opacity" />
            </button>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border transition-colors ${
            isDay
              ? 'bg-amber-50/90 text-amber-800 border-amber-200/70'
              : 'bg-indigo-400/15 text-indigo-200 border-indigo-300/25'
          }`}
        >
          {isDay ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-500" />
              <span>Día</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-indigo-300" />
              <span>Noche</span>
            </>
          )}
        </span>
      </div>

      {/* Selector de ciudad + reloj en vivo */}
      <div className="relative z-10 mt-5 mb-8">
        <CitySearch
          cityName={cityName}
          onSelect={onSelectCity}
          onOpenChange={setSearchOpen}
          saving={saving}
          align={side === 'b' ? 'right' : 'left'}
          isDark={isDark}
        />

        <div className="mt-3 flex items-baseline gap-1 tabular-clock">
          <span
            className={`text-5xl sm:text-6xl font-semibold tracking-tight leading-none transition-colors duration-700 ${
              isDark ? 'text-[#F7F6F2]' : 'text-[#1F1E1C]'
            }`}
          >
            {hours}:{minutes}
          </span>
          <span
            className={`text-xl sm:text-2xl font-medium leading-none transition-colors duration-700 ${
              isDark ? 'text-[#8792B0]' : 'text-[#9C978E]'
            }`}
          >
            :{seconds}
          </span>
        </div>

        <div
          className={`mt-3 flex items-center gap-2 text-xs sm:text-sm transition-colors duration-700 ${
            isDark ? 'text-[#A8B2CC]' : 'text-[#73706A]'
          }`}
        >
          <span>{dateLabel}</span>
          {tzShort && (
            <>
              <span className={isDark ? 'text-[#4B5675]' : 'text-[#D4D0C8]'}>·</span>
              <span className={isDark ? 'text-[#8792B0]' : 'text-[#9C978E]'}>
                {tzShort}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
