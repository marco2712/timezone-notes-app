# Bajo la misma luna

Aplicación web minimalista de una sola pantalla para que dos personas en distintas ciudades puedan ver la hora actual de ambos en tiempo real y dejarse pequeñas notas.

## Stack

- **Frontend:** React (Vite) + Tailwind CSS + Lucide React
- **Backend:** Vercel Serverless Functions (`/api`)
- **Base de datos:** PostgreSQL en [Neon](https://neon.tech) (`@neondatabase/serverless`)
- **Búsqueda de ciudades:** Open-Meteo Geocoding API
- **Despliegue:** Vercel

## Estructura del proyecto

```text
├── api/
│   ├── _adminAuth.js   # Autenticación HMAC-SHA256 para /admin (ADMIN_PASSWORD)
│   ├── _db.js          # Conexión centralizada a Neon (DATABASE_URL) y migración automática
│   ├── admin.js        # Gestión de parejas y visor de mensajes para /admin
│   ├── board.js        # GET y PUT /api/board?slug=...
│   ├── moon-phase.js   # GET /api/moon-phase (caché en Neon + AstronomyAPI Studio)
│   └── notes.js        # POST /api/notes (asociado al tablero de cada pareja)
├── db/
│   └── schema.sql      # Tablas boards, notes y moon_phases + datos iniciales
├── src/
│   ├── components/
│   │   ├── AdminPanel.jsx
│   │   ├── CityPanel.jsx
│   │   ├── CitySearch.jsx
│   │   ├── CitySkyline.jsx
│   │   ├── FlightConnector.jsx
│   │   ├── MoonPhaseViewer.jsx
│   │   └── NoteBox.jsx
│   ├── utils/
│   │   ├── moon.js
│   │   └── time.js
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── .env.example
├── vercel.json
└── package.json
```

## Configuración inicial

### 1. Base de datos en Neon

1. Crea un proyecto en [Neon](https://console.neon.tech).
2. Abre el **SQL Editor** en Neon y ejecuta el contenido de `db/schema.sql`.
3. Copia la cadena de conexión (`DATABASE_URL`).

### 2. Variables de entorno locales

Crea un archivo `.env.local` (o `.env`) basado en `.env.example`:

```bash
cp .env.example .env.local
```

Y pega tu `DATABASE_URL` de Neon (y opcionalmente tus credenciales de [AstronomyAPI](https://astronomyapi.com) para gráficos PNG reales cacheados en Neon):

```env
DATABASE_URL="postgresql://usuario:password@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require"
ADMIN_PASSWORD="tu-contrasena-admin"
ASTRONOMY_APP_ID="tu-app-id"
ASTRONOMY_APP_SECRET="tu-app-secret"
```

### 3. Instalar dependencias

```bash
npm install
```

## Desarrollo local

Para ejecutar tanto el frontend de Vite como las Vercel Serverless Functions (`/api`) juntos en local, usa **Vercel CLI**:

```bash
npm install -g vercel
vercel dev
```

> Si solo quieres previsualizar la interfaz del frontend sin backend ni base de datos, puedes ejecutar `npm run dev` (la app mostrará Turín y Cali por defecto).

## Despliegue en Vercel

1. Sube el repositorio a GitHub / GitLab / Bitbucket e impórtalo en [Vercel](https://vercel.com), o ejecuta `vercel --prod`.
2. Añade las variables de entorno `DATABASE_URL`, `ADMIN_PASSWORD` (para entrar a `/admin`), `ASTRONOMY_APP_ID` y `ASTRONOMY_APP_SECRET` en **Project Settings → Environment Variables**.
3. Despliega. `vercel.json` ya está configurado para servir el build de Vite y enrutar `/api/*` a las funciones serverless.
