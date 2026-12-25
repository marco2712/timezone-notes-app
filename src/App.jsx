import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Loader2, LogIn, Share2, User } from 'lucide-react';
import AdminPanel from './components/AdminPanel.jsx';
import AppFooter from './components/AppFooter.jsx';
import CityPanel from './components/CityPanel.jsx';
import { EmojiFlightStage, EmojiPickerButton } from './components/EmojiShower.jsx';
import FlightConnector, { MobileFlightConnector } from './components/FlightConnector.jsx';
import MoonPhaseViewer from './components/MoonPhaseViewer.jsx';
import NoteBox from './components/NoteBox.jsx';
import PrivacyPolicy from './components/PrivacyPolicy.jsx';
import StarfieldBackground from './components/StarfieldBackground.jsx';
import UpgradeCodeBanner from './components/UpgradeCodeBanner.jsx';
import WelcomeScreen, { PinCodeInput, isValidEnterCode } from './components/WelcomeScreen.jsx';
import { detectUserLanguage, formatTemplate, getTranslations } from './utils/i18n.js';
import { detectCurrentLocation, distanceKm, getDeviceTimeZone } from './utils/location.js';
import { formatTimeDifference, getLocalIsoDate, isValidTimeZone } from './utils/time.js';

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

// Respaldo en memoria para navegadores privados / webviews donde localStorage puede estar bloqueado
const memoryBoardTokens = new Map();
const memoryBoardSides = new Map();

function normalizeClientSlug(raw = '') {
  return String(raw)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');
}

function getBoardTokenKey(slug) {
  return `bajo_luna_board_token_${normalizeClientSlug(slug)}`;
}

function getBoardToken(slug) {
  const norm = normalizeClientSlug(slug);
  if (!norm) return '';
  if (memoryBoardTokens.has(norm)) {
    return memoryBoardTokens.get(norm) || '';
  }
  if (typeof window === 'undefined') return '';
  try {
    const stored = (window.localStorage.getItem(getBoardTokenKey(norm)) || '').trim();
    if (stored) {
      memoryBoardTokens.set(norm, stored);
    }
    return stored;
  } catch {
    return '';
  }
}

function saveBoardToken(slug, token) {
  const norm = normalizeClientSlug(slug);
  if (!norm || !token) return;
  memoryBoardTokens.set(norm, token);
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getBoardTokenKey(norm), token);
  } catch {
    // Ignorar si el navegador bloquea localStorage (queda guardado en memoria)
  }
}

function clearBoardToken(slug) {
  const norm = normalizeClientSlug(slug);
  if (!norm) return;
  memoryBoardTokens.delete(norm);
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(getBoardTokenKey(norm));
  } catch {
    // Ignorar si el navegador bloquea localStorage
  }
}

function getBoardSideKey(slug) {
  return `bajo_luna_side_${normalizeClientSlug(slug)}`;
}

function getSavedBoardSide(slug) {
  const norm = normalizeClientSlug(slug);
  if (!norm) return null;
  if (memoryBoardSides.has(norm)) {
    return memoryBoardSides.get(norm) || null;
  }
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(getBoardSideKey(norm));
    if (val === 'a' || val === 'b') {
      memoryBoardSides.set(norm, val);
      return val;
    }
    return null;
  } catch {
    return null;
  }
}

function saveBoardSide(slug, side) {
  const norm = normalizeClientSlug(slug);
  if (!norm || (side !== 'a' && side !== 'b')) return;
  memoryBoardSides.set(norm, side);
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getBoardSideKey(norm), side);
  } catch {
    // Ignorar si localStorage está bloqueado
  }
}

function clearBoardSide(slug) {
  const norm = normalizeClientSlug(slug);
  if (!norm) return;
  memoryBoardSides.delete(norm);
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(getBoardSideKey(norm));
  } catch {
    // Ignorar si localStorage está bloqueado
  }
}

function getLastEmojiKey(slug) {
  return `bajo_luna_last_emoji_${normalizeClientSlug(slug)}`;
}

