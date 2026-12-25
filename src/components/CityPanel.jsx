import React, { useEffect, useState } from 'react';
import { Loader2, LocateFixed, MapPin, Moon, Pencil, Share2, Sun } from 'lucide-react';
import CitySkyline from './CitySkyline.jsx';
import { formatTemplate, getTranslations } from '../utils/i18n.js';
import { getTimeDetails, isValidTimeZone } from '../utils/time.js';

export default function CityPanel({
  position = 'first',
  isCurrentUser = false,
  personName,
  cityName,
  timeZone,
  now,
  isDark = false,
  lang = 'es',
  locale = 'es-ES',
  locating = false,
  locationDenied = false,
  saving = false,
  onRenamePerson,
  onRefreshLocation,
  onShareLink,
}) {
  const t = getTranslations(lang);
  const hasLocation = Boolean(cityName && isValidTimeZone(timeZone));
  const timeDetails = hasLocation ? getTimeDetails(now, timeZone, locale) : null;

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(personName);

  useEffect(() => {
    setDraftName(personName);
  }, [personName]);

  function commitName() {
    setEditingName(false);
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== personName) {
      onRenamePerson?.(trimmed);
    } else {
      setDraftName(personName);
    }
  }

  const cornerClass =
    position === 'first'
      ? 'rounded-t-2xl md:rounded-t-none md:rounded-bl-2xl'
      : 'rounded-b-2xl md:rounded-bl-none md:rounded-br-2xl';

  return (
    <div className="relative z-10 flex flex-col justify-between py-5 px-5 md:p-8 min-h-[175px] md:min-h-[270px] transition-colors duration-500">
      {/* Capa de skyline recortada a los bordes inferiores */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-hidden ${cornerClass}`}
      >
        <CitySkyline cityName={cityName || ''} isDay={!isDark} />
      </div>

      {/* Encabezado: nombre editable + etiqueta "Tú" + indicador día/noche */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-2">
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

          {isCurrentUser && (
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium border ${
                isDark
                  ? 'border-indigo-400/25 bg-indigo-400/10 text-indigo-200'
                  : 'border-[#E5DEC9] bg-[#FAF6EC] text-[#6E5C38]'
              }`}
            >
              {t.youBadge}
            </span>
          )}
        </div>

        {timeDetails && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border transition-colors ${
              timeDetails.isDay
                ? isDark
                  ? 'bg-amber-400/15 text-amber-200 border-amber-300/25'
                  : 'bg-amber-50/90 text-amber-800 border-amber-200/70'
                : isDark
                ? 'bg-indigo-400/15 text-indigo-200 border-indigo-300/25'
                : 'bg-indigo-50/90 text-indigo-800 border-indigo-200/70'
            }`}
          >
            {timeDetails.isDay ? (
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
        )}
      </div>

      {/* Ubicación geolocalizada + reloj en vivo (o estado esperando a la pareja) */}
      {hasLocation && timeDetails ? (
        <div className="relative z-10 mt-3 mb-4 md:mt-5 md:mb-7">
          <div className="flex items-center gap-2 flex-wrap">
            <div
              className={`inline-flex items-center gap-1.5 text-base sm:text-lg font-semibold ${
                isDark ? 'text-[#F5F4F0]' : 'text-[#1F1E1C]'
              }`}
            >
              <MapPin
                className={`w-4 h-4 shrink-0 ${isDark ? 'text-[#98A3C0]' : 'text-[#8C877E]'}`}
              />
              <span className="truncate max-w-[220px]">{cityName}</span>
            </div>

            {isCurrentUser && onRefreshLocation && (
              <button
                type="button"
                onClick={onRefreshLocation}
                disabled={locating || saving}
                title={locationDenied ? t.enableLocation : t.updateLocation}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                  locationDenied
                    ? isDark
                      ? 'bg-indigo-400/15 text-indigo-200 hover:bg-indigo-400/25'
                      : 'bg-[#F3F1EC] text-[#5C5852] hover:bg-[#E7E4DC]'
                    : isDark
                    ? 'text-[#7F8CAE] hover:bg-white/10 hover:text-white'
                    : 'text-[#9C978E] hover:bg-[#F3F1EC] hover:text-[#1F1E1C]'
                }`}
              >
                {locating || saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="w-3.5 h-3.5" />
                )}
                {locationDenied && <span>{t.enableLocation}</span>}
              </button>
            )}
          </div>

          <div className="mt-2 md:mt-3 flex items-baseline gap-1 tabular-clock">
            <span
              className={`text-4xl md:text-5xl font-semibold tracking-tight leading-none transition-colors duration-500 ${
                isDark ? 'text-[#F5F4F0]' : 'text-[#1F1E1C]'
              }`}
            >
              {timeDetails.hours}:{timeDetails.minutes}
            </span>
            <span
              className={`text-lg md:text-2xl font-medium leading-none transition-colors duration-500 ${
                isDark ? 'text-[#7F8CAE]' : 'text-[#9C978E]'
              }`}
            >
              :{timeDetails.seconds}
            </span>
          </div>

          <div
            className={`mt-2 md:mt-3 flex items-center gap-2 text-xs sm:text-sm transition-colors duration-500 ${
              isDark ? 'text-[#A2AECB]' : 'text-[#73706A]'
            }`}
          >
            <span>{timeDetails.dateLabel}</span>
            {timeDetails.tzShort && (
              <>
                <span className={isDark ? 'text-[#3F4B6E]' : 'text-[#D4D0C8]'}>·</span>
                <span className={isDark ? 'text-[#7F8CAE]' : 'text-[#9C978E]'}>
                  {timeDetails.tzShort}
                </span>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="relative z-10 mt-4 mb-4 md:mt-6 md:mb-7 space-y-2.5">
          {isCurrentUser && locating ? (
            <div className="flex items-center gap-2 text-sm opacity-80">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{t.locating}</span>
            </div>
          ) : (
            <>
              <p
                className={`text-sm sm:text-base font-medium ${
                  isDark ? 'text-[#DCE2F2]' : 'text-[#4A4742]'
                }`}
              >
                {formatTemplate(t.waitingForPartner, { name: personName })}
              </p>
              <p
                className={`text-xs leading-relaxed ${
                  isDark ? 'text-[#7F8CAE]' : 'text-[#9C978E]'
                }`}
              >
                {t.waitingLocationHint}
              </p>
              {!isCurrentUser && onShareLink && (
                <button
                  type="button"
                  onClick={onShareLink}
                  className={`mt-1 inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                    isDark
                      ? 'border-[#273352] bg-[#1B243B] text-[#DCE2F2] hover:bg-[#232F4D]'
                      : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#4A4742] hover:bg-[#F1EFE9]'
                  }`}
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{t.shareLinkButton}</span>
                </button>
              )}
              {isCurrentUser && onRefreshLocation && (
                <button
                  type="button"
                  onClick={onRefreshLocation}
                  className={`mt-1 inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                    isDark
                      ? 'border-[#273352] bg-[#1B243B] text-[#DCE2F2] hover:bg-[#232F4D]'
                      : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#4A4742] hover:bg-[#F1EFE9]'
                  }`}
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  <span>{t.enableLocation}</span>
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
