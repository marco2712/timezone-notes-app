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

  return (
    <div
      className={`relative flex flex-col justify-between px-6 py-7 sm:px-8 sm:py-9 min-h-[255px] sm:min-h-[285px] ${
        searchOpen ? 'z-30' : 'z-10'
      }`}
    >
      {/* Ilustración SVG minimalista de fondo */}
      <CitySkyline cityName={cityName} isDay={isDay} />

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
              className="w-36 rounded-md border border-[#D8D4CB] bg-white/90 px-2 py-0.5 text-xs font-medium text-[#1F1E1C] focus:outline-none focus:ring-2 focus:ring-[#D6D2C9]"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingName(true)}
              className="group inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.12em] text-[#8C877E] hover:text-[#1F1E1C] transition-colors"
              title="Editar nombre"
            >
              <span className="truncate max-w-[140px]">{personName}</span>
              <Pencil className="w-3 h-3 opacity-0 group-hover:opacity-70 transition-opacity" />
            </button>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border transition-colors ${
            isDay
              ? 'bg-amber-50/90 text-amber-800 border-amber-200/70'
              : 'bg-indigo-50/90 text-indigo-800 border-indigo-200/70'
          }`}
        >
          {isDay ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-500" />
              <span>Día</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-indigo-500" />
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
        />

        <div className="mt-3 flex items-baseline gap-1 tabular-clock">
          <span className="text-5xl sm:text-6xl font-semibold tracking-tight text-[#1F1E1C] leading-none">
            {hours}:{minutes}
          </span>
          <span className="text-xl sm:text-2xl font-medium text-[#9C978E] leading-none">
            :{seconds}
          </span>
        </div>

        <div className="mt-3 flex items-center gap-2 text-xs sm:text-sm text-[#73706A]">
          <span>{dateLabel}</span>
          {tzShort && (
            <>
              <span className="text-[#D4D0C8]">·</span>
              <span className="text-[#9C978E]">{tzShort}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
