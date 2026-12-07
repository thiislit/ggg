/**
 * Filtro "foto → retrato pixel art 16 bits" para el avatar del jugador.
 * (Mismo algoritmo que la página de prueba Prueba-Filtro-Pixel.html.)
 *
 * 1. Recorte cuadrado centrado.
 * 2. Reducción a N x N píxeles (cada píxel = promedio de un bloque de la foto).
 * 3. Saturación y contraste (colores más vivos, como los juegos de la época).
 * 4. Paleta de pocos colores elegidos con k-means (agrupar colores parecidos).
 * 5. Tramado opcional (patrón Bayer) y contorno oscuro opcional.
 * 6. Ampliación sin suavizar + fondo de cuadrícula como los avatares del juego.
 *
 * Todo ocurre en el teléfono: la foto no se sube a ningún sitio.
 * Las funciones 3–5 trabajan sobre { data, width, height } (como ImageData) y se prueban sin navegador.
 */

/** Estilos que puede elegir el jugador. */
export const PORTRAIT_STYLES = {
    RETRO: {
        label: 'RETRO',
        detail: 32,
        colors: 8,
        saturation: 1.4,
        contrast: 1.25,
        dither: false,
        outline: true,
    },
    SNES: {
        label: 'SNES',
        detail: 48,
        colors: 16,
        saturation: 1.2,
        contrast: 1.15,
        dither: false,
        outline: true,
    },
    HD: {
        label: 'HD',
        detail: 80,
        colors: 32,
        saturation: 1.05,
        contrast: 1.05,
        dither: true,
        outline: false,
    },
};
export const DEFAULT_PORTRAIT_STYLE = 'SNES';

/** Límites de los controles finos (ADJUST FILTER). */
export const PORTRAIT_LIMITS = {
    detail: { min: 24, max: 96, step: 8 },
    colors: { min: 4, max: 32, step: 2 },
    saturation: { min: 0, max: 2, step: 0.1 },
    contrast: { min: 0.5, max: 2, step: 0.1 },
};

/**
 * Ajustes del filtro a partir de un estilo (RETRO/SNES/HD) o de ajustes propios.
 * Valores fuera de rango se recortan (protege de datos guardados raros).
 * @param {string | object} styleOrSettings
 */
export function resolvePortraitSettings(styleOrSettings) {
    const base =
        typeof styleOrSettings === 'string'
            ? PORTRAIT_STYLES[styleOrSettings] || PORTRAIT_STYLES[DEFAULT_PORTRAIT_STYLE]
            : { ...PORTRAIT_STYLES[DEFAULT_PORTRAIT_STYLE], ...(styleOrSettings || {}) };
    const fit = (key) => {
        const { min, max, step } = PORTRAIT_LIMITS[key];
        const value = Number(base[key]);
        if (!Number.isFinite(value)) return PORTRAIT_STYLES[DEFAULT_PORTRAIT_STYLE][key];
        const stepped = Math.round(Math.round(value / step) * step * 100) / 100; // sin decimales raros
        return Math.min(max, Math.max(min, stepped));
    };
    return {
        detail: fit('detail'),
        colors: fit('colors'),
        saturation: fit('saturation'),
        contrast: fit('contrast'),
        dither: Boolean(base.dither),
        outline: Boolean(base.outline),
    };
}

/** Tamaño final del retrato (cabe en el marco de avatar). */
export const PORTRAIT_SIZE = 288;

const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
const weightedDistance = (r, g, b, p) =>
    (r - p[0]) ** 2 * 0.3 + (g - p[1]) ** 2 * 0.59 + (b - p[2]) ** 2 * 0.11;

/** Saturación y contraste (1 = sin cambio). Modifica `image` en el sitio. */
export function adjustColors(image, saturation = 1, contrast = 1) {
    const d = image.data;
    for (let i = 0; i < d.length; i += 4) {
        let r = d[i];
        let g = d[i + 1];
        let b = d[i + 2];
        const l = 0.299 * r + 0.587 * g + 0.114 * b;
        r = l + (r - l) * saturation;
        g = l + (g - l) * saturation;
        b = l + (b - l) * saturation;
        d[i] = clamp((r - 128) * contrast + 128);
        d[i + 1] = clamp((g - 128) * contrast + 128);
        d[i + 2] = clamp((b - 128) * contrast + 128);
    }
    return image;
}

