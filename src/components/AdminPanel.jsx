import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import CitySearch from './CitySearch.jsx';
import { formatNoteFullTimestamp, formatNoteTimestamp } from '../utils/time.js';

const STORAGE_TOKEN_KEY = 'bajo_luna_admin_token';

const EMPTY_FORM = {
  id: null,
  slug: '',
  access_code: '',
  person_a_name: '',
  city_a_name: 'Madrid, ES',
  city_a_tz: 'Europe/Madrid',
  city_a_lat: 40.4168,
  city_a_lon: -3.7038,
  person_b_name: '',
  city_b_name: 'Bogotá, CO',
  city_b_tz: 'America/Bogota',
  city_b_lat: 4.711,
  city_b_lon: -74.0721,
};

function generateRandomPin() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function slugifyCouple(nameA = '', nameB = '') {
  const joined = [nameA, nameB].filter(Boolean).join('-');
  return joined
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

function getBoardPath(slug) {
  return `/${slug}`;
}

export default function AdminPanel({ isDark = false, onNavigate }) {
  const [token, setToken] = useState(() => {
    try {
      return sessionStorage.getItem(STORAGE_TOKEN_KEY) || '';
    } catch {
      return '';
    }
  });
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState('boards'); // 'boards' | 'notes'
  const [boards, setBoards] = useState([]);
  const [notes, setNotes] = useState([]);
  const [stats, setStats] = useState({ totalBoards: 0, totalNotes: 0 });
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  // Formulario crear/editar pareja
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState('create'); // 'create' | 'edit'
  const [slugTouched, setSlugTouched] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [savingBoard, setSavingBoard] = useState(false);
  const [formError, setFormError] = useState('');

  // Filtros de mensajes
  const [selectedBoardFilter, setSelectedBoardFilter] = useState('all');
  const [searchNotes, setSearchNotes] = useState('');

  // Feedback de copiado y confirmaciones de borrado
  const [copiedSlug, setCopiedSlug] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null); // { type: 'board'|'note', id }
  const [deletingKey, setDeletingKey] = useState('');

  const persistToken = useCallback((nextToken) => {
    setToken(nextToken);
    try {
      if (nextToken) {
        sessionStorage.setItem(STORAGE_TOKEN_KEY, nextToken);
      } else {
        sessionStorage.removeItem(STORAGE_TOKEN_KEY);
      }
    } catch {
      // Ignorar si sessionStorage no está disponible
    }
  }, []);

  const fetchAdminData = useCallback(
    async (activeToken) => {
      const authToken = activeToken ?? token;
      if (!authToken) return;
      setLoadingData(true);
      setDataError('');
      try {
        const res = await fetch('/api/admin', {
          headers: { Authorization: `Bearer ${authToken}` },
          cache: 'no-store',
        });
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error('La API /api/admin no está activa (usa vercel dev o despliega en Vercel).');
        }
        const data = await res.json();
        if (res.status === 401) {
          persistToken('');
          setAuthenticated(false);
          setAuthError('Tu sesión expiró. Vuelve a iniciar sesión.');
          return;
        }
        if (!res.ok) {
          throw new Error(data.error || `Error al cargar el panel (HTTP ${res.status})`);
        }
        setBoards(Array.isArray(data.boards) ? data.boards : []);
        setNotes(Array.isArray(data.notes) ? data.notes : []);
        setStats(data.stats || { totalBoards: 0, totalNotes: 0 });
      } catch (err) {
        setDataError(err.message || 'No se pudieron cargar los datos.');
      } finally {
        setLoadingData(false);
      }
    },
    [token, persistToken]
  );

  // Verificar estado inicial de configuración y sesión
  useEffect(() => {
    let active = true;
    async function checkSession() {
      setCheckingAuth(true);
      setAuthError('');
      try {
        const res = await fetch('/api/admin?check=1', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: 'no-store',
        });
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error('La API /api/admin no está activa (usa vercel dev o despliega en Vercel).');
        }
        const data = await res.json();
        if (!active) return;
        setConfigured(Boolean(data.configured));
        setAuthenticated(Boolean(data.authenticated));
        if (data.authenticated) {
          fetchAdminData(token);
        } else if (token) {
          persistToken('');
        }
      } catch (err) {
        if (active) {
          setAuthError(err.message || 'No se pudo conectar con /api/admin.');
        }
      } finally {
        if (active) setCheckingAuth(false);
      }
    }
    checkSession();
    return () => {
      active = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleLogin(e) {
    e.preventDefault();
    if (!password.trim() || loginLoading) return;

    setLoginLoading(true);
    setAuthError('');
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', password }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('La API /api/admin no está disponible en este entorno.');
      }
      const data = await res.json();
      if (res.status === 503) {
        setConfigured(false);
        setAuthError(data.error || 'ADMIN_PASSWORD no está configurada.');
        return;
      }
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Contraseña incorrecta.');
      }
      persistToken(data.token);
      setAuthenticated(true);
      setPassword('');
      await fetchAdminData(data.token);
    } catch (err) {
      setAuthError(err.message || 'No se pudo iniciar sesión.');
    } finally {
      setLoginLoading(false);
    }
  }

  function handleLogout() {
    persistToken('');
    setAuthenticated(false);
    setBoards([]);
    setNotes([]);
    setFormOpen(false);
  }

  function openCreateForm() {
    setFormMode('create');
    setForm({ ...EMPTY_FORM, access_code: generateRandomPin() });
    setSlugTouched(false);
    setFormError('');
    setFormOpen(true);
  }

  function openEditForm(board) {
    setFormMode('edit');
    setForm({
      id: board.id,
      slug: board.slug,
      access_code: board.access_code || '',
      person_a_name: board.person_a_name,
      city_a_name: board.city_a_name,
      city_a_tz: board.city_a_tz,
      city_a_lat: board.city_a_lat ?? 45.0703,
      city_a_lon: board.city_a_lon ?? 7.6869,
      person_b_name: board.person_b_name,
      city_b_name: board.city_b_name,
      city_b_tz: board.city_b_tz,
      city_b_lat: board.city_b_lat ?? 3.4516,
      city_b_lon: board.city_b_lon ?? -76.532,
    });
    setSlugTouched(true);
    setFormError('');
    setFormOpen(true);
  }

  function updateFormField(field, value) {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (
        formMode === 'create' &&
        !slugTouched &&
        (field === 'person_a_name' || field === 'person_b_name')
      ) {
        next.slug = slugifyCouple(next.person_a_name, next.person_b_name);
      }
      return next;
    });
  }

  async function handleSaveBoard(e) {
    e.preventDefault();
    if (savingBoard) return;

    setSavingBoard(true);
    setFormError('');
    try {
      const isEdit = formMode === 'edit' && form.id;
      const res = await fetch('/api/admin', {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...(isEdit ? { id: form.id } : { action: 'create_board' }),
          slug: form.slug,
          access_code: form.access_code,
          person_a_name: form.person_a_name,
          city_a_name: form.city_a_name,
          city_a_tz: form.city_a_tz,
          city_a_lat: form.city_a_lat,
          city_a_lon: form.city_a_lon,
          person_b_name: form.person_b_name,
          city_b_name: form.city_b_name,
          city_b_tz: form.city_b_tz,
          city_b_lat: form.city_b_lat,
          city_b_lon: form.city_b_lon,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        handleLogout();
        setAuthError('Tu sesión expiró. Inicia sesión de nuevo.');
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo guardar la pareja.');
      }
      setFormOpen(false);
      await fetchAdminData();
    } catch (err) {
      setFormError(err.message || 'No se pudo guardar la pareja.');
    } finally {
      setSavingBoard(false);
    }
  }

  async function handleDelete(type, id) {
    const key = `${type}:${id}`;
    setDeletingKey(key);
    setDataError('');
    try {
      const res = await fetch(`/api/admin?type=${type}&id=${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        handleLogout();
        setAuthError('Tu sesión expiró. Inicia sesión de nuevo.');
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo eliminar el registro.');
      }
      setConfirmDelete(null);
      await fetchAdminData();
    } catch (err) {
      setDataError(err.message || 'No se pudo eliminar.');
    } finally {
      setDeletingKey('');
    }
  }

  async function copyBoardLink(slug) {
    const fullUrl = `${window.location.origin}${getBoardPath(slug)}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug((prev) => (prev === slug ? '' : prev)), 1800);
    } catch {
      window.prompt('Copia este enlace:', fullUrl);
    }
  }

  const filteredNotes = useMemo(() => {
    const query = searchNotes.trim().toLowerCase();
    return notes.filter((note) => {
      if (selectedBoardFilter !== 'all' && String(note.board_id) !== selectedBoardFilter) {
        return false;
      }
      if (!query) return true;
      return (
        note.content?.toLowerCase().includes(query) ||
        note.author_name?.toLowerCase().includes(query) ||
        note.board_slug?.toLowerCase().includes(query) ||
        note.person_a_name?.toLowerCase().includes(query) ||
        note.person_b_name?.toLowerCase().includes(query)
      );
    });
  }, [notes, selectedBoardFilter, searchNotes]);

  const cardClass = isDark
    ? 'border-[#232D47] bg-[#151C2E] shadow-black/25'
    : 'border-[#E7E5E0] bg-white shadow-black/[0.02]';

  const inputClass = isDark
    ? 'border-[#2A3656] bg-[#111728] text-[#F4F3EE] placeholder:text-[#667396] focus:border-indigo-400/60'
    : 'border-[#E2DED6] bg-[#FAF9F6] text-[#1F1E1C] placeholder:text-[#A39E95] focus:border-[#9E978B]';

  const primaryBtnClass = isDark
    ? 'bg-[#E8ECF8] text-[#111728] hover:bg-white'
    : 'bg-[#1F1E1C] text-white hover:bg-[#35332F]';

  const subtleBtnClass = isDark
    ? 'border-[#273352] bg-[#1B243B] text-[#DCE2F2] hover:bg-[#232F4D]'
    : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#4A4742] hover:bg-[#F1EFE9]';

  // Pantalla de carga inicial
  if (checkingAuth) {
    return (
      <div
        className={`min-h-screen flex items-center justify-center px-4 ${
          isDark ? 'bg-[#0D121F] text-[#F4F3EE]' : 'bg-[#F8F7F4] text-[#1F1E1C]'
        }`}
      >
        <div className="flex items-center gap-2.5 text-sm opacity-75">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Cargando panel de administración...</span>
        </div>
      </div>
    );
  }

  // Pantalla cuando ADMIN_PASSWORD no está configurada
  if (!configured) {
    return (
      <div
        className={`min-h-screen flex items-center justify-center px-4 py-10 ${
          isDark ? 'bg-[#0D121F] text-[#F4F3EE]' : 'bg-[#F8F7F4] text-[#1F1E1C]'
        }`}
      >
        <div className={`w-full max-w-md rounded-2xl border p-6 sm:p-8 shadow-sm space-y-4 ${cardClass}`}>
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isDark ? 'bg-amber-400/15 text-amber-300' : 'bg-amber-50 text-amber-700'
              }`}
            >
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold">Falta configurar ADMIN_PASSWORD</h1>
              <p className={`text-xs ${isDark ? 'text-[#8C98B8]' : 'text-[#8C877E]'}`}>
                Protección requerida para /admin
              </p>
            </div>
          </div>

          <p className={`text-sm leading-relaxed ${isDark ? 'text-[#B5C0DC]' : 'text-[#5C5852]'}`}>
            Para proteger los mensajes y la gestión de parejas, añade la variable de entorno{' '}
            <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-black/10">
              ADMIN_PASSWORD
            </code>{' '}
            en <strong>Vercel → Project Settings → Environment Variables</strong> (o en tu{' '}
            <code className="font-mono text-xs">.env.local</code>) y vuelve a desplegar.
          </p>

          <button
            type="button"
            onClick={() => onNavigate('/')}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium border transition-colors ${subtleBtnClass}`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a la aplicación</span>
          </button>
        </div>
      </div>
    );
  }

  // Pantalla de inicio de sesión
  if (!authenticated) {
    return (
      <div
        className={`min-h-screen flex items-center justify-center px-4 py-10 ${
          isDark ? 'bg-[#0D121F] text-[#F4F3EE]' : 'bg-[#F8F7F4] text-[#1F1E1C]'
        }`}
      >
        <form
          onSubmit={handleLogin}
          className={`w-full max-w-sm rounded-2xl border p-6 sm:p-7 shadow-sm space-y-5 ${cardClass}`}
        >
          <div className="space-y-1 text-center">
            <div
              className={`mx-auto w-11 h-11 rounded-2xl flex items-center justify-center border ${
                isDark
                  ? 'border-[#273352] bg-[#1B243B] text-[#C6D2F0]'
                  : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#4A4742]'
              }`}
            >
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="pt-2 text-lg font-semibold tracking-tight">Administración</h1>
            <p className={`text-xs ${isDark ? 'text-[#8C98B8]' : 'text-[#8C877E]'}`}>
              Ingresa tu contraseña para ver mensajes y gestionar parejas
            </p>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="admin-password"
              className={`block text-xs font-medium ${isDark ? 'text-[#B5C0DC]' : 'text-[#5C5852]'}`}
            >
              Contraseña de administrador
            </label>
            <input
              id="admin-password"
              type="password"
              value={password}
              autoFocus
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none transition-colors ${inputClass}`}
            />
          </div>

          {authError && <p className="text-xs text-red-500">{authError}</p>}

          <div className="space-y-2.5">
            <button
              type="submit"
              disabled={!password.trim() || loginLoading}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium disabled:opacity-40 transition-colors ${primaryBtnClass}`}
            >
              {loginLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Entrar al panel</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/')}
              className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
                isDark ? 'text-[#8C98B8] hover:text-white' : 'text-[#73706A] hover:text-[#1F1E1C]'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Volver a la app</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Dashboard autenticado
  return (
    <div
      className={`min-h-screen px-4 py-6 md:py-10 transition-colors duration-500 ${
        isDark ? 'bg-[#0D121F] text-[#F4F3EE]' : 'bg-[#F8F7F4] text-[#1F1E1C]'
      }`}
    >
      <div className="mx-auto w-full max-w-5xl space-y-5">
        {/* Barra superior */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-semibold tracking-tight">
              Panel de administración
            </h1>
            <p className={`text-xs sm:text-sm ${isDark ? 'text-[#8C98B8]' : 'text-[#73706A]'}`}>
              Gestiona parejas, enlaces privados, zonas horarias y todos los mensajes
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchAdminData()}
              disabled={loadingData}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${subtleBtnClass}`}
              title="Recargar datos"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Actualizar</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/')}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${subtleBtnClass}`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>App</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${subtleBtnClass}`}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </header>

        {/* Tarjetas resumen */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <div className={`rounded-2xl border p-4 sm:p-5 shadow-sm ${cardClass}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${isDark ? 'text-[#8C98B8]' : 'text-[#8C877E]'}`}>
                Parejas / espacios
              </span>
              <Users className={`w-4 h-4 ${isDark ? 'text-[#8C98B8]' : 'text-[#8C877E]'}`} />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-semibold tabular-clock">
              {stats.totalBoards}
            </p>
          </div>

          <div className={`rounded-2xl border p-4 sm:p-5 shadow-sm ${cardClass}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${isDark ? 'text-[#8C98B8]' : 'text-[#8C877E]'}`}>
                Mensajes guardados
              </span>
              <MessageSquare className={`w-4 h-4 ${isDark ? 'text-[#8C98B8]' : 'text-[#8C877E]'}`} />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-semibold tabular-clock">
              {stats.totalNotes}
            </p>
          </div>
        </div>

        {dataError && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-500">
            {dataError}
          </div>
        )}

        {/* Pestañas */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className={`inline-flex rounded-xl p-1 border ${
              isDark ? 'border-[#232D47] bg-[#151C2E]' : 'border-[#E7E5E0] bg-white'
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveTab('boards')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors ${
                activeTab === 'boards'
                  ? primaryBtnClass
                  : isDark
                  ? 'text-[#96A2C2] hover:text-white'
                  : 'text-[#73706A] hover:text-[#1F1E1C]'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Parejas ({boards.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('notes')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors ${
                activeTab === 'notes'
                  ? primaryBtnClass
                  : isDark
                  ? 'text-[#96A2C2] hover:text-white'
                  : 'text-[#73706A] hover:text-[#1F1E1C]'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>Mensajes ({notes.length})</span>
            </button>
          </div>

          {activeTab === 'boards' && (
            <button
              type="button"
              onClick={openCreateForm}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-medium shadow-sm transition-colors ${primaryBtnClass}`}
            >
              <Plus className="w-4 h-4" />
              <span>Nueva pareja</span>
            </button>
          )}
        </div>

        {/* TAB 1: GESTIÓN DE PAREJAS / USUARIOS */}
        {activeTab === 'boards' && (
          <div className="space-y-4">
            {/* Formulario crear / editar pareja */}
            {formOpen && (
              <form
                onSubmit={handleSaveBoard}
                className={`rounded-2xl border p-5 sm:p-6 shadow-sm space-y-5 ${cardClass}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm sm:text-base font-semibold">
                    {formMode === 'edit' ? 'Editar pareja' : 'Crear nueva pareja'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className={`p-1 rounded-lg ${
                      isDark ? 'text-[#8C98B8] hover:text-white' : 'text-[#8C877E] hover:text-[#1F1E1C]'
                    }`}
                    aria-label="Cerrar formulario"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Dos personas con buscador de ciudad + timezone */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Persona A */}
                  <div
                    className={`rounded-xl border p-4 space-y-3 ${
                      isDark ? 'border-[#232D47] bg-[#111728]/60' : 'border-[#EFECE6] bg-[#FAF9F6]/70'
                    }`}
                  >
                    <p className={`text-[11px] font-semibold uppercase tracking-[0.12em] ${isDark ? 'text-[#8C98B8]' : 'text-[#8C877E]'}`}>
                      Persona A
                    </p>
                    <div>
                      <label className="block text-xs mb-1 opacity-80">Nombre</label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={form.person_a_name}
                        onChange={(e) => updateFormField('person_a_name', e.target.value)}
                        placeholder="Ej. Sofía"
                        className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${inputClass}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs mb-1 opacity-80">Ciudad y zona horaria</label>
                      <div className="pt-0.5">
                        <CitySearch
                          cityName={form.city_a_name}
                          isDark={isDark}
                          onSelect={(city) =>
                            setForm((prev) => ({
                              ...prev,
                              city_a_name: city.city_name,
                              city_a_tz: city.city_tz,
                              city_a_lat: city.city_lat ?? prev.city_a_lat,
                              city_a_lon: city.city_lon ?? prev.city_a_lon,
                            }))
                          }
                        />
                      </div>
                      <p className={`mt-1 text-[11px] font-mono ${isDark ? 'text-[#7F8CAE]' : 'text-[#8C877E]'}`}>
                        {form.city_a_tz}
                      </p>
                    </div>
                  </div>

                  {/* Persona B */}
                  <div
                    className={`rounded-xl border p-4 space-y-3 ${
                      isDark ? 'border-[#232D47] bg-[#111728]/60' : 'border-[#EFECE6] bg-[#FAF9F6]/70'
                    }`}
                  >
                    <p className={`text-[11px] font-semibold uppercase tracking-[0.12em] ${isDark ? 'text-[#8C98B8]' : 'text-[#8C877E]'}`}>
                      Persona B
                    </p>
                    <div>
                      <label className="block text-xs mb-1 opacity-80">Nombre</label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={form.person_b_name}
                        onChange={(e) => updateFormField('person_b_name', e.target.value)}
                        placeholder="Ej. Mateo"
                        className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${inputClass}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs mb-1 opacity-80">Ciudad y zona horaria</label>
                      <div className="pt-0.5">
                        <CitySearch
                          cityName={form.city_b_name}
                          isDark={isDark}
                          align="right"
                          onSelect={(city) =>
                            setForm((prev) => ({
                              ...prev,
                              city_b_name: city.city_name,
                              city_b_tz: city.city_tz,
                              city_b_lat: city.city_lat ?? prev.city_b_lat,
                              city_b_lon: city.city_lon ?? prev.city_b_lon,
                            }))
                          }
                        />
                      </div>
                      <p className={`mt-1 text-[11px] font-mono ${isDark ? 'text-[#7F8CAE]' : 'text-[#8C877E]'}`}>
                        {form.city_b_tz}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Enlace único (slug) y código de 4 dígitos */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs mb-1 opacity-80">
                      Enlace privado para esta pareja
                    </label>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-mono shrink-0 ${
                          isDark ? 'text-[#7F8CAE]' : 'text-[#8C877E]'
                        }`}
                      >
                        /
                      </span>
                      <input
                        type="text"
                        required={form.slug !== 'default'}
                        disabled={formMode === 'edit' && form.slug === 'default'}
                        maxLength={48}
                        value={form.slug}
                        onChange={(e) => {
                          setSlugTouched(true);
                          updateFormField('slug', e.target.value.toLowerCase());
                        }}
                        placeholder="sofia-mateo"
                        className={`w-full rounded-lg border px-3 py-1.5 text-sm font-mono focus:outline-none disabled:opacity-60 ${inputClass}`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs mb-1 opacity-80">
                      Código de acceso (4 dígitos)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="\d{4}"
                      required
                      maxLength={4}
                      value={form.access_code}
                      onChange={(e) =>
                        updateFormField(
                          'access_code',
                          e.target.value.replace(/\D/g, '').slice(0, 4)
                        )
                      }
                      placeholder="1234"
                      className={`w-36 rounded-lg border px-3 py-1.5 text-sm font-mono tracking-[0.25em] text-center focus:outline-none ${inputClass}`}
                    />
                  </div>
                </div>

                {formError && <p className="text-xs text-red-500">{formError}</p>}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    disabled={savingBoard}
                    className={`rounded-xl border px-4 py-2 text-xs font-medium transition-colors ${subtleBtnClass}`}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingBoard}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium disabled:opacity-50 transition-colors ${primaryBtnClass}`}
                  >
                    {savingBoard && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{formMode === 'edit' ? 'Guardar cambios' : 'Crear pareja'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Listado de parejas */}
            <div className="space-y-3">
              {boards.map((board) => {
                const path = getBoardPath(board.slug);
                const isConfirming =
                  confirmDelete?.type === 'board' && confirmDelete?.id === board.id;
                const isDeleting = deletingKey === `board:${board.id}`;

                return (
                  <div
                    key={board.id}
                    className={`rounded-2xl border p-4 sm:p-5 shadow-sm transition-colors ${cardClass}`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm sm:text-base font-semibold">
                            {board.person_a_name} &amp; {board.person_b_name}
                          </h3>
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-mono border ${
                              isDark
                                ? 'border-[#2A3656] bg-[#111728] text-[#9EB0DC]'
                                : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#6E6A63]'
                            }`}
                          >
                            {path}
                          </span>
                          {board.access_code && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-mono font-medium border ${
                                isDark
                                  ? 'border-indigo-400/25 bg-indigo-400/10 text-indigo-200'
                                  : 'border-[#E5DEC9] bg-[#FAF6EC] text-[#6E5C38]'
                              }`}
                            >
                              <Lock className="w-2.5 h-2.5" />
                              <span>{board.access_code}</span>
                            </span>
                          )}
                          {board.slug === 'default' && (
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                isDark
                                  ? 'bg-indigo-400/15 text-indigo-200'
                                  : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              Principal
                            </span>
                          )}
                        </div>

                        <div
                          className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${
                            isDark ? 'text-[#96A2C2]' : 'text-[#6E6A63]'
                          }`}
                        >
                          <span>
                            <strong>{board.city_a_name}</strong>{' '}
                            <span className="font-mono opacity-75">({board.city_a_tz})</span>
                          </span>
                          <span className="opacity-40">↔</span>
                          <span>
                            <strong>{board.city_b_name}</strong>{' '}
                            <span className="font-mono opacity-75">({board.city_b_tz})</span>
                          </span>
                        </div>

                        <div
                          className={`flex items-center gap-3 text-[11px] ${
                            isDark ? 'text-[#7F8CAE]' : 'text-[#9C978E]'
                          }`}
                        >
                          <span>
                            {board.notes_count}{' '}
                            {board.notes_count === 1 ? 'mensaje' : 'mensajes'}
                          </span>
                          {board.last_note_at && (
                            <>
                              <span>·</span>
                              <span>
                                Último: {formatNoteTimestamp(board.last_note_at)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Acciones de cada pareja */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => copyBoardLink(board.slug)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${subtleBtnClass}`}
                        >
                          {copiedSlug === board.slug ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                              <span>Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copiar link</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onNavigate(path)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${subtleBtnClass}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Abrir</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedBoardFilter(String(board.id));
                            setActiveTab('notes');
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${subtleBtnClass}`}
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Mensajes</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditForm(board)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${subtleBtnClass}`}
                          title="Editar pareja"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>

                        {board.slug !== 'default' &&
                          (isConfirming ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => handleDelete('board', board.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                              >
                                {isDeleting && <Loader2 className="w-3 h-3 animate-spin" />}
                                <span>Eliminar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDelete(null)}
                                className={`rounded-lg border px-2 py-1.5 text-xs ${subtleBtnClass}`}
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDelete({ type: 'board', id: board.id })}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                                isDark
                                  ? 'border-red-500/25 text-red-300 hover:bg-red-500/15'
                                  : 'border-red-200 text-red-600 hover:bg-red-50'
                              }`}
                              title="Eliminar pareja y sus mensajes"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ))}
                      </div>
                    </div>
                  </div>
                );
              })}

              {!loadingData && boards.length === 0 && (
                <p className={`text-center py-8 text-sm ${isDark ? 'text-[#7F8CAE]' : 'text-[#8C877E]'}`}>
                  Todavía no hay parejas registradas.
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: VISOR DE TODOS LOS MENSAJES */}
        {activeTab === 'notes' && (
          <div className="space-y-4">
            {/* Barra de filtro y búsqueda */}
            <div className={`rounded-2xl border p-3.5 sm:p-4 shadow-sm flex flex-col sm:flex-row gap-3 ${cardClass}`}>
              <div className="relative flex-1">
                <Search
                  className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${
                    isDark ? 'text-[#7F8CAE]' : 'text-[#9C978E]'
                  }`}
                />
                <input
                  type="text"
                  value={searchNotes}
                  onChange={(e) => setSearchNotes(e.target.value)}
                  placeholder="Buscar por mensaje, autor o pareja..."
                  className={`w-full rounded-xl border pl-9 pr-3 py-2 text-sm focus:outline-none ${inputClass}`}
                />
              </div>

              <select
                value={selectedBoardFilter}
                onChange={(e) => setSelectedBoardFilter(e.target.value)}
                className={`rounded-xl border px-3 py-2 text-sm focus:outline-none ${inputClass}`}
                aria-label="Filtrar mensajes por pareja"
              >
                <option value="all">Todas las parejas ({notes.length})</option>
                {boards.map((board) => (
                  <option key={board.id} value={String(board.id)}>
                    {board.person_a_name} &amp; {board.person_b_name} ({board.notes_count})
                  </option>
                ))}
              </select>
            </div>

            {/* Lista de mensajes */}
            <div className="space-y-3">
              {filteredNotes.map((note) => {
                const isConfirming =
                  confirmDelete?.type === 'note' && confirmDelete?.id === note.id;
                const isDeleting = deletingKey === `note:${note.id}`;
                const postedLabel = formatNoteTimestamp(note.created_at);
                const fullLabel = formatNoteFullTimestamp(note.created_at);

                return (
                  <article
                    key={note.id}
                    className={`rounded-2xl border p-4 sm:p-5 shadow-sm space-y-3 ${cardClass}`}
                  >
                    <p
                      className={`text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words ${
                        isDark ? 'text-[#F4F3EE]' : 'text-[#1F1E1C]'
                      }`}
                    >
                      {note.content}
                    </p>

                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 pt-3 border-t text-xs ${
                        isDark ? 'border-[#232D47]' : 'border-[#F1EEE8]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">— {note.author_name}</span>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] border ${
                            isDark
                              ? 'border-[#2A3656] bg-[#111728] text-[#9EB0DC]'
                              : 'border-[#E7E5E0] bg-[#FAF9F6] text-[#6E6A63]'
                          }`}
                        >
                          {note.person_a_name} &amp; {note.person_b_name} · {getBoardPath(note.board_slug)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {postedLabel && (
                          <time
                            dateTime={note.created_at}
                            title={fullLabel}
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium tabular-clock border ${
                              isDark
                                ? 'bg-[#172038] border-[#263354] text-[#9EB0DC]'
                                : 'bg-[#FAF9F6] border-[#EAE6DD] text-[#7D786F]'
                            }`}
                          >
                            <Clock className="w-3 h-3 opacity-75" />
                            <span>{postedLabel}</span>
                          </time>
                        )}

                        {isConfirming ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => handleDelete('note', note.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-red-700 disabled:opacity-50"
                            >
                              {isDeleting && <Loader2 className="w-3 h-3 animate-spin" />}
                              <span>Borrar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(null)}
                              className={`rounded-lg border px-2 py-1 text-[11px] ${subtleBtnClass}`}
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDelete({ type: 'note', id: note.id })}
                            className={`p-1.5 rounded-lg transition-colors ${
                              isDark
                                ? 'text-[#7F8CAE] hover:text-red-300 hover:bg-red-500/15'
                                : 'text-[#9C978E] hover:text-red-600 hover:bg-red-50'
                            }`}
                            title="Eliminar mensaje"
                            aria-label="Eliminar mensaje"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}

              {!loadingData && filteredNotes.length === 0 && (
                <div className={`rounded-2xl border p-8 text-center text-sm ${cardClass} ${isDark ? 'text-[#7F8CAE]' : 'text-[#8C877E]'}`}>
                  No se encontraron mensajes con ese filtro.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
