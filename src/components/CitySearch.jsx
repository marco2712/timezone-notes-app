import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Loader2, MapPin, Search, X } from 'lucide-react';

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';

export default function CitySearch({
  cityName,
  onSelect,
  onOpenChange,
  saving = false,
  align = 'left',
  isDark = false,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const containerRef = useRef(null);
  const inputRef = useRef(null);

  // Cerrar al hacer clic fuera o presionar Escape
  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  // Notificar apertura/cierre al panel padre para ajustar z-index
  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  // Autofocus en el input al abrir
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
      setResults([]);
      setError('');
    }
  }, [open]);

  // Búsqueda con debounce de 300ms contra Open-Meteo Geocoding API
  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      setError('');
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const url = `${GEOCODING_URL}?name=${encodeURIComponent(
          trimmed
        )}&count=6&language=es&format=json`;
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          throw new Error('Error al buscar ciudades');
        }
        const data = await response.json();
        const items = Array.isArray(data.results)
          ? data.results.filter((item) => item.name && item.timezone)
          : [];
        setResults(items);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError('No se pudo conectar con el buscador de ciudades.');
          setResults([]);
        }
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  function handleSelectCity(item) {
    const suffix = item.country_code || item.country || '';
    const formattedName = suffix ? `${item.name}, ${suffix}` : item.name;
    onSelect({
      city_name: formattedName,
      city_tz: item.timezone,
    });
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative inline-block max-w-full">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={saving}
        className={`group inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -ml-2 text-left text-base sm:text-lg font-semibold focus:outline-none focus:ring-2 transition-colors max-w-full ${
          isDark
            ? 'text-[#F5F4F0] hover:bg-white/10 focus:ring-indigo-400/40'
            : 'text-[#1F1E1C] hover:bg-[#F3F1EC] focus:ring-[#D6D2C9]'
        }`}
        title="Cambiar ciudad"
      >
        <MapPin
          className={`w-4 h-4 shrink-0 transition-colors ${
            isDark
              ? 'text-[#98A3C0] group-hover:text-white'
              : 'text-[#8C877E] group-hover:text-[#1F1E1C]'
          }`}
        />
        <span className="truncate">{cityName}</span>
        {saving ? (
          <Loader2
            className={`w-3.5 h-3.5 shrink-0 animate-spin ${
              isDark ? 'text-[#98A3C0]' : 'text-[#8C877E]'
            }`}
          />
        ) : (
          <ChevronDown
            className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
              isDark ? 'text-[#98A3C0]' : 'text-[#8C877E]'
            } ${open ? 'rotate-180' : ''}`}
          />
        )}
      </button>

      {open && (
        <div
          className={`absolute z-50 mt-2 w-72 sm:w-80 rounded-xl border border-[#E7E5E0] bg-white shadow-lg shadow-black/[0.08] overflow-hidden ${
            align === 'right' ? 'left-0 md:left-auto md:right-0' : 'left-0'
          }`}
        >
          <div className="flex items-center gap-2 border-b border-[#EFECE6] px-3 py-2.5">
            <Search className="w-4 h-4 text-[#8C877E] shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar cualquier ciudad..."
              className="w-full bg-transparent text-sm text-[#1F1E1C] placeholder:text-[#A39E95] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-[#A39E95] hover:text-[#1F1E1C] p-0.5"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-60 overflow-y-auto py-1">
            {query.trim().length < 2 && (
              <p className="px-3.5 py-3 text-xs text-[#8C877E]">
                Escribe al menos 2 letras para buscar ciudades en todo el mundo.
              </p>
            )}

            {loading && (
              <div className="flex items-center gap-2 px-3.5 py-3 text-xs text-[#73706A]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Buscando ciudades...</span>
              </div>
            )}

            {!loading && error && (
              <p className="px-3.5 py-3 text-xs text-red-600">{error}</p>
            )}

            {!loading && !error && query.trim().length >= 2 && results.length === 0 && (
              <p className="px-3.5 py-3 text-xs text-[#8C877E]">
                No encontramos ciudades para «{query.trim()}».
              </p>
            )}

            {!loading &&
              results.map((item) => {
                const subline = [item.admin1, item.country].filter(Boolean).join(', ');
                return (
                  <button
                    key={`${item.id}-${item.timezone}`}
                    type="button"
                    onClick={() => handleSelectCity(item)}
                    className="w-full px-3.5 py-2 text-left hover:bg-[#F8F7F4] transition-colors flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#1F1E1C] truncate">
                        {item.name}
                        {item.country_code ? `, ${item.country_code}` : ''}
                      </div>
                      {subline && (
                        <div className="text-xs text-[#8C877E] truncate">{subline}</div>
                      )}
                    </div>
                    <span className="shrink-0 text-[11px] text-[#9C978E] font-mono pt-0.5">
                      {item.timezone}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}
