# Guía de Integración de Fases Lunares en Aplicación Web

Esta guía documenta las opciones y la arquitectura recomendada para mostrar gráficamente las fases de la luna en una aplicación construida con **React**, **Node.js**, desplegada en **Vercel** y conectada a **Neon (PostgreSQL)**.

---

## 1. Opciones de APIs y Librerías

### A. APIs que devuelven gráficos listos para usar
* **AstronomyAPI (Endpoint Studio):** Genera una URL con la imagen de la luna en formato `PNG` o `SVG` según la fecha y las coordenadas geográficas, ajustando automáticamente la orientación según el hemisferio. Permite personalizar estilos (`default`, `sketch`, `shaded`) y colores.
* **API de Fases Lunares de Wdisseny:** Devuelve código `SVG` con el gráfico de la luna iluminada para cada día del mes.

### B. APIs de datos numéricos (para renderizado propio)
* **US Navy Astronomical Applications API:** Gratuita y sin clave de acceso; devuelve el porcentaje de iluminación y la fase exacta.
* **Moon API:** Devuelve en formato JSON el nombre de la fase, el porcentaje iluminado y los días restantes para la próxima luna llena o nueva.

### C. Alternativa 100% gratuita sin APIs externas
* **Librería `suncalc` (`npm install suncalc`):** Calcula matemáticamente la fracción iluminada (`0.0` a `1.0`) y el ángulo para cualquier fecha directamente en JavaScript/Node.js, permitiendo dibujar la sombra lunar en un componente SVG propio con costo cero y sin límites de peticiones.

---

## 2. Arquitectura Recomendada (React + Node.js + Vercel + Neon)

1. **Backend (Vercel Serverless Function / Node.js):** Realiza la petición a AstronomyAPI ocultando las credenciales (`ASTRONOMY_APP_ID` y `ASTRONOMY_APP_SECRET`) en las variables de entorno de Vercel.
2. **Caché en Neon (PostgreSQL):** Dado que la fase lunar de un día y ubicación específicos no cambia, se almacena la URL generada en Neon. Las consultas posteriores para esa misma fecha leen directamente desde la base de datos sin consumir cuota de la API.
3. **Frontend (React):** Consume el endpoint propio en Vercel y renderiza la imagen resultante.

---

## 3. Implementación de Código

### Backend: Endpoint Serverless en Vercel (`/api/moon-phase.js`)

```javascript
export default async function handler(req, res) {
  const { date, lat, lon } = req.query; // Ej: date="2026-12-24", lat=40.41, lon=-3.70

  // 1. Consultar primero en Neon si ya existe un registro para `date`, `lat` y `lon`.
  // Si existe, devolver la URL almacenada y finalizar la ejecución.

  // 2. Si no existe en caché, solicitar la imagen a AstronomyAPI:
  const authString = Buffer.from(
    `${process.env.ASTRONOMY_APP_ID}:${process.env.ASTRONOMY_APP_SECRET}`
  ).toString('base64');

  try {
    const response = await fetch('https://api.astronomyapi.com/api/v2/studio/moon-phase', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authString}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        format: 'png', // También soporta 'svg'
        style: {
          moonStyle: 'default', // Opciones: 'default', 'sketch', 'shaded'
          backgroundStyle: 'solid',
          backgroundColor: '#000000',
          headingColor: '#ffffff',
          textColor: '#ffffff',
        },
        observer: {
          latitude: parseFloat(lat),
          longitude: parseFloat(lon),
          date: date,
        },
        view: {
          type: 'portrait-simple', // Muestra solo la luna limpia, sin textos extra
          orientation: 'south-up', // Ajustar según hemisferio si es necesario
        },
      }),
    });

    const data = await response.json();
    const imageUrl = data.data.imageUrl;

    // 3. Guardar `imageUrl` en Neon asociado a la fecha y coordenadas antes de responder

    return res.status(200).json({ imageUrl });
  } catch (error) {
    return res.status(500).json({ error: 'Error al generar la fase lunar' });
  }
}
```

### Frontend: Componente en React (`MoonPhaseViewer.jsx`)

```jsx
import { useState, useEffect } from 'react';

export function MoonPhaseViewer({ date, lat = 40.4168, lon = -3.7038 }) {
  const [moonImage, setMoonImage] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchMoon() {
      setLoading(true);
      const res = await fetch(`/api/moon-phase?date=${date}&lat=${lat}&lon=${lon}`);
      const data = await res.json();
      setMoonImage(data.imageUrl);
      setLoading(false);
    }
    fetchMoon();
  }, [date, lat, lon]);

  if (loading) return <p>Cargando fase lunar...</p>;

  return (
    <div>
      {moonImage && (
        <img 
          src={moonImage} 
          alt={`Fase lunar del ${date}`} 
          style={{ width: '200px', borderRadius: '50%' }} 
        />
      )}
    </div>
  );
}
```
