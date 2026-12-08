/**
 * Fondo "ventana de nave": el espacio se desliza hacia la izquierda en capas (parallax).
 * Cada capa es una textura pixel art que se repite en horizontal sin costura (TileSprite):
 * las lejanas van lentas y las cercanas rápidas, y todo se mece un poco como si la nave flotara.
 *
 * Las texturas se dibujan en código a 1/4 de resolución (PX = 4) con tramado (dithering)
 * estilo 16 bits. Más adelante se pueden cambiar por imágenes hechas con IA sin tocar el resto:
 * basta con cargar una imagen con la misma clave de textura.
 */
const PX = 4; // cada píxel de la textura ocupa 4×4 en pantalla
const TEX = 512; // lado de la textura (potencia de 2: se repite sin reescalar) = 2048 px en pantalla

/**
 * Capas de atrás hacia delante. speed: px de pantalla por segundo. bob: cuánto se mece (texels).
 * @type {{ key: string, speed: number, depth: number, bob: number, draw: Function }[]}
 */
const LAYERS = [
    { key: 'px_nebula', speed: 6, depth: -99, bob: 0.5, draw: drawNebula },
    { key: 'px_far_stars', speed: 14, depth: -98, bob: 1, draw: drawFarStars },
    { key: 'px_planets', speed: 30, depth: -97, bob: 1.5, draw: drawPlanets },
    { key: 'px_asteroids', speed: 95, depth: -45, bob: 3, draw: drawAsteroids },
];

/** Generador aleatorio con semilla: el paisaje sale siempre igual. */
function seeded(seed) {
    let s = seed;
    return () => {
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Matriz de Bayer 4×4 (tramado ordenado, como en las consolas de 16 bits). */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const dither = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

/** @param {number} c */
const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

/** Lienzo de píxeles que da la vuelta en horizontal (lo que sale por un lado entra por el otro). */
class Pixels {
    constructor(w, h) {
        this.w = w;
        this.h = h;
        this.data = new Uint8ClampedArray(w * h * 4);
    }

    set(x, y, c, a = 255) {
        const yy = Math.round(y);
        if (yy < 0 || yy >= this.h) return;
        const xx = ((Math.round(x) % this.w) + this.w) % this.w;
        const i = (yy * this.w + xx) * 4;
        this.data[i] = c[0];
        this.data[i + 1] = c[1];
        this.data[i + 2] = c[2];
        this.data[i + 3] = a;
    }
}

/** Distancia horizontal teniendo en cuenta la vuelta. */
const wrapDx = (x, bx, w) => {
    const d = Math.abs(x - bx);
    return Math.min(d, w - d);
};

// ---------------------------------------------------------------- capa 1: nebulosas

function drawNebula(p, rand, visH) {
    const top = rgb(0x07041a);
    const bottom = rgb(0x170629);
    const tones = [
        [rgb(0x2a0b45), rgb(0x45125e), rgb(0x6a1f78)], // magenta
        [rgb(0x0b2a3e), rgb(0x124457), rgb(0x1d6470)], // turquesa
    ];
    const blobs = [];
    for (let i = 0; i < 10; i++) {
        blobs.push({
            x: rand() * p.w,
            y: visH * (0.08 + rand() * 0.84),
            rx: 40 + rand() * 80,
            ry: 18 + rand() * 40,
            kind: i % 3 === 0 ? 1 : 0,
            s: 0.55 + rand() * 0.5,
        });
    }
    const TAU = Math.PI * 2;
    for (let y = 0; y < p.h; y++) {
        const k = Math.min(1, y / visH);
        const base = top.map((v, i) => Math.round(v + (bottom[i] - v) * k));
        for (let x = 0; x < p.w; x++) {
            // Ondas con frecuencias enteras: se repiten justo en el ancho de la textura
            const ripple =
                1 +
                0.18 * Math.sin((TAU * 3 * x) / p.w + y * 0.07) +
                0.12 * Math.sin((TAU * 7 * x) / p.w - y * 0.13);
            const amount = [0, 0];
            for (const b of blobs) {
                const dx = wrapDx(x, b.x, p.w) / b.rx;
                const dy = (y - b.y) / b.ry;
                amount[b.kind] += b.s * Math.exp(-(dx * dx + dy * dy) * 1.5);
            }
            const kind = amount[0] >= amount[1] ? 0 : 1;
            const level = Math.min(3, Math.floor(amount[kind] * ripple * 3 + dither(x, y)));
            p.set(x, y, level === 0 ? base : tones[kind][level - 1]);
        }
    }
}

// ---------------------------------------------------------------- capa 2: estrellas lejanas

const STAR_COLORS = [rgb(0xffffff), rgb(0xcfe0ff), rgb(0xffd6f2), rgb(0xfff1c2)];

function drawFarStars(p, rand, visH) {
    for (let i = 0; i < 170; i++) {
        const c = STAR_COLORS[Math.floor(rand() * STAR_COLORS.length)];
        p.set(rand() * p.w, rand() * visH, c, 90 + Math.floor(rand() * 140));
    }
}

// ---------------------------------------------------------------- capa 3: planetas lejanos

const PLANETS = [
    // gigante gaseoso con anillo
    {
        tones: [0x2a1440, 0x5a2a6e, 0x9a4a8a, 0xe08ab0],
        ring: 0xc9a0dc,
        bands: true,
    },
    // planeta helado
    { tones: [0x0c2240, 0x1d4f7a, 0x3e8fb8, 0xa8e4f0], bands: false },
    // luna rojiza
    { tones: [0x2a0f12, 0x5e2224, 0x9a4632, 0xd8865a], bands: false },
];

function drawPlanet(p, cx, cy, r, look) {
    const tones = look.tones.map(rgb);
    const ring = look.ring ? rgb(look.ring) : null;
    const ringPart = (front) => {
        if (!ring) return;
        const rx = r * 1.9;
        const ry = r * 0.42;
        for (let a = 0; a < Math.PI * 2; a += 0.6 / rx) {
            const sy = Math.sin(a);
            if (front !== sy > 0) continue;
            const x = cx + Math.cos(a) * rx;
            for (let t = 0; t < 2; t++) {
                const y = cy + sy * (ry - t);
                if (!front && (x - cx) ** 2 + (y - cy) ** 2 < r * r) continue; // tapado
                p.set(x, y, ring, t === 0 ? 255 : 150);
            }
        }
    };
    ringPart(false);
    for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
            const d2 = dx * dx + dy * dy;
            if (d2 > r * r) continue;
            const nx = dx / r;
            const ny = dy / r;
            const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
            // Luz desde arriba a la izquierda
            let light = Math.max(0, -0.55 * nx - 0.45 * ny + 0.7 * nz);
            if (look.bands) light += 0.13 * Math.sin(ny * 13 + Math.sin(nx * 3) * 1.4);
            const level = Math.max(0, Math.min(3, Math.floor(light * 3.3 + dither(dx, dy) - 0.3)));
            p.set(cx + dx, cy + dy, tones[level]);
        }
    }
    ringPart(true);
}

