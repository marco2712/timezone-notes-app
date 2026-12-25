import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, LogIn } from 'lucide-react';
import AdminPanel from './components/AdminPanel.jsx';
import AppFooter from './components/AppFooter.jsx';
import CityPanel from './components/CityPanel.jsx';
import FlightConnector, { MobileFlightConnector } from './components/FlightConnector.jsx';
import MoonPhaseViewer from './components/MoonPhaseViewer.jsx';
import NoteBox from './components/NoteBox.jsx';
import PrivacyPolicy from './components/PrivacyPolicy.jsx';
import WelcomeScreen, { PinCodeInput } from './components/WelcomeScreen.jsx';
import { detectUserLanguage, getTranslations } from './utils/i18n.js';
import { formatTimeDifference, getLocalIsoDate } from './utils/time.js';

const POLL_INTERVAL_MS = 15000;
const REMEMBERED_BOARD_KEY = 'bajo_luna_board_slug';
const ADMIN_TOKEN_KEY = 'bajo_luna_admin_token';
const RESERVED_PATHS = new Set([
  'admin',
  'api',
  'b',
  'default',
  'login',
  'assets',
  'privacy',
  'privacidad',
]);

function getBoardTokenKey(slug) {
  return `bajo_luna_board_token_${slug}`;
}

function getBoardToken(slug) {
  if (typeof window === 'undefined' || !slug) return '';
  try {
    return (window.localStorage.getItem(getBoardTokenKey(slug)) || '').trim();
  } catch {
    return '';
  }
}

function saveBoardToken(slug, token) {
  if (typeof window === 'undefined' || !slug || !token) return;
  try {
    window.localStorage.setItem(getBoardTokenKey(slug), token);
  } catch {
    // Ignorar si el navegador bloquea localStorage
  }
}

function clearBoardToken(slug) {
  if (typeof window === 'undefined' || !slug) return;
  try {
    window.localStorage.removeItem(getBoardTokenKey(slug));
  } catch {
    // Ignorar si el navegador bloquea localStorage
  }
}

function getBoardAuthHeaders(slug) {
  const headers = {};
  const boardToken = getBoardToken(slug);
  if (boardToken) {
    headers['x-board-token'] = boardToken;
    return headers;
  }
  if (typeof window !== 'undefined') {
    try {
      const adminToken = (window.sessionStorage.getItem(ADMIN_TOKEN_KEY) || '').trim();
      if (adminToken) {
        headers['x-admin-token'] = adminToken;
      }
    } catch {
      // Ignorar si sessionStorage no está disponible
    }
  }
  return headers;
}

function getRememberedBoardSlug() {
  if (typeof window === 'undefined') return '';
  try {
    const raw = (window.localStorage.getItem(REMEMBERED_BOARD_KEY) || '').trim();
    if (!raw || RESERVED_PATHS.has(raw) || raw.includes('/')) return '';
    return raw;
  } catch {
    return '';
  }
}

function saveRememberedBoardSlug(slug) {
  if (typeof window === 'undefined' || !slug || RESERVED_PATHS.has(slug)) return;
  try {
    window.localStorage.setItem(REMEMBERED_BOARD_KEY, slug);
  } catch {
    // Ignorar si el navegador bloquea localStorage
  }
}

function clearRememberedBoardSlug() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(REMEMBERED_BOARD_KEY);
  } catch {
    // Ignorar si el navegador bloquea localStorage
  }
}

function getSystemPrefersDark() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function parseRoute(pathname = '/') {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/admin' || clean.startsWith('/admin/')) {
    return { view: 'admin', slug: null };
  }
  if (clean === '/privacy' || clean === '/privacidad') {
    return { view: 'privacy', slug: null };
  }
  if (clean === '/') {
    return { view: 'welcome', slug: null };
  }
  const segments = clean.split('/').filter(Boolean);
  if (segments[0] === 'b' && segments[1]) {
    return { view: 'board', slug: decodeURIComponent(segments[1]) };
  }
  return { view: 'board', slug: decodeURIComponent(segments[0]) };
}

