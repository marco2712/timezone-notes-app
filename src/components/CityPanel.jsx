import React, { useEffect, useState } from 'react';
import { Moon, Pencil, Sun } from 'lucide-react';
import CitySearch from './CitySearch.jsx';
import CitySkyline from './CitySkyline.jsx';
import { getTranslations } from '../utils/i18n.js';
import { getTimeDetails } from '../utils/time.js';

export default function CityPanel({
  side,
  personName,
  cityName,
  timeZone,
  now,
  isDark = false,
  lang = 'es',
  locale = 'es-ES',
  saving,
  onSelectCity,
  onRenamePerson,
}) {
  const t = getTranslations(lang);
  const { hours, minutes, seconds, isDay, dateLabel, tzShort } = getTimeDetails(
    now,
    timeZone,
    locale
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

  const cornerClass =
    side === 'a'
      ? 'rounded-t-2xl md:rounded-t-none md:rounded-bl-2xl'
      : 'rounded-b-2xl md:rounded-bl-none md:rounded-br-2xl';

  return (
    <div
      className={`relative flex flex-col justify-between py-5 px-5 md:p-8 min-h-[175px] md:min-h-[270px] transition-colors duration-500 ${
        searchOpen ? 'z-30' : 'z-10'
      }`}
    >
      {/* Capa de skyline recortada a los bordes inferiores */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-hidden ${cornerClass}`}
      >
        <CitySkyline cityName={cityName} isDay={!isDark} />
      </div>

      {/* Encabezado del lado: nombre editable + indicador día/noche de esa ciudad */}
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
                  ? 'border-[#334166] bg-[#1C253D] text-[#F4F3EE] focus:ring-indigo-400/40'
                  : 'border-[#D8D4CB] bg-white/90 text-[#1F1E1C] focus:ring-[#D6D2C9]'
              }`}
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingName(true)}
              className={`group inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.12em] transition-colors ${
                isDark
                  ? 'text-[#96A2C2] hover:text-white'
                  : 'text-[#8C877E] hover:text-[#1F1E1C]'
              }`}
              title={t.editName}
            >
              <span className="truncate max-w-[140px]">{personName}</span>
              <Pencil className="w-3 h-3 opacity-0 group-hover:opacity-75 transition-opacity" />
            </button>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border transition-colors ${
            isDay
              ? isDark
                ? 'bg-amber-400/15 text-amber-200 border-amber-300/25'
                : 'bg-amber-50/90 text-amber-800 border-amber-200/70'
              : isDark
              ? 'bg-indigo-400/15 text-indigo-200 border-indigo-300/25'
              : 'bg-indigo-50/90 text-indigo-800 border-indigo-200/70'
          }`}
        >
          {isDay ? (
            <>
              <Sun className={`w-3.5 h-3.5 ${isDark ? 'text-amber-300' : 'text-amber-500'}`} />
              <span>{t.day}</span>
            </>
          ) : (
            <>
              <Moon className={`w-3.5 h-3.5 ${isDark ? 'text-indigo-300' : 'text-indigo-500'}`} />
              <span>{t.night}</span>
            </>
          )}
        </span>
      </div>

      {/* Selector de ciudad + reloj en vivo */}
      <div className="relative z-10 mt-3 mb-4 md:mt-5 md:mb-7">
        <CitySearch
          cityName={cityName}
          onSelect={onSelectCity}
          onOpenChange={setSearchOpen}
          saving={saving}
          align={side === 'b' ? 'right' : 'left'}
          isDark={isDark}
          lang={lang}
        />

        <div className="mt-2 md:mt-3 flex items-baseline gap-1 tabular-clock">
          <span
            className={`text-4xl md:text-5xl font-semibold tracking-tight leading-none transition-colors duration-500 ${
              isDark ? 'text-[#F5F4F0]' : 'text-[#1F1E1C]'
            }`}
          >
            {hours}:{minutes}
          </span>
          <span
            className={`text-lg md:text-2xl font-medium leading-none transition-colors duration-500 ${
              isDark ? 'text-[#7F8CAE]' : 'text-[#9C978E]'
            }`}
          >
            :{seconds}
          </span>
        </div>

        <div
          className={`mt-2 md:mt-3 flex items-center gap-2 text-xs sm:text-sm transition-colors duration-500 ${
            isDark ? 'text-[#A2AECB]' : 'text-[#73706A]'
          }`}
        >
          <span>{dateLabel}</span>
          {tzShort && (
            <>
              <span className={isDark ? 'text-[#3F4B6E]' : 'text-[#D4D0C8]'}>·</span>
              <span className={isDark ? 'text-[#7F8CAE]' : 'text-[#9C978E]'}>
                {tzShort}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