function drawPlanets(p, rand, visH) {
    // Estrellas medianas (algunas con destello en cruz)
    for (let i = 0; i < 45; i++) {
        const c = STAR_COLORS[Math.floor(rand() * STAR_COLORS.length)];
        const x = rand() * p.w;
        const y = rand() * visH;
        p.set(x, y, c);
        if (rand() < 0.3) {
            [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
            ].forEach(([ox, oy]) => p.set(x + ox, y + oy, c, 120));
        }
    }
    // Planetas repartidos por el ancho, con mucho espacio entre ellos
    const sizes = [26, 13, 8];
    PLANETS.forEach((look, i) => {
        const cx = (p.w / PLANETS.length) * (i + 0.3 + rand() * 0.4);
        const cy = visH * (0.18 + rand() * 0.6);
        drawPlanet(p, cx, cy, sizes[i], look);
    });
}

// ---------------------------------------------------------------- capa 4: asteroides cercanos

const ROCK = [0x221a2e, 0x41354f, 0x675a75, 0x9a8aa6].map(rgb);

function drawAsteroid(p, cx, cy, r, rand) {
    const a1 = rand() * 6;
    const a2 = rand() * 6;
    const radius = (ang) => r * (1 + 0.22 * Math.sin(3 * ang + a1) + 0.12 * Math.sin(5 * ang + a2));
    const craters = [];
    for (let i = 0; i < Math.floor(r / 4); i++) {
        craters.push({ x: (rand() - 0.5) * r, y: (rand() - 0.5) * r, r: 1 + rand() * r * 0.2 });
    }
    const R = Math.ceil(r * 1.4);
    for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
            const dist = Math.hypot(dx, dy);
            const edge = radius(Math.atan2(dy, dx));
            if (dist > edge) continue;
            const nx = dx / edge;
            const ny = dy / edge;
            const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
            let light = Math.max(0, -0.6 * nx - 0.5 * ny + 0.6 * nz);
            if (craters.some((c) => (dx - c.x) ** 2 + (dy - c.y) ** 2 < c.r * c.r)) light -= 0.35;
            const level = Math.max(0, Math.min(3, Math.floor(light * 3.4 + dither(dx, dy) - 0.2)));
            p.set(cx + dx, cy + dy, dist > edge - 1 ? ROCK[0] : ROCK[level]);
        }
    }
}