/**
 * Elige `k` colores representativos (k-means con inicio k-means++ determinista:
 * la misma foto da siempre el mismo resultado). Devuelve [[r,g,b], ...] de oscuro a claro.
 */
export function buildPalette(image, k) {
    const d = image.data;
    const n = d.length / 4;
    const points = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
        points[i * 3] = d[i * 4];
        points[i * 3 + 1] = d[i * 4 + 1];
        points[i * 3 + 2] = d[i * 4 + 2];
    }
    const dist = (i, c) => weightedDistance(points[i * 3], points[i * 3 + 1], points[i * 3 + 2], c);

    const centers = [[points[0], points[1], points[2]]];
    const nearestDist = new Float32Array(n).fill(Infinity);
    while (centers.length < k) {
        const last = centers[centers.length - 1];
        let best = -1;
        let bestDist = -1;
        for (let i = 0; i < n; i++) {
            const dd = dist(i, last);
            if (dd < nearestDist[i]) nearestDist[i] = dd;
            if (nearestDist[i] > bestDist) {
                bestDist = nearestDist[i];
                best = i;
            }
        }
        if (bestDist <= 0) break; // la imagen tiene menos colores que k
        centers.push([points[best * 3], points[best * 3 + 1], points[best * 3 + 2]]);
    }

    for (let iter = 0; iter < 10; iter++) {
        const sums = centers.map(() => [0, 0, 0, 0]);
        for (let i = 0; i < n; i++) {
            let bestIndex = 0;
            let bestDist = Infinity;
            for (let c = 0; c < centers.length; c++) {
                const dd = dist(i, centers[c]);
                if (dd < bestDist) {
                    bestDist = dd;
                    bestIndex = c;
                }
            }
            const s = sums[bestIndex];
            s[0] += points[i * 3];
            s[1] += points[i * 3 + 1];
            s[2] += points[i * 3 + 2];
            s[3]++;
        }
        centers.forEach((c, i) => {
            const s = sums[i];
            if (s[3]) {
                c[0] = s[0] / s[3];
                c[1] = s[1] / s[3];
                c[2] = s[2] / s[3];
            }
        });
    }
    return centers
        .map((c) => c.map(Math.round))
        .sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));
}

export function nearestColor(r, g, b, palette) {
    let best = palette[0];
    let bestDist = Infinity;
    for (const color of palette) {
        const dd = weightedDistance(r, g, b, color);
        if (dd < bestDist) {
            bestDist = dd;
            best = color;
        }
    }
    return best;
}

/** Matriz de tramado ordenado 4x4 (Bayer), centrada en 0. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.5);

/** Pinta cada píxel con el color más cercano de la paleta (con tramado opcional). */
export function applyPalette(image, palette, dither = false) {
    const { data: d, width, height } = image;
    const spread = dither ? 48 : 0;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4;
            const t = BAYER[(y % 4) * 4 + (x % 4)] * spread;
            const c = nearestColor(d[i] + t, d[i + 1] + t, d[i + 2] + t, palette);
            d[i] = c[0];
            d[i + 1] = c[1];
            d[i + 2] = c[2];
            d[i + 3] = 255;
        }
    }
    return image;
}

