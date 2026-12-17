
Actúa como un desarrollador Full-Stack Senior. Construye una aplicación web minimalista de una sola pantalla para que dos personas en distintas ciudades puedan ver la hora actual de ambos y dejarse pequeñas notas.

### 1. Stack Tecnológico y Arquitectura

- **Frontend:** React (con Vite) + Tailwind CSS + Lucide React (para iconos).
- **Backend:** Node.js usando Vercel Serverless Functions dentro de la carpeta `/api` (NO uses Socket.io ni servidores persistentes, ya que se desplegará en Vercel).
- **Base de datos:** PostgreSQL en **Neon**, conectada mediante el driver oficial `@neondatabase/serverless`.
- **Despliegue:** Configurado para desplegar directamente en **Vercel** (incluye `vercel.json` si es necesario para el enrutamiento del frontend y `/api`).

### 2. Base de Datos (Neon PostgreSQL)

Crea un archivo `db/schema.sql` con el SQL listo para ejecutar en Neon y usa una conexión centralizada en `api/_db.js` leyendo `process.env.DATABASE_URL`.

Tablas necesarias:

1. `board_config`: guarda la configuración actual de las dos ciudades (una fila por defecto con `id = 1` para que funcione de inmediato sin login complejo).

   - `id` (INT PRIMARY KEY DEFAULT 1)
   - `person_a_name` (TEXT, ej. 'Persona A')
   - `city_a_name` (TEXT, ej. 'Turín, IT')
   - `city_a_tz` (TEXT IANA, ej. 'Europe/Rome')
   - `person_b_name` (TEXT, ej. 'Persona B')
   - `city_b_name` (TEXT, ej. 'Cali, CO')
   - `city_b_tz` (TEXT IANA, ej. 'America/Bogota')
   - `updated_at` (TIMESTAMPTZ DEFAULT NOW())
2. `notes`: guarda las notas dejadas por ambas personas.

   - `id` (SERIAL PRIMARY KEY)
   - `author_name` (TEXT NOT NULL)
   - `content` (VARCHAR(280) NOT NULL)
   - `created_at` (TIMESTAMPTZ DEFAULT NOW())

Incluye en `db/schema.sql` un `INSERT` inicial para `board_config` (con `ON CONFLICT DO NOTHING`) y una nota de bienvenida.

### 3. API Endpoints (Node.js en `/api`)

- `GET /api/board`: devuelve la configuración actual de `board_config` y la última nota de `notes` (más las últimas 5 notas opcionales si se quiere ver un mini historial discreto).
- `PUT /api/board`: actualiza la ciudad y zona horaria IANA de cualquiera de los dos lados (`city_a` o `city_b`) y opcionalmente el nombre.
- `POST /api/notes`: valida que `content` no esté vacío (máx. 280 caracteres), inserta una nueva nota en Neon y devuelve la nota creada.

Maneja correctamente los errores HTTP, headers JSON y validación básica de inputs.

### 4. Interfaz y Experiencia de Usuario (UI/UX)

Estética editorial minimalista, cálida y serena: fondo blanco roto (`#F8F7F4`), tarjetas blancas con bordes sutiles (`#E7E5E0`), tipografía limpia (Inter / Plus Jakarta Sans) y números tabulares (`tabular-nums`) para los relojes. Totalmente responsivo.

Componentes en una sola pantalla centrada:

1. **Cabecera sutil:** título discreto arriba sin barras de navegación pesadas.
2. **Tarjeta principal de relojes y conexión:**
   - Dos lados simétricos: Ciudad A (izquierda) y Ciudad B (derecha).
   - Cada lado tiene:
     * Un selector de ciudad interactivo (dropdown con buscador y una lista curada de al menos 30 ciudades principales del mundo con su zona horaria IANA). Al cambiar la ciudad, se guarda automáticamente en Neon vía `PUT /api/board`.
     * Reloj en vivo en tipografía grande usando `Intl.DateTimeFormat` en el cliente (actualizado cada segundo, nunca usando desfases UTC fijos para respetar el horario de verano).
     * Fecha corta e indicador visual de día/noche (icono de sol o luna con acento cálido ámbar para el día y azul índigo suave para la noche).
   - **Conexión central:** una línea horizontal discontinua (`dashed`) con puntos en los extremos y un icono minimalista de un avión en el centro, acompañado de una etiqueta discreta con la diferencia horaria exacta calculada dinámicamente (ej. `+6 h` o `-6 h`).
3. **Caja de nota (debajo de los relojes):**
   - Parte superior: muestra la última nota dejada (estilo tarjeta suave con el mensaje, quién la escribió y hace cuánto / a qué hora en la zona horaria local).
   - Parte inferior: campo de texto corto con selector rápido de quién escribe (Persona A o Persona B, guardado en `localStorage` para comodidad), contador de caracteres (máx. 280) y botón de envío con icono de avión de papel.
   - **Sincronización:** implementa un polling ligero cada 15 segundos (y al volver el foco a la ventana) contra `GET /api/board` para ver nuevas notas o cambios de ciudad sin recargar la página.

### 5. Entregables

- Estructura completa del proyecto (`package.json`, configuración de Vite y Tailwind, `/src`, `/api`, `db/schema.sql`, `.env.example`, `vercel.json`).
- Script de desarrollo local documentado en el `README.md` (usando `vercel dev` para probar frontend y funciones `/api` juntos en local).


### Actualización de Marca, Fondos SVG y Buscador Abierto de Ciudades

1. **Identidad:**
   - El nombre de la aplicación es **"Bajo la misma luna"**. Úsalo en el `<title>` del HTML y en la cabecera minimalista, acompañado de una pequeña luna creciente en SVG.

2. **Fondos SVG por ciudad (`src/components/CitySkyline.jsx`):**
   - Crea un componente que reciba el nombre de la ciudad y renderice una ilustración SVG vectorial minimalista (líneas finas o silueta plana monocromática, baja opacidad 10%-15%, posicionada como fondo en la parte inferior de cada lado de la tarjeta sin afectar la legibilidad del reloj):
     * **Cali (Colombia):** silueta reconocible con los Farallones de Cali de fondo, la Iglesia La Ermita, el monumento a Cristo Rey y la Torre de Cali.
     * **Turín / Torino (Italia):** silueta reconocible con los Alpes de fondo y la Mole Antonelliana como elemento central, junto a tejados históricos.
     * **Fallback genérico (cualquier otra ciudad):** una silueta limpia y abstracta de un horizonte urbano suave con colinas/nubes tenues para mantener la coherencia visual cuando se elija cualquier otra ciudad.
   - Haz que el color del SVG se adapte sutilmente al estado día/noche de esa ciudad (tonos cálidos suaves de día, azul noche/pizarra de noche).

3. **Buscador abierto a cualquier ciudad del mundo (API):**
   - Reemplaza la lista fija de ciudades por un buscador con autocompletado (con debounce de 300ms) conectado a **Open-Meteo Geocoding API**:
     `GET https://geocoding-api.open-meteo.com/v1/search?name={query}&count=6&language=es&format=json`
   - Al seleccionar un resultado, extrae `name`, `country_code` (o `country`) y el campo `timezone` (zona horaria IANA) y guárdalo en Neon vía `PUT /api/board`.
   - Mantén **Turín, IT (`Europe/Rome`)** y **Cali, CO (`America/Bogota`)** como los valores iniciales por defecto en `db/schema.sql`.