function drawAsteroids(p, rand, visH) {
    // Polvo que pasa rápido: rayitas horizontales que dan sensación de velocidad
    for (let i = 0; i < 26; i++) {
        const x = rand() * p.w;
        const y = rand() * visH;
        const len = 4 + Math.floor(rand() * 10);
        for (let j = 0; j < len; j++) p.set(x + j, y, rgb(0xcfd8ff), 70 - j * 4);
    }
    // Pocos asteroides, separados, que no tapen el juego
    const count = 6;
    for (let i = 0; i < count; i++) {
        const cx = (p.w / count) * (i + 0.2 + rand() * 0.6);
        const cy = visH * (0.05 + rand() * 0.9);
        drawAsteroid(p, cx, cy, 3 + rand() * 9, rand);
    }
}

// ---------------------------------------------------------------- montaje

function ensureLayerTexture(scene, layer, visH, seed) {
    if (scene.textures.exists(layer.key)) return;
    const pixels = new Pixels(TEX, TEX);
    layer.draw(pixels, seeded(seed), visH);
    const canvas = scene.textures.createCanvas(layer.key, TEX, TEX);
    canvas.getContext().putImageData(new ImageData(pixels.data, TEX, TEX), 0, 0);
    canvas.refresh();
}

/**
 * El viaje es uno solo para todo el juego: todas las pantallas que muestran el fondo
 * leen la misma distancia recorrida, así no salta al abrir perfil, opciones, etc.
 * speed: 1 = normal (se puede cambiar para acelerar, frenar o "saltar al hiperespacio").
 */
export const voyage = { distance: 0, speed: 1, last: 0 };

/** Avanza el viaje una vez por fotograma, aunque lo pidan varias escenas a la vez. */
function advanceVoyage(now) {
    if (voyage.last) voyage.distance += Math.min(100, now - voyage.last) * voyage.speed;
    voyage.last = now;
}

/** Tinte de la nebulosa según el tema elegido en opciones (morado = colores originales). */
const THEME_TINTS = { bg_green: 0x9dffb0, bg_blue: 0x9cc8ff };
export const themeTint = (themeId) => THEME_TINTS[themeId] ?? 0xffffff;

/**
 * Crea el fondo en movimiento (en cualquier escena: va por debajo de todo).
 * @param {Phaser.Scene} scene
 * @param {string} [themeId] tema de color para teñir la nebulosa
 */
export function createSpaceParallax(scene, themeId) {
    const { width, height } = scene.scale;
    const visH = Math.ceil(height / PX); // filas visibles de la textura
    const sprites = LAYERS.map((layer, i) => {
        ensureLayerTexture(scene, layer, visH, 1234 + i * 977);
        return scene.add
            .tileSprite(0, 0, Math.ceil(width / PX), visH, layer.key)
            .setOrigin(0)
            .setScale(PX)
            .setDepth(layer.depth);
    });
    const setTheme = (id) => sprites[0].setTint(themeTint(id));
    setTheme(themeId);

    const onUpdate = () => {
        const now = performance.now();
        advanceVoyage(now);
        // Mecerse: solo hacia valores positivos, así nunca asoma el borde de la textura
        const sway = (Math.sin(now * 0.0007) + 1) / 2;
        sprites.forEach((sprite, i) => {
            sprite.tilePositionX = ((voyage.distance * LAYERS[i].speed) / 1000 / PX) % TEX;
            sprite.tilePositionY = sway * LAYERS[i].bob;
        });
    };
    onUpdate();
    scene.events.on('update', onUpdate);
    scene.events.once('shutdown', () => scene.events.off('update', onUpdate));
    return { sprites, setTheme };
}
