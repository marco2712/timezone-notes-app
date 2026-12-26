import React, { memo, useEffect, useRef, useState } from 'react';

const TEXTURE_URL = '/moon-texture.jpg';

// Caché compartida en memoria para las tablas precalculadas de la esfera lunar
const sphereCache = new Map();
let loadedTextureImage = null;
let textureStatus = 'idle'; // 'idle' | 'loading' | 'loaded' | 'error'
const textureListeners = new Set();

function loadMoonTextureOnce() {
  if (typeof window === 'undefined' || textureStatus !== 'idle') return;
  textureStatus = 'loading';
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    loadedTextureImage = img;
    textureStatus = 'loaded';
    sphereCache.clear();
    textureListeners.forEach((cb) => cb());
  };
  img.onerror = () => {
    textureStatus = 'error';
  };
  img.src = TEXTURE_URL;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Textura lunar procedural de respaldo instantáneo mientras carga /moon-texture.jpg
function drawProceduralMoonAlbedo(ctx, size) {
  const half = size / 2;
  const baseGrad = ctx.createRadialGradient(half * 0.9, half * 0.85, size * 0.05, half, half, half);
  baseGrad.addColorStop(0, '#DCDAD2');
  baseGrad.addColorStop(0.65, '#C9C6BC');
  baseGrad.addColorStop(1, '#AEABA0');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Mares lunares aproximados (Oceanus Procellarum, Imbrium, Serenitatis, Tranquillitatis, Crisium)
  const maria = [
    [0.32, 0.44, 0.24, 0.28, 0.32],
    [0.42, 0.31, 0.16, 0.14, 0.28],
    [0.57, 0.34, 0.12, 0.11, 0.26],
    [0.64, 0.48, 0.14, 0.12, 0.3],
    [0.78, 0.42, 0.07, 0.08, 0.28],
    [0.44, 0.62, 0.14, 0.11, 0.22],
    [0.68, 0.63, 0.1, 0.09, 0.22],
  ];
  for (const [cx, cy, rx, ry, alpha] of maria) {
    const g = ctx.createRadialGradient(
      cx * size,
      cy * size,
      0,
      cx * size,
      cy * size,
      Math.max(rx, ry) * size
    );
    g.addColorStop(0, `rgba(72, 74, 80, ${alpha})`);
    g.addColorStop(0.65, `rgba(88, 90, 96, ${alpha * 0.55})`);
    g.addColorStop(1, 'rgba(88, 90, 96, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx * size, cy * size, rx * size, ry * size, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cráter Tycho brillante en el hemisferio sur
  const tychoGrad = ctx.createRadialGradient(
    0.45 * size,
    0.79 * size,
    0,
    0.45 * size,
    0.79 * size,
    0.14 * size
  );
  tychoGrad.addColorStop(0, 'rgba(248, 246, 238, 0.5)');
  tychoGrad.addColorStop(0.25, 'rgba(235, 233, 224, 0.18)');
  tychoGrad.addColorStop(1, 'rgba(235, 233, 224, 0)');
  ctx.fillStyle = tychoGrad;
  ctx.fillRect(0, 0, size, size);
}

/**
 * Precalcula normales esféricas, albedo de la textura real y gradiente de micro-relieve
 * para renderizar cualquier fase lunar en ~1ms.
 */
function getSphereBuffers(size) {
  const key = `${size}:${loadedTextureImage ? 'tex' : 'proc'}`;
  if (sphereCache.has(key)) {
    return sphereCache.get(key);
  }

  const offscreen = document.createElement('canvas');
  offscreen.width = size;
  offscreen.height = size;
  const octx = offscreen.getContext('2d', { willReadFrequently: true });

  if (loadedTextureImage) {
    // Leve zoom de 1.015 para que el borde circular real de la foto llene el radio exacto sin halo negro
    const pad = size * 0.008;
    octx.drawImage(loadedTextureImage, -pad, -pad, size + pad * 2, size + pad * 2);
  } else {
    drawProceduralMoonAlbedo(octx, size);
  }

  const srcData = octx.getImageData(0, 0, size, size).data;
  const total = size * size;
  const rArr = new Uint8Array(total);
  const gArr = new Uint8Array(total);
  const bArr = new Uint8Array(total);
  const lumArr = new Float32Array(total);
  const nxArr = new Float32Array(total);
  const nyArr = new Float32Array(total);
  const nzArr = new Float32Array(total);
  const alphaArr = new Uint8Array(total);
  const gradXArr = new Float32Array(total);

  const half = size * 0.5;
  const radius = half - 1.2;
  const invRadius = 1 / radius;

  for (let y = 0; y < size; y++) {
    const dy = (y + 0.5 - half) * invRadius;
    const rowOff = y * size;
    for (let x = 0; x < size; x++) {
      const idx = rowOff + x;
      const dx = (x + 0.5 - half) * invRadius;
      const r2 = dx * dx + dy * dy;

      if (r2 >= 1.03) {
        alphaArr[idx] = 0;
        continue;
      }

      const dist = Math.sqrt(r2);
      // Borde circular con antialiasing suave de ~1.5 px
      const aaWidth = 1.5 * invRadius;
      const edgeAlpha = 1 - smoothstep(1 - aaWidth, 1 + aaWidth * 0.35, dist);
      alphaArr[idx] = Math.round(edgeAlpha * 255);

      const clampedR2 = Math.min(0.9999, r2);
      const nz = Math.sqrt(1 - clampedR2);
      nxArr[idx] = dx;
      nyArr[idx] = dy;
      nzArr[idx] = nz;

      const p4 = idx * 4;
      const r = srcData[p4];
      const g = srcData[p4 + 1];
      const b = srcData[p4 + 2];
      rArr[idx] = r;
      gArr[idx] = g;
      bArr[idx] = b;
      lumArr[idx] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    }
  }

  // Gradiente horizontal de luminancia para resaltar cráteres y montañas en el terminador
  for (let y = 1; y < size - 1; y++) {
    const rowOff = y * size;
    for (let x = 1; x < size - 1; x++) {
      const idx = rowOff + x;
      if (alphaArr[idx] === 0) continue;
      gradXArr[idx] = (lumArr[idx + 1] - lumArr[idx - 1]) * 0.5;
    }
  }

  const buffers = {
    size,
    rArr,
    gArr,
    bArr,
    nxArr,
    nyArr,
    nzArr,
    alphaArr,
    gradXArr,
  };
  sphereCache.set(key, buffers);
  return buffers;
}

function renderMoonToCanvas(canvas, phase, resolution) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const buf = getSphereBuffers(resolution);
  const { size, rArr, gArr, bArr, nxArr, nzArr, alphaArr, gradXArr } = buf;

  if (canvas.width !== size || canvas.height !== size) {
    canvas.width = size;
    canvas.height = size;
  }

  const imgData = ctx.createImageData(size, size);
  const out = imgData.data;

  // Dirección solar esférica en vista north-up:
  // phase=0 (nueva) -> Lz=-1; phase=0.25 (cuarto creciente) -> Lx=+1 (derecha);
  // phase=0.5 (llena) -> Lz=+1; phase=0.75 (cuarto menguante) -> Lx=-1 (izquierda)
  const angle = phase * Math.PI * 2;
  const Lx = Math.sin(angle);
  const Lz = -Math.cos(angle);

  // Fracción iluminada (0..1) para modular la luz cenicienta (earthshine)
  const illumination = (1 - Math.cos(angle)) * 0.5;
  // La luz cenicienta es ligeramente más visible en crecientes finas (Tierra llena desde la Luna)
  const earthshine = 0.058 + 0.042 * (1 - illumination);
  const bumpStrength = resolution >= 120 ? 0.34 : 0.14;

  const total = size * size;
  for (let idx = 0; idx < total; idx++) {
    const alpha = alphaArr[idx];
    if (alpha === 0) continue;

    const nx = nxArr[idx];
    const nz = nzArr[idx];
    const ndotlRaw = nx * Lx + nz * Lz;

    // Micro-relieve de cráteres concentrado cerca del terminador (luz rasante)
    const bandArg = ndotlRaw * 4.2;
    const terminatorBand = Math.exp(-(bandArg * bandArg));
    const ndotl = ndotlRaw + gradXArr[idx] * Lx * bumpStrength * (0.25 + 0.75 * terminatorBand);

    // Transición penumbra realista en el terminador lunar
    const penumbra = smoothstep(-0.055, 0.07, ndotl);

    // Fotometría lunar estilo Lommel-Seeliger (regolito poroso retroreflectante, no esfera plástica)
    let sunlit = 0;
    if (ndotl > 0) {
      const ls = (ndotl / (ndotl + 0.44 * nz + 0.001)) * 1.44;
      const limb = 0.88 + 0.12 * Math.pow(nz, 0.35);
      sunlit = Math.min(1.18, ls * limb);
    }

    const litWeight = penumbra * sunlit;
    const darkWeight = (1 - penumbra) * earthshine;

    const baseR = rArr[idx];
    const baseG = gArr[idx];
    const baseB = bArr[idx];

    // Temperatura natural: plata marfil bajo el sol + pizarra azulada suave en sombra
    const r = baseR * (litWeight * 1.04 + darkWeight * 0.76) + (1 - penumbra) * 5;
    const g = baseG * (litWeight * 1.02 + darkWeight * 0.86) + (1 - penumbra) * 7;
    const b = baseB * (litWeight * 0.97 + darkWeight * 1.08) + (1 - penumbra) * 14;

    const p4 = idx * 4;
    out[p4] = r > 255 ? 255 : r < 0 ? 0 : r;
    out[p4 + 1] = g > 255 ? 255 : g < 0 ? 0 : g;
    out[p4 + 2] = b > 255 ? 255 : b < 0 ? 0 : b;
    out[p4 + 3] = alpha;
  }

  ctx.putImageData(imgData, 0, 0);
}

function RealisticMoonBase({
  phase = 0.5,
  orientation = 'north-up',
  resolution = 220,
  ariaLabel = 'Moon phase',
  className = '',
}) {
  const canvasRef = useRef(null);
  const [textureRev, setTextureRev] = useState(() => (textureStatus === 'loaded' ? 1 : 0));

  useEffect(() => {
    loadMoonTextureOnce();
    if (textureStatus === 'loaded') {
      setTextureRev(1);
      return undefined;
    }
    const onLoad = () => setTextureRev((v) => v + 1);
    textureListeners.add(onLoad);
    return () => {
      textureListeners.delete(onLoad);
    };
  }, []);

  useEffect(() => {
    if (!canvasRef.current) return;
    renderMoonToCanvas(canvasRef.current, phase, resolution);
  }, [phase, resolution, textureRev]);

  const isSouthUp = orientation === 'south-up';

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={ariaLabel}
      className={`w-full h-full block select-none ${isSouthUp ? 'rotate-180' : ''} ${className}`}
    />
  );
}

export const RealisticMoon = memo(RealisticMoonBase);
export default RealisticMoon;