function CoupleBoard({ boardSlug, isDark, lang, locale, onNavigate, onLeaveBoard }) {
  const t = getTranslations(lang);
  const [config, setConfig] = useState(null);
  const [latestNote, setLatestNote] = useState(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [requiresAuth, setRequiresAuth] = useState(false);
  const [unlockCode, setUnlockCode] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState('');
  const [now, setNow] = useState(() => new Date());
  const [savingSide, setSavingSide] = useState(null);
  const [sendingNote, setSendingNote] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');

  // Reloj en vivo cada segundo
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Obtener tablero y notas desde /api/board?slug=... (requiere token válido del código)
  const fetchBoard = useCallback(async () => {
    try {
      const url = `/api/board?slug=${encodeURIComponent(boardSlug)}`;
      const response = await fetch(url, {
        cache: 'no-store',
        headers: getBoardAuthHeaders(boardSlug),
      });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(t.errBoardApiOffline);
      }
      const data = await response.json();
      if (response.status === 404 || data.notFound) {
        if (getRememberedBoardSlug() === boardSlug) {
          clearRememberedBoardSlug();
        }
        clearBoardToken(boardSlug);
        setRequiresAuth(false);
        setNotFound(true);
        setStatusNotice('');
        return;
      }
      if (response.status === 401 || data.requiresAuth) {
        clearBoardToken(boardSlug);
        setConfig(null);
        setLatestNote(null);
        setNotFound(false);
        setRequiresAuth(true);
        setStatusNotice('');
        return;
      }
      if (!response.ok) {
        throw new Error(data.error || t.errOffline);
      }
      setNotFound(false);
      setRequiresAuth(false);
      if (data.config) {
        setConfig(data.config);
        if (data.config.slug && getBoardToken(data.config.slug)) {
          saveRememberedBoardSlug(data.config.slug);
        }
      }
      setLatestNote(data.latestNote ?? null);
      setStatusNotice('');
    } catch (err) {
      setStatusNotice(err.message || t.errOffline);
    } finally {
      setInitialLoading(false);
    }
  }, [boardSlug, t.errBoardApiOffline, t.errOffline]);

  // Reiniciar estado al cambiar de tablero (slug)
  useEffect(() => {
    setConfig(null);
    setInitialLoading(true);
    setNotFound(false);
    setRequiresAuth(false);
    setUnlockCode('');
    setUnlockError('');
    setLatestNote(null);
    setStatusNotice('');
  }, [boardSlug]);

  // Carga inicial, polling cada 15s (solo si está autenticado) y refresco al recuperar foco
  useEffect(() => {
    fetchBoard();
  }, [fetchBoard]);

  useEffect(() => {
    if (requiresAuth || notFound) return;

    const pollTimer = setInterval(fetchBoard, POLL_INTERVAL_MS);

    function handleFocus() {
      fetchBoard();
    }
    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        fetchBoard();
      }
    }

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(pollTimer);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchBoard, requiresAuth, notFound]);

  async function handleUnlockSubmit(e) {
    e.preventDefault();
    if (unlocking) return;

    if (!/^\d{4}$/.test(unlockCode)) {
      setUnlockError(t.errEnterPin4);
      return;
    }

    setUnlocking(true);
    setUnlockError('');
    try {
      const response = await fetch('/api/board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'enter',
          slug: boardSlug,
          access_code: unlockCode,
        }),
      });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(t.errBoardApiOffline);
      }
      const data = await response.json();
      if (response.status === 404 || data.notFound) {
        setRequiresAuth(false);
        setNotFound(true);
        return;
      }
      if (response.status === 401) {
        throw new Error(t.errWrongCode);
      }
      if (!response.ok || !data.boardToken) {
        throw new Error(t.errVerifyCode);
      }
      saveBoardToken(boardSlug, data.boardToken);
      saveRememberedBoardSlug(boardSlug);
      setUnlockCode('');
      setRequiresAuth(false);
      setInitialLoading(true);
      await fetchBoard();
    } catch (err) {
      setUnlockError(err.message || t.errVerifyCode);
    } finally {
      setUnlocking(false);
    }
  }

  async function updateBoard(side, payload) {
    setSavingSide(side);
    setConfig((prev) => ({
      ...prev,
      ...(payload.city_name ? { [`city_${side}_name`]: payload.city_name } : {}),
      ...(payload.city_tz ? { [`city_${side}_tz`]: payload.city_tz } : {}),
      ...(payload.city_lat !== undefined ? { [`city_${side}_lat`]: payload.city_lat } : {}),
      ...(payload.city_lon !== undefined ? { [`city_${side}_lon`]: payload.city_lon } : {}),
      ...(payload.person_name ? { [`person_${side}_name`]: payload.person_name } : {}),
    }));

    try {
      const response = await fetch('/api/board', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...getBoardAuthHeaders(boardSlug),
        },
        body: JSON.stringify({ slug: boardSlug, side, ...payload }),
      });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(t.errLocalOnly);
      }
      const data = await response.json();
      if (response.status === 401 || data.requiresAuth) {
        clearBoardToken(boardSlug);
        setRequiresAuth(true);
        return;
      }
      if (!response.ok) {
        throw new Error(data.error || t.errSaveBoard);
      }
      if (data.config) {
        setConfig(data.config);
      }
      setStatusNotice('');
    } catch (err) {
      setStatusNotice(err.message || t.errSaveBoard);
    } finally {
      setSavingSide(null);
    }
  }

  async function handleSendNote({ author_name, content }) {
    setSendingNote(true);
    try {
      const response = await fetch('/api/notes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getBoardAuthHeaders(boardSlug),
        },
        body: JSON.stringify({ slug: boardSlug, author_name, content }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401 || data.requiresAuth) {
        clearBoardToken(boardSlug);
        setRequiresAuth(true);
        throw new Error(t.unlockTitle);
      }
      if (!response.ok) {
        throw new Error(data.error || t.noteSaveError);
      }
      if (data.note) {
        setLatestNote(data.note);
      }
      setStatusNotice('');
    } finally {
      setSendingNote(false);
    }
  }

  if (initialLoading) {
    return (
      <div
        className={`min-h-screen flex items-center justify-center px-4 transition-colors duration-500 ${
          isDark ? 'bg-[#0D121F] text-[#F4F3EE]' : 'bg-[#F8F7F4] text-[#1F1E1C]'
        }`}
      >
        <div className="flex items-center gap-2.5 text-sm opacity-75">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{t.loadingSpace}</span>
        </div>
      </div>
    );
  }

  if (requiresAuth) {
    const localTz =
      typeof Intl !== 'undefined'
        ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
        : 'UTC';
    const todayIso = getLocalIsoDate(now, localTz);

    return (
      <div
        className={`min-h-screen flex flex-col items-center justify-center px-4 py-8 md:py-12 transition-colors duration-500 ${
          isDark ? 'bg-[#0D121F] text-[#F4F3EE]' : 'bg-[#F8F7F4] text-[#1F1E1C]'
        }`}
      >
        <div className="w-full max-w-md space-y-6">
          <header className="flex flex-col items-center justify-center">
            <MoonPhaseViewer date={todayIso} isDark={isDark} size="large" lang={lang} />
          </header>

          <form
            onSubmit={handleUnlockSubmit}
            className={`rounded-2xl border p-6 sm:p-8 shadow-sm space-y-6 text-center transition-colors duration-500 ${
              isDark
                ? 'border-[#232D47] bg-[#151C2E] shadow-black/25'
                : 'border-[#E7E5E0] bg-white shadow-black/[0.02]'
            }`}
          >
            <div className="space-y-1.5">
              <h2 className="text-lg sm:text-xl font-semibold tracking-tight">
                {t.unlockTitle}
              </h2>
              <p className={`text-xs sm:text-sm ${isDark ? 'text-[#8C98B8]' : 'text-[#73706A]'}`}>
                {t.unlockSubtitle}
              </p>
            </div>

            <PinCodeInput
              value={unlockCode}
              onChange={setUnlockCode}
              isDark={isDark}
              lang={lang}
              autoFocus
              disabled={unlocking}
            />

            {unlockError && <p className="text-xs text-red-500">{unlockError}</p>}

            <div className="space-y-4">
              <button
                type="submit"
                disabled={unlockCode.length !== 4 || unlocking}
                className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-medium shadow-sm disabled:opacity-40 transition-colors ${
                  isDark
                    ? 'bg-[#E8ECF8] text-[#111728] hover:bg-white'
                    : 'bg-[#1F1E1C] text-white hover:bg-[#35332F]'
                }`}
              >
                {unlocking ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                <span>{t.enterButton}</span>
              </button>

              <button
                type="button"
                onClick={onLeaveBoard}
                className={`text-xs transition-colors ${
                  isDark ? 'text-[#8C98B8] hover:text-white' : 'text-[#73706A] hover:text-[#1F1E1C]'
                }`}
              >
                {t.goHome}
              </button>
            </div>
          </form>

          <AppFooter isDark={isDark} lang={lang} onNavigate={onNavigate} />
        </div>
      </div>
    );
  }

  if (notFound || !config) {
    return (
      <div
        className={`min-h-screen flex items-center justify-center px-4 py-10 transition-colors duration-500 ${
          isDark ? 'bg-[#0D121F] text-[#F4F3EE]' : 'bg-[#F8F7F4] text-[#1F1E1C]'
        }`}
      >
        <div
          className={`w-full max-w-md rounded-2xl border p-7 text-center shadow-sm space-y-4 ${
            isDark
              ? 'border-[#232D47] bg-[#151C2E] shadow-black/25'
              : 'border-[#E7E5E0] bg-white shadow-black/[0.02]'
          }`}
        >
          <h1 className="text-lg font-semibold tracking-tight">{t.spaceNotFound}</h1>
          <p className={`text-sm ${isDark ? 'text-[#96A2C2]' : 'text-[#73706A]'}`}>
            {statusNotice || (
              <>
                {t.spaceNotFoundDesc}{' '}
                <code className="font-mono text-xs">/{boardSlug}</code>.
              </>
            )}
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={onLeaveBoard}
              className={`rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
                isDark
                  ? 'bg-[#E8ECF8] text-[#111728] hover:bg-white'
                  : 'bg-[#1F1E1C] text-white hover:bg-[#35332F]'
              }`}
            >
              {t.goHome}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const timeDiffLabel = formatTimeDifference(now, config.city_a_tz, config.city_b_tz);
  const moonDate = getLocalIsoDate(now, config.city_a_tz);
  const moonLat = config.city_a_lat;
  const moonLon = config.city_a_lon;

  return (
    <div
      className={`min-h-screen flex flex-col items-center justify-center px-4 py-5 md:py-12 transition-colors duration-500 ${
        isDark ? 'bg-[#0D121F] text-[#F4F3EE]' : 'bg-[#F8F7F4] text-[#1F1E1C]'
      }`}
    >
      <div className="w-full max-w-4xl space-y-4 md:space-y-5">
        {/* Cabecera centrada con la luna y su fase */}
        <header className="flex flex-col items-center justify-center gap-2 pt-1 pb-1">
          <MoonPhaseViewer
            date={moonDate}
            lat={moonLat}
            lon={moonLon}
            isDark={isDark}
            lang={lang}
          />

          {statusNotice && (
            <p
              className={`text-[11px] leading-snug text-center max-w-md ${
                isDark ? 'text-[#8C98B8]' : 'text-[#9C978E]'
              }`}
              title={statusNotice}
            >
              {statusNotice}
            </p>
          )}
        </header>

        {/* Tarjeta principal de relojes y arco de vuelo GSAP */}
        <main
          className={`rounded-2xl border shadow-sm transition-colors duration-500 ${
            isDark
              ? 'border-[#232D47] bg-[#151C2E] shadow-black/25'
              : 'border-[#E7E5E0] bg-white shadow-black/[0.02]'
          }`}
        >
          {/* Arco discontinuo con avión animado por GSAP MotionPath (solo escritorio) */}
          <FlightConnector
            timeDiffLabel={timeDiffLabel}
            flightTriggerKey={`${config.city_a_tz}|${config.city_b_tz}`}
            isDark={isDark}
          />

          {/* Dos lados simétricos + conector compacto móvil entre ambos */}
          <div
            className={`grid grid-cols-1 md:grid-cols-2 md:divide-x ${
              isDark ? 'md:divide-[#232D47]' : 'md:divide-[#EFECE6]'
            }`}
          >
            <CityPanel
              side="a"
              personName={config.person_a_name}
              cityName={config.city_a_name}
              timeZone={config.city_a_tz}
              now={now}
              isDark={isDark}
              lang={lang}
              locale={locale}
              saving={savingSide === 'a'}
              onSelectCity={(city) => updateBoard('a', city)}
              onRenamePerson={(person_name) => updateBoard('a', { person_name })}
            />

            {/* Conector compacto animado con GSAP entre Persona A y Persona B (solo móvil) */}
            <MobileFlightConnector
              timeDiffLabel={timeDiffLabel}
              flightTriggerKey={`${config.city_a_tz}|${config.city_b_tz}`}
              isDark={isDark}
            />

            <CityPanel
              side="b"
              personName={config.person_b_name}
              cityName={config.city_b_name}
              timeZone={config.city_b_tz}
              now={now}
              isDark={isDark}
              lang={lang}
              locale={locale}
              saving={savingSide === 'b'}
              onSelectCity={(city) => updateBoard('b', city)}
              onRenamePerson={(person_name) => updateBoard('b', { person_name })}
            />
          </div>
        </main>

        {/* Caja única de nota editable con pie de página */}
        <NoteBox
          boardSlug={boardSlug}
          latestNote={latestNote}
          now={now}
          personAName={config.person_a_name}
          personBName={config.person_b_name}
          cityATz={config.city_a_tz}
          cityBTz={config.city_b_tz}
          isDark={isDark}
          lang={lang}
          locale={locale}
          sending={sendingNote}
          onSendNote={handleSendNote}
        />

        {/* Enlace discreto para volver al inicio / cambiar pareja */}
        <div className="pt-1 text-center">
          <button
            type="button"
            onClick={onLeaveBoard}
            className={`text-xs transition-colors ${
              isDark ? 'text-[#6E7A9C] hover:text-[#DCE2F2]' : 'text-[#A39E95] hover:text-[#4A4742]'
            }`}
          >
            {t.switchCouple}
          </button>
        </div>

        <AppFooter isDark={isDark} lang={lang} onNavigate={onNavigate} />
      </div>
    </div>
  );
}

export default function App() {
  const [isDark, setIsDark] = useState(getSystemPrefersDark);
  const [langInfo, setLangInfo] = useState(() => detectUserLanguage());
  const [pathname, setPathname] = useState(() => {
    if (typeof window === 'undefined') return '/';
    const current = window.location.pathname || '/';
    if (current === '/') {
      const saved = getRememberedBoardSlug();
      if (saved && getBoardToken(saved)) {
        const target = `/${saved}`;
        window.history.replaceState({}, '', target);
        return target;
      }
    }
    return current;
  });

  // Escuchar cambios de idioma del navegador y sincronizar <html lang> y título
  useEffect(() => {
    const t = getTranslations(langInfo.lang);
    document.documentElement.lang = langInfo.lang;
    document.title = t.appName;
  }, [langInfo.lang]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    function handleLanguageChange() {
      setLangInfo(detectUserLanguage());
    }
    window.addEventListener('languagechange', handleLanguageChange);
    return () => window.removeEventListener('languagechange', handleLanguageChange);
  }, []);

  // Escuchar en vivo los cambios del tema claro/oscuro del sistema operativo
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    setIsDark(mediaQuery.matches);

    const handleChange = (event) => setIsDark(event.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  // Sincronizar color de fondo del body con el tema actual
  useEffect(() => {
    document.body.style.backgroundColor = isDark ? '#0D121F' : '#F8F7F4';
  }, [isDark]);

  // Navegación SPA para /, /admin y /<slug>
  useEffect(() => {
    function handlePopState() {
      setPathname(window.location.pathname);
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((nextPath) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
      setPathname(nextPath);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleEnterBoard = useCallback(
    (slug, boardToken) => {
      if (boardToken) {
        saveBoardToken(slug, boardToken);
      }
      saveRememberedBoardSlug(slug);
      navigate(`/${slug}`);
    },
    [navigate]
  );

  const handleLeaveBoard = useCallback(
    (slugToClear) => {
      if (slugToClear) {
        clearBoardToken(slugToClear);
      }
      clearRememberedBoardSlug();
      navigate('/');
    },
    [navigate]
  );

  const handlePrivacyBack = useCallback(() => {
    const saved = getRememberedBoardSlug();
    if (saved && getBoardToken(saved)) {
      navigate(`/${saved}`);
    } else {
      navigate('/');
    }
  }, [navigate]);

  const route = parseRoute(pathname);

  if (route.view === 'admin') {
    return (
      <AdminPanel
        isDark={isDark}
        lang={langInfo.lang}
        locale={langInfo.locale}
        onNavigate={navigate}
      />
    );
  }

  if (route.view === 'privacy') {
    return (
      <PrivacyPolicy
        isDark={isDark}
        lang={langInfo.lang}
        onBack={handlePrivacyBack}
      />
    );
  }

  if (route.view === 'welcome') {
    return (
      <WelcomeScreen
        isDark={isDark}
        lang={langInfo.lang}
        onEnterBoard={handleEnterBoard}
        onNavigate={navigate}
      />
    );
  }

  return (
    <CoupleBoard
      boardSlug={route.slug}
      isDark={isDark}
      lang={langInfo.lang}
      locale={langInfo.locale}
      onNavigate={navigate}
      onLeaveBoard={() => handleLeaveBoard(route.slug)}
    />
  );
}