/** Oscurece los píxeles que tocan una zona mucho más clara (contorno de pixel art). */
export function applyOutline(image, palette, threshold = 70) {
    const { data: d, width, height } = image;
    const lum = new Float32Array(width * height);
    for (let i = 0; i < lum.length; i++) {
        lum[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    }
    const marks = [];
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = y * width + x;
            let brightestNeighbour = lum[i];
            if (x > 0) brightestNeighbour = Math.max(brightestNeighbour, lum[i - 1]);
            if (x < width - 1) brightestNeighbour = Math.max(brightestNeighbour, lum[i + 1]);
            if (y > 0) brightestNeighbour = Math.max(brightestNeighbour, lum[i - width]);
            if (y < height - 1) brightestNeighbour = Math.max(brightestNeighbour, lum[i + width]);
            if (brightestNeighbour - lum[i] > threshold) marks.push(i);
        }
    }
    marks.forEach((i) => {
        const c = nearestColor(d[i * 4] * 0.55, d[i * 4 + 1] * 0.55, d[i * 4 + 2] * 0.55, palette);
        d[i * 4] = c[0];
        d[i * 4 + 1] = c[1];
        d[i * 4 + 2] = c[2];
    });
    return image;
}

/** Pasos 3–5 sobre una imagen ya reducida a N x N. */
export function pixelateImage(image, style) {
    adjustColors(image, style.saturation, style.contrast);
    const palette = buildPalette(image, style.colors);
    applyPalette(image, palette, style.dither);
    if (style.outline) applyOutline(image, palette);
    return { image, palette };
}

// ---------- Parte de navegador (canvas) ----------

const makeCanvas = (size) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    return canvas;
};

/** Recorte cuadrado centrado de una imagen (máx. 1024 px). */
export function cropSquare(img) {
    const side = Math.min(img.width, img.height);
    const canvas = makeCanvas(Math.min(side, 1024));
    canvas
        .getContext('2d')
        .drawImage(
            img,
            (img.width - side) / 2,
            (img.height - side) / 2,
            side,
            side,
            0,
            0,
            canvas.width,
            canvas.height
        );
    return canvas;
}

/** Reduce a N x N por pasos de mitad (mejor promedio que de golpe). */
function downscale(source, n) {
    let current = source;
    while (current.width / 2 > n) {
        const half = makeCanvas(Math.max(n, Math.floor(current.width / 2)));
        const ctx = half.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(current, 0, 0, half.width, half.height);
        current = half;
    }
    const out = makeCanvas(n);
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(current, 0, 0, n, n);
    return ctx.getImageData(0, 0, n, n);
}

/**
 * Foto (ya recortada en cuadrado) → retrato pixel art listo para el juego (canvas).
 * @param {HTMLCanvasElement} square
 * @param {string | object} styleKey RETRO | SNES | HD, o ajustes propios { detail, colors, saturation, contrast, dither, outline }
 * @returns {HTMLCanvasElement}
 */
export function renderPortraitCanvas(square, styleKey = DEFAULT_PORTRAIT_STYLE) {
    const style = resolvePortraitSettings(styleKey);
    const { image } = pixelateImage(downscale(square, style.detail), style);

    const small = makeCanvas(style.detail);
    small.getContext('2d').putImageData(image, 0, 0);

    // Fondo de cuadrícula gris, como los retratos del juego
    const out = makeCanvas(PORTRAIT_SIZE);
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#3a3a3a';
    ctx.fillRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
    ctx.strokeStyle = '#4c4c4c';
    ctx.lineWidth = 2;
    for (let v = 0; v <= PORTRAIT_SIZE; v += 18) {
        ctx.beginPath();
        ctx.moveTo(v, 0);
        ctx.lineTo(v, PORTRAIT_SIZE);
        ctx.moveTo(0, v);
        ctx.lineTo(PORTRAIT_SIZE, v);
        ctx.stroke();
    }
    const pad = 18;
    ctx.drawImage(small, pad, pad, PORTRAIT_SIZE - pad * 2, PORTRAIT_SIZE - pad * 2);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 6;
    ctx.strokeRect(pad, pad, PORTRAIT_SIZE - pad * 2, PORTRAIT_SIZE - pad * 2);
    return out;
}

/** Igual que renderPortraitCanvas pero en PNG (data URL), para guardarlo. */
export function renderPortrait(square, styleKey = DEFAULT_PORTRAIT_STYLE) {
    return renderPortraitCanvas(square, styleKey).toDataURL('image/png');
}

/** Carga una imagen (data URL o URL de objeto). */
export function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('No se pudo leer la foto'));
        img.src = src;
    });
}