function getLastSeenEmojiId(slug) {
  if (typeof window === 'undefined' || !slug) return 0;
  try {
    const val = Number(window.localStorage.getItem(getLastEmojiKey(slug)) || '0');
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function saveLastSeenEmojiId(slug, id) {
  if (typeof window === 'undefined' || !slug || !Number.isFinite(id)) return;
  try {
    window.localStorage.setItem(getLastEmojiKey(slug), String(id));
  } catch {
    // Ignorar si localStorage está bloqueado
  }
}

function getBoardAuthHeaders(slug, tokenOverride = '') {
  const headers = {};
  const boardToken = tokenOverride || getBoardToken(slug);
  if (boardToken) {
    headers['x-board-token'] = boardToken;
    headers.Authorization = `Bearer ${boardToken}`;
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
  const norm = normalizeClientSlug(slug);
  if (typeof window === 'undefined' || !norm || RESERVED_PATHS.has(norm)) return;
  try {
    window.localStorage.setItem(REMEMBERED_BOARD_KEY, norm);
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
    return { view: 'board', slug: normalizeClientSlug(decodeURIComponent(segments[1])) };
  }
  return { view: 'board', slug: normalizeClientSlug(decodeURIComponent(segments[0])) };
}

function CoupleBoard({
  boardSlug,
  initialPrefill = null,
  isDark,
  lang,
  locale,
  onNavigate,
  onEnterBoard,
  onCreateNewCouple,
  onLeaveBoard,
}) {
  const t = getTranslations(lang);
  const hasInitialBoard = Boolean(
    initialPrefill?.board && normalizeClientSlug(initialPrefill.board.slug) === boardSlug
  );
  const [config, setConfig] = useState(() => (hasInitialBoard ? initialPrefill.board : null));
  const [latestNote, setLatestNote] = useState(() =>
    hasInitialBoard ? initialPrefill.latestNote ?? null : null
  );
  const [mySide, setMySide] = useState(() => {
    if (initialPrefill?.chosenSide === 'a' || initialPrefill?.chosenSide === 'b') {
      return initialPrefill.chosenSide;
    }
    return getSavedBoardSide(boardSlug);
  });
  const [initialLoading, setInitialLoading] = useState(() => !hasInitialBoard);
  const [notFound, setNotFound] = useState(false);
  const [requiresAuth, setRequiresAuth] = useState(false);
  const [unlockCode, setUnlockCode] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState('');
  const [now, setNow] = useState(() => new Date());
  const [savingSide, setSavingSide] = useState(null);
  const [sendingNote, setSendingNote] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [locating, setLocating] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [recentEmojis, setRecentEmojis] = useState(() =>
    hasInitialBoard && Array.isArray(initialPrefill?.recentEmojis)
      ? initialPrefill.recentEmojis
      : []
  );
  const [flyingBursts, setFlyingBursts] = useState([]);
  const [emojiToast, setEmojiToast] = useState('');
  const [sendingEmoji, setSendingEmoji] = useState(false);

  const fetchSeqRef = useRef(0);
  const geoSyncedRef = useRef('');
  const toastTimerRef = useRef(null);
  const playedEmojiIdsRef = useRef(new Set());

  const launchEmojiBurst = useCallback((emoji, toastText = '') => {
    const key = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setFlyingBursts((prev) => [...prev.slice(-5), { key, emoji }]);
    if (toastText) {
      setEmojiToast(toastText);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setEmojiToast(''), 3800);
    }
  }, []);

  const handleBurstDone = useCallback((key) => {
    setFlyingBursts((prev) => prev.filter((item) => item.key !== key));
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Reloj en vivo cada segundo
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Obtener tablero y notas desde /api/board?slug=... (requiere token válido del código)
  const fetchBoard = useCallback(
    async (tokenOverride = '') => {
      const seq = ++fetchSeqRef.current;
      try {
        const url = `/api/board?slug=${encodeURIComponent(boardSlug)}`;
        const response = await fetch(url, {
          cache: 'no-store',
          headers: getBoardAuthHeaders(boardSlug, tokenOverride),
        });
        if (seq !== fetchSeqRef.current) return;

        const contentType = response.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error(t.errBoardApiOffline);
        }
        const data = await response.json();
        if (seq !== fetchSeqRef.current) return;

        if (response.status === 404 || data.notFound) {
          if (getRememberedBoardSlug() === boardSlug) {
            clearRememberedBoardSlug();
          }
          clearBoardToken(boardSlug);
          clearBoardSide(boardSlug);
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
        if (Array.isArray(data.recentEmojis)) {
          setRecentEmojis(data.recentEmojis);
        }
        setStatusNotice('');
      } catch (err) {
        if (seq === fetchSeqRef.current) {
          setStatusNotice(err.message || t.errOffline);
        }
      } finally {
        if (seq === fetchSeqRef.current) {
          setInitialLoading(false);
        }
      }
    },
    [boardSlug, t.errBoardApiOffline, t.errOffline]
  );

  // Reiniciar estado al cambiar de tablero (slug)
  useEffect(() => {
    const matchesPrefill = Boolean(
      initialPrefill?.board && normalizeClientSlug(initialPrefill.board.slug) === boardSlug
    );
    const nextSide =
      matchesPrefill && (initialPrefill.chosenSide === 'a' || initialPrefill.chosenSide === 'b')
        ? initialPrefill.chosenSide
        : getSavedBoardSide(boardSlug);

    setConfig(matchesPrefill ? initialPrefill.board : null);
    setLatestNote(matchesPrefill ? initialPrefill.latestNote ?? null : null);
    setMySide(nextSide);
    setInitialLoading(!matchesPrefill);
    setNotFound(false);
    setRequiresAuth(false);
    setUnlockCode('');
    setUnlockError('');
    setStatusNotice('');
    setLocationDenied(false);
    setRecentEmojis(
      matchesPrefill && Array.isArray(initialPrefill?.recentEmojis)
        ? initialPrefill.recentEmojis
        : []
    );
    setFlyingBursts([]);
    setEmojiToast('');
    playedEmojiIdsRef.current = new Set();
    geoSyncedRef.current = '';
  }, [boardSlug]); // eslint-disable-line react-hooks/exhaustive-deps

  // Carga inicial
  useEffect(() => {
    fetchBoard();
  }, [fetchBoard]);

  // Polling cada 15s (solo si ya está desbloqueado y dentro del tablero)
  useEffect(() => {
    if (requiresAuth || notFound || !mySide) return;

    const pollTimer = setInterval(() => fetchBoard(), POLL_INTERVAL_MS);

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
  }, [fetchBoard, requiresAuth, notFound, mySide]);

  const updateBoard = useCallback(
    async (side, payload) => {
      setSavingSide(side);
      setConfig((prev) =>
        prev
          ? {
              ...prev,
              ...(payload.city_name ? { [`city_${side}_name`]: payload.city_name } : {}),
              ...(payload.city_tz ? { [`city_${side}_tz`]: payload.city_tz } : {}),
              ...(payload.city_lat !== undefined ? { [`city_${side}_lat`]: payload.city_lat } : {}),
              ...(payload.city_lon !== undefined ? { [`city_${side}_lon`]: payload.city_lon } : {}),
              ...(payload.person_name ? { [`person_${side}_name`]: payload.person_name } : {}),
            }
          : prev
      );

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
    },
    [boardSlug, t.errLocalOnly, t.errSaveBoard]
  );

  // Sincroniza automáticamente la geolocalización de la persona actual
  const syncMyLocation = useCallback(
    async (sideToSync, { force = false } = {}) => {
      if (!sideToSync || (sideToSync !== 'a' && sideToSync !== 'b')) return;
      setLocating(true);
      try {
        const loc = await detectCurrentLocation(lang);
        setLocationDenied(Boolean(loc.permissionDenied));

        const currentName = config?.[`city_${sideToSync}_name`] || '';
        const currentTz = config?.[`city_${sideToSync}_tz`] || '';
        const currentLat = Number(config?.[`city_${sideToSync}_lat`] ?? 0);
        const currentLon = Number(config?.[`city_${sideToSync}_lon`] ?? 0);

        const missingCurrent = !currentName || !isValidTimeZone(currentTz);
        const hasGpsCoords = loc.source === 'gps';
        const hadNoCoords = currentLat === 0 && currentLon === 0;
        const movedFar =
          hasGpsCoords &&
          (hadNoCoords || distanceKm(currentLat, currentLon, loc.city_lat, loc.city_lon) > 15);
        const tzChanged = loc.city_tz && loc.city_tz !== currentTz;
        const cityChanged = hasGpsCoords && loc.city_name && loc.city_name !== currentName;

        if (force || missingCurrent || movedFar || tzChanged || cityChanged) {
          await updateBoard(sideToSync, {
            city_name: loc.city_name,
            city_tz: loc.city_tz,
            city_lat: loc.city_lat,
            city_lon: loc.city_lon,
          });
        }
      } finally {
        setLocating(false);
      }
    },
    [config, lang, updateBoard]
  );

  // Reproducir automáticamente los emojis voladores enviados por la pareja al entrar o en vivo
  useEffect(() => {
    if (!mySide || requiresAuth || notFound || !Array.isArray(recentEmojis) || recentEmojis.length === 0) {
      return;
    }

    const lastSeenId = getLastSeenEmojiId(boardSlug);
    const partnerBursts = recentEmojis
      .filter((b) => b && b.sender_side !== mySide && !playedEmojiIdsRef.current.has(b.id))
      .sort((a, b) => a.id - b.id);

    const unseen =
      lastSeenId > 0
        ? partnerBursts.filter((b) => b.id > lastSeenId)
        : partnerBursts.slice(-2);

    const maxId = recentEmojis.reduce((max, b) => Math.max(max, Number(b?.id || 0)), lastSeenId);
    if (maxId > lastSeenId) {
      saveLastSeenEmojiId(boardSlug, maxId);
    }

    if (unseen.length === 0) return;

    const timers = [];
    unseen.slice(-3).forEach((burst, idx) => {
      playedEmojiIdsRef.current.add(burst.id);
      const timer = setTimeout(() => {
        const toastText = formatTemplate(t.partnerSentEmoji, {
          name: burst.sender_name,
          emoji: burst.emoji,
        });
        launchEmojiBurst(burst.emoji, toastText);
      }, idx * 550);
      timers.push(timer);
    });

    return () => {
      timers.forEach((timer) => clearTimeout(timer));
    };
  }, [recentEmojis, mySide, requiresAuth, notFound, boardSlug, launchEmojiBurst, t.partnerSentEmoji]);

  // Al entrar con una persona definida, sincronizar automáticamente su ubicación por geolocalización
  useEffect(() => {
    if (!config || !mySide || requiresAuth || notFound) return;
    const syncKey = `${boardSlug}:${mySide}`;
    if (geoSyncedRef.current === syncKey) return;
    geoSyncedRef.current = syncKey;
    syncMyLocation(mySide);
  }, [boardSlug, config, mySide, requiresAuth, notFound, syncMyLocation]);

  async function handleUnlockSubmit(e) {
    e.preventDefault();
    if (unlocking) return;

    if (!isValidEnterCode(unlockCode)) {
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
      const resolvedSlug = normalizeClientSlug(data.slug || boardSlug);
      saveBoardToken(resolvedSlug, data.boardToken);
      saveRememberedBoardSlug(resolvedSlug);
      setUnlockCode('');
      setRequiresAuth(false);

      // Si el PIN pertenece a otra pareja activa, redirigir directamente a esa pareja
      if (resolvedSlug !== boardSlug && onEnterBoard) {
        onEnterBoard(resolvedSlug, data.boardToken, {
          board: data.board || null,
          latestNote: data.latestNote ?? null,
          recentEmojis: Array.isArray(data.recentEmojis) ? data.recentEmojis : [],
        });
        return;
      }

      if (data.board) {
        fetchSeqRef.current += 1;
        setConfig(data.board);
        setLatestNote(data.latestNote ?? null);
        if (Array.isArray(data.recentEmojis)) {
          setRecentEmojis(data.recentEmojis);
        }
        setInitialLoading(false);
      } else {
        setInitialLoading(true);
        await fetchBoard(data.boardToken);
      }
    } catch (err) {
      setUnlockError(err.message || t.errVerifyCode);
    } finally {
      setUnlocking(false);
    }
  }

  function handleChooseIdentity(side) {
    saveBoardSide(boardSlug, side);
    setMySide(side);
    geoSyncedRef.current = `${boardSlug}:${side}`;
    syncMyLocation(side, { force: true });
  }

  async function handleShareBoardLink() {
    const shareUrl = `${window.location.origin}/${boardSlug}`;
    const shareText = formatTemplate(t.shareMessageSimple, {
      appName: t.appName,
      url: shareUrl,
    });

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: t.appName,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      window.prompt(t.copyPrompt, shareUrl);
    }
  }

  async function handleSendEmoji(emoji) {
    if (!mySide || !config || !emoji) return;
    launchEmojiBurst(emoji);
    setSendingEmoji(true);
    try {
      const senderName =
        mySide === 'b' ? config.person_b_name : config.person_a_name;
      const response = await fetch('/api/board', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getBoardAuthHeaders(boardSlug),
        },
        body: JSON.stringify({
          action: 'send_emoji',
          slug: boardSlug,
          emoji,
          sender_side: mySide,
          sender_name: senderName,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.burst?.id) {
        playedEmojiIdsRef.current.add(data.burst.id);
        saveLastSeenEmojiId(boardSlug, data.burst.id);
      }
    } catch {
      // Ya se mostró localmente; no interrumpir la experiencia
    } finally {
      setSendingEmoji(false);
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

  const localTz = getDeviceTimeZone();
  const todayLocalIso = getLocalIsoDate(now, localTz);

  // Estado de carga inicial
  if (initialLoading) {
    return (
      <div className="relative z-10 min-h-screen flex items-center justify-center px-4 text-[#E8ECF8]">
        <div className="flex items-center gap-2.5 text-sm opacity-85">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{t.loadingSpace}</span>
        </div>
      </div>
    );
  }

  // Pantalla 1 de link compartido: preguntar si tiene el PIN de acceso (o crear pareja si no tiene cuenta)
  if (requiresAuth) {
    return (
      <div
        className={`relative z-10 min-h-screen flex flex-col items-center justify-center px-4 py-8 md:py-12 transition-colors duration-500 ${
          isDark ? 'text-[#F4F3EE]' : 'text-[#1F1E1C]'
        }`}
      >
        <div className="w-full max-w-md space-y-6">
          <header className="flex flex-col items-center justify-center">
            <MoonPhaseViewer date={todayLocalIso} isDark={isDark} size="large" lang={lang} />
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
              <p className={`text-[11px] font-mono ${isDark ? 'text-[#6E7A9C]' : 'text-[#A39E95]'}`}>
                /{boardSlug}
              </p>
            </div>

            <PinCodeInput
              value={unlockCode}
              onChange={setUnlockCode}
              isDark={isDark}
              lang={lang}
              autoFocus
              allowLegacyDigits
              disabled={unlocking}
            />

            {unlockError && <p className="text-xs text-red-500">{unlockError}</p>}

            <div className="space-y-4">
              <button
                type="submit"
                disabled={!isValidEnterCode(unlockCode) || unlocking}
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

              <p className={`text-xs ${isDark ? 'text-[#8C98B8]' : 'text-[#73706A]'}`}>
                {t.noAccountPrompt}{' '}
                <button
                  type="button"
                  onClick={onCreateNewCouple}
                  className={`font-medium underline underline-offset-2 transition-colors ${
                    isDark
                      ? 'text-[#DCE2F2] hover:text-white'
                      : 'text-[#1F1E1C] hover:text-[#4A4742]'
                  }`}
                >
                  {t.createCoupleLink}
                </button>
              </p>
            </div>
          </form>

          <AppFooter isDark={isDark} lang={lang} onNavigate={onNavigate} />
        </div>
      </div>
    );
  }

  // Espacio no encontrado (404)
  if (notFound || !config) {
    return (
      <div
        className={`relative z-10 min-h-screen flex items-center justify-center px-4 py-10 transition-colors duration-500 ${
          isDark ? 'text-[#F4F3EE]' : 'text-[#1F1E1C]'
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

  // Pantalla 2 tras validar PIN: preguntar qué persona es (solo si no está guardado en caché)
  if (!mySide) {
    return (
      <div
        className={`relative z-10 min-h-screen flex flex-col items-center justify-center px-4 py-8 md:py-12 transition-colors duration-500 ${
          isDark ? 'text-[#F4F3EE]' : 'text-[#1F1E1C]'
        }`}
      >
        <div className="w-full max-w-md space-y-6">
          <header className="flex flex-col items-center justify-center">
            <MoonPhaseViewer date={todayLocalIso} isDark={isDark} size="large" lang={lang} />
          </header>

          <div
            className={`rounded-2xl border p-6 sm:p-8 shadow-sm space-y-6 text-center transition-colors duration-500 ${
              isDark
                ? 'border-[#232D47] bg-[#151C2E] shadow-black/25'
                : 'border-[#E7E5E0] bg-white shadow-black/[0.02]'
            }`}
          >
            <div className="space-y-1.5">
              <h2 className="text-lg sm:text-xl font-semibold tracking-tight">
                {t.whoAreYouTitle}
              </h2>
              <p className={`text-xs sm:text-sm ${isDark ? 'text-[#8C98B8]' : 'text-[#73706A]'}`}>
                {t.whoAreYouSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { side: 'a', name: config.person_a_name },
                { side: 'b', name: config.person_b_name },
              ].map((person) => (
                <button
                  key={person.side}
                  type="button"
                  onClick={() => handleChooseIdentity(person.side)}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-3.5 text-sm font-semibold transition-colors ${
                    isDark
                      ? 'border-[#2E3C61] bg-[#1B243B] text-[#F4F3EE] hover:bg-[#E8ECF8] hover:text-[#111728]'
                      : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#1F1E1C] hover:bg-[#1F1E1C] hover:text-white'
                  }`}
                >
                  <User className="w-4 h-4 shrink-0" />
                  <span className="truncate">{person.name}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onLeaveBoard}
              className={`text-xs transition-colors ${
                isDark ? 'text-[#8C98B8] hover:text-white' : 'text-[#73706A] hover:text-[#1F1E1C]'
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

  // Ordenar los paneles para que la persona autenticada aparezca SIEMPRE arriba (o a la izquierda en escritorio)
  const firstSide = mySide === 'b' ? 'b' : 'a';
  const secondSide = firstSide === 'a' ? 'b' : 'a';

  const firstPerson = {
    side: firstSide,
    name: config[`person_${firstSide}_name`],
    city: config[`city_${firstSide}_name`],
    tz: config[`city_${firstSide}_tz`],
    lat: config[`city_${firstSide}_lat`],
    lon: config[`city_${firstSide}_lon`],
  };

  const secondPerson = {
    side: secondSide,
    name: config[`person_${secondSide}_name`],
    city: config[`city_${secondSide}_name`],
    tz: config[`city_${secondSide}_tz`],
  };

  const bothHaveTz = isValidTimeZone(firstPerson.tz) && isValidTimeZone(secondPerson.tz);
  const timeDiffLabel = bothHaveTz
    ? formatTimeDifference(now, firstPerson.tz, secondPerson.tz)
    : '—';

  const moonTz = isValidTimeZone(firstPerson.tz) ? firstPerson.tz : localTz;
  const moonDate = getLocalIsoDate(now, moonTz);
  const moonLat = firstPerson.lat || 45.0703;
  const moonLon = firstPerson.lon || 7.6869;

  return (
    <>
      <EmojiFlightStage
        bursts={flyingBursts}
        toastMessage={emojiToast}
        isDark={isDark}
        onBurstDone={handleBurstDone}
      />

      <div
        className={`relative z-10 min-h-screen flex flex-col items-center justify-center px-4 py-5 md:py-12 transition-colors duration-500 ${
          isDark ? 'text-[#F4F3EE]' : 'text-[#1F1E1C]'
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
              className="text-[11px] leading-snug text-center max-w-md text-[#9EB0DC]"
              title={statusNotice}
            >
              {statusNotice}
            </p>
          )}
        </header>

        {/* Aviso opcional para parejas con código antiguo de 4 dígitos */}
        <UpgradeCodeBanner
          needsUpgrade={Boolean(config.needs_code_upgrade)}
          boardSlug={boardSlug}
          partnerName={secondPerson.name}
          isDark={isDark}
          lang={lang}
          authHeaders={getBoardAuthHeaders(boardSlug)}
          onUpgraded={(updatedBoard, nextToken) => {
            if (nextToken) {
              saveBoardToken(boardSlug, nextToken);
            }
            if (updatedBoard) {
              setConfig(updatedBoard);
            }
          }}
          onAuthExpired={() => {
            clearBoardToken(boardSlug);
            setRequiresAuth(true);
          }}
        />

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
            flightTriggerKey={`${firstPerson.tz}|${secondPerson.tz}`}
            isDark={isDark}
          />

          {/* Dos lados simétricos: la persona actual siempre arriba/primero */}
          <div
            className={`grid grid-cols-1 md:grid-cols-2 md:divide-x ${
              isDark ? 'md:divide-[#232D47]' : 'md:divide-[#EFECE6]'
            }`}
          >
            <CityPanel
              position="first"
              isCurrentUser
              personName={firstPerson.name}
              cityName={firstPerson.city}
              timeZone={firstPerson.tz}
              now={now}
              isDark={isDark}
              lang={lang}
              locale={locale}
              locating={locating}
              locationDenied={locationDenied}
              saving={savingSide === firstSide}
              onRenamePerson={(person_name) => updateBoard(firstSide, { person_name })}
              onRefreshLocation={() => syncMyLocation(firstSide, { force: true })}
            />

            {/* Conector compacto animado con GSAP entre ambos (solo móvil) */}
            <MobileFlightConnector
              timeDiffLabel={timeDiffLabel}
              flightTriggerKey={`${firstPerson.tz}|${secondPerson.tz}`}
              isDark={isDark}
            />

            <CityPanel
              position="second"
              isCurrentUser={false}
              personName={secondPerson.name}
              cityName={secondPerson.city}
              timeZone={secondPerson.tz}
              now={now}
              isDark={isDark}
              lang={lang}
              locale={locale}
              saving={savingSide === secondSide}
              onRenamePerson={(person_name) => updateBoard(secondSide, { person_name })}
              onShareLink={handleShareBoardLink}
            />
          </div>
        </main>

        {/* Caja única de nota editable con botón de emojis al lado */}
        <NoteBox
          boardSlug={boardSlug}
          currentSide={mySide}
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
          extraAction={
            <EmojiPickerButton
              isDark={isDark}
              lang={lang}
              sending={sendingEmoji}
              onSelectEmoji={handleSendEmoji}
            />
          }
          onSendNote={handleSendNote}
        />

        {/* Acciones discretas: compartir enlace + cambiar de pareja */}
        <div className="pt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs">
          <button
            type="button"
            onClick={handleShareBoardLink}
            className="inline-flex items-center gap-1.5 text-[#A5B7E2] hover:text-white transition-colors"
          >
            {copiedShare ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>{t.linkCopied}</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>{t.shareLinkButton}</span>
              </>
            )}
          </button>

          <span className="text-[#5B6B94]" aria-hidden="true">
            ·
          </span>

          <button
            type="button"
            onClick={onLeaveBoard}
            className="text-[#8A9AC0] hover:text-white transition-colors"
          >
            {t.switchCouple}
          </button>
        </div>

        <AppFooter isDark={isDark} lang={lang} onNavigate={onNavigate} />
      </div>
    </div>
    </>
  );
}

export default function App() {
  const [isDark, setIsDark] = useState(getSystemPrefersDark);
  const [langInfo, setLangInfo] = useState(() => detectUserLanguage());
  const [prefillBoard, setPrefillBoard] = useState(null);
  const [welcomeMode, setWelcomeMode] = useState('enter');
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

  // Sincronizar color de fondo del body con el cielo estrellado
  useEffect(() => {
    document.body.style.backgroundColor = '#070B17';
  }, []);

  // Navegación SPA para /, /admin, /privacy y /<slug>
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
    (slug, boardToken, prefill = null) => {
      const norm = normalizeClientSlug(slug);
      if (boardToken) {
        saveBoardToken(norm, boardToken);
      }
      if (prefill?.chosenSide === 'a' || prefill?.chosenSide === 'b') {
        saveBoardSide(norm, prefill.chosenSide);
      }
      saveRememberedBoardSlug(norm);
      setPrefillBoard(prefill);
      setWelcomeMode('enter');
      navigate(`/${norm}`);
    },
    [navigate]
  );

  const handleCreateNewCouple = useCallback(() => {
    setWelcomeMode('create');
    navigate('/');
  }, [navigate]);

  const handleLeaveBoard = useCallback(
    (slugToClear) => {
      if (slugToClear) {
        clearBoardToken(slugToClear);
        clearBoardSide(slugToClear);
      }
      setPrefillBoard(null);
      setWelcomeMode('enter');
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

  return (
    <>
      <StarfieldBackground isDark={isDark} />
      {route.view === 'privacy' ? (
        <PrivacyPolicy
          isDark={isDark}
          lang={langInfo.lang}
          onBack={handlePrivacyBack}
        />
      ) : route.view === 'welcome' ? (
        <WelcomeScreen
          isDark={isDark}
          lang={langInfo.lang}
          initialMode={welcomeMode}
          onEnterBoard={handleEnterBoard}
          onNavigate={navigate}
        />
      ) : (
        <CoupleBoard
          boardSlug={route.slug}
          initialPrefill={prefillBoard}
          isDark={isDark}
          lang={langInfo.lang}
          locale={langInfo.locale}
          onNavigate={navigate}
          onEnterBoard={handleEnterBoard}
          onCreateNewCouple={handleCreateNewCouple}
          onLeaveBoard={() => handleLeaveBoard(route.slug)}
        />
      )}
    </>
  );
}
