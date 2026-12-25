/**
 * "Spaceship window" background: space slides to the left in layers (parallax).
 * Each layer is a pixel art texture that repeats horizontally without seams (TileSprite):
 * far layers move slowly and near ones fast, and everything sways a little as if the ship were floating.
 *
 * The phone works as a window: tilting it (or moving the pointer) shifts every layer
 * by its distance, far space more than the asteroids close to the glass, and changing
 * screen turns the ship a little. See WindowLook.js for the sensors.
 *
 * The textures are drawn in code at 1/4 resolution (PX = 4) with 16-bit style
 * ordered dithering. Later they can be swapped for AI-made images without touching the rest:
 * just load an image with the same texture key.
 */
import { isMotionReduced } from '../../managers/Motion.js';

const PX = 4; // each texture pixel takes 4×4 on screen
const TEX = 512; // texture side (power of 2: repeats without rescaling) = 2048 px on screen

/** Extra rows drawn above and below the screen, so looking up or down never shows an edge. */
const MARGIN = 30;
/** Texels the farthest layer shifts at full tilt, sideways and up/down (Y + bob <= MARGIN). */
const LOOK_X = 40;
const LOOK_Y = 24;
/** Texels the whole landscape slides on each screen change (a turn has no parallax). */
const PAN_STEP = 170;
/** How long a turn takes: it starts slow, speeds up and slows down again. */
export const TURN_MS = 2000;

/**
 * Layers from back to front. speed: screen px per second. bob: how much it sways (texels).
 * look: how much it follows the window view (1 = far away, small = close to the glass).
 * @type {{ key: string, speed: number, depth: number, bob: number, look: number, draw: Function }[]}
 */
const LAYERS = [
    { key: 'px_nebula', speed: 6, depth: -99, bob: 0.5, look: 1, draw: drawNebula },
    { key: 'px_far_stars', speed: 14, depth: -98, bob: 1, look: 0.8, draw: drawFarStars },
    { key: 'px_planets', speed: 30, depth: -97, bob: 1.5, look: 0.5, draw: drawPlanets },
    { key: 'px_asteroids', speed: 95, depth: -45, bob: 3, look: 0.18, draw: drawAsteroids },
];

/** Seeded random generator: the landscape always comes out the same. */
function seeded(seed) {
    let s = seed;
    return () => {
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** 4×4 Bayer matrix (ordered dithering, as on 16-bit consoles). */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const dither = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

/** @param {number} c */
const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

/** Pixel canvas that wraps horizontally (what leaves on one side enters on the other). */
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

/** Horizontal distance taking the wrap into account. */
const wrapDx = (x, bx, w) => {
    const d = Math.abs(x - bx);
    return Math.min(d, w - d);
};

// ---------------------------------------------------------------- layer 1: nebulas

function drawNebula(p, rand, visH) {
    const top = rgb(0x07041a);
    const bottom = rgb(0x170629);
    const tones = [
        [rgb(0x2a0b45), rgb(0x45125e), rgb(0x6a1f78)], // magenta
        [rgb(0x0b2a3e), rgb(0x124457), rgb(0x1d6470)], // teal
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
            // Waves with integer frequencies: they repeat exactly across the texture width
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

// ---------------------------------------------------------------- layer 2: far stars

const STAR_COLORS = [rgb(0xffffff), rgb(0xcfe0ff), rgb(0xffd6f2), rgb(0xfff1c2)];

function drawFarStars(p, rand, visH) {
    for (let i = 0; i < 170; i++) {
        const c = STAR_COLORS[Math.floor(rand() * STAR_COLORS.length)];
        p.set(rand() * p.w, rand() * visH, c, 90 + Math.floor(rand() * 140));
    }
}

// ---------------------------------------------------------------- layer 3: distant planets

const PLANETS = [
    // gas giant with a ring
    {
        tones: [0x2a1440, 0x5a2a6e, 0x9a4a8a, 0xe08ab0],
        ring: 0xc9a0dc,
        bands: true,
    },
    // ice planet
    { tones: [0x0c2240, 0x1d4f7a, 0x3e8fb8, 0xa8e4f0], bands: false },
    // reddish moon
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
                if (!front && (x - cx) ** 2 + (y - cy) ** 2 < r * r) continue; // hidden behind the planet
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
            // Light from the top left
            let light = Math.max(0, -0.55 * nx - 0.45 * ny + 0.7 * nz);
            if (look.bands) light += 0.13 * Math.sin(ny * 13 + Math.sin(nx * 3) * 1.4);
            const level = Math.max(0, Math.min(3, Math.floor(light * 3.3 + dither(dx, dy) - 0.3)));
            p.set(cx + dx, cy + dy, tones[level]);
        }
    }
    ringPart(true);
}

function drawPlanets(p, rand, visH) {
    // Medium stars (some with a cross-shaped twinkle)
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
    // Planets spread across the width, with lots of space between them
    const sizes = [26, 13, 8];
    PLANETS.forEach((look, i) => {
        const cx = (p.w / PLANETS.length) * (i + 0.3 + rand() * 0.4);
        const cy = visH * (0.18 + rand() * 0.6);
        drawPlanet(p, cx, cy, sizes[i], look);
    });
}

// ---------------------------------------------------------------- layer 4: near asteroids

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
    // Dust passing fast: small horizontal streaks that give a sense of speed
    for (let i = 0; i < 26; i++) {
        const x = rand() * p.w;
        const y = rand() * visH;
        const len = 4 + Math.floor(rand() * 10);
        for (let j = 0; j < len; j++) p.set(x + j, y, rgb(0xcfd8ff), 70 - j * 4);
    }
    // Few asteroids, spread out, so they don't cover the game
    const count = 6;
    for (let i = 0; i < count; i++) {
        const cx = (p.w / count) * (i + 0.2 + rand() * 0.6);
        const cy = visH * (0.05 + rand() * 0.9);
        drawAsteroid(p, cx, cy, 3 + rand() * 9, rand);
    }
}

// ---------------------------------------------------------------- assembly

function ensureLayerTexture(scene, layer, visH, seed) {
    if (scene.textures.exists(layer.key)) return;
    const pixels = new Pixels(TEX, TEX);
    layer.draw(pixels, seeded(seed), visH);
    const canvas = scene.textures.createCanvas(layer.key, TEX, TEX);
    canvas.getContext().putImageData(new ImageData(pixels.data, TEX, TEX), 0, 0);
    canvas.refresh();
}

/**
 * The voyage is a single one for the whole game: every screen that shows the background
 * reads the same distance travelled, so it does not jump when opening profile, options, etc.
 * speed: 1 = normal (the hyperspace jump drives it directly).
 * cruise: steady extra factor (e.g. faster during a decisive round).
 * pulses: short speed-ups or brakes, see pulseVoyage().
 * @type {{ distance: number, speed: number, last: number, cruise: number,
 *          pulses: { peak: number, start: number, ms: number }[] }}
 */
export const voyage = { distance: 0, speed: 1, last: 0, cruise: 1, pulses: [] };

/**
 * Where the window looks. x/y go from -1 to 1 (right/down positive) and ease toward
 * targetX/targetY, which WindowLook.js sets from the tilt or the pointer.
 * pan: accumulated turn of the ship on screen changes (texels). A turn goes from panFrom
 *      to panTarget in TURN_MS, starting at turnStart.
 *      It moves every layer the same, like turning your head.
 */
export const view = {
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    pan: 0,
    panFrom: 0,
    panTarget: 0,
    turnStart: 0,
};

/**
 * Smooth start and end (ease in-out) for t from 0 to 1.
 * @param {number} t
 */
export const easeInOut = (t) => {
    const k = Math.max(0, Math.min(1, t));
    return (1 - Math.cos(Math.PI * k)) / 2;
};

/**
 * Speed multiplier of the active pulses: each one rises and falls as half a sine wave
 * (peak > 1 speeds up, peak < 1 brakes, peak < 0 pushes the ship back). Pulses multiply each other.
 * @param {{ peak: number, start: number, ms: number }[]} pulses
 * @param {number} now ms
 */
export function pulseFactor(pulses, now) {
    let factor = 1;
    for (const pulse of pulses) {
        const t = (now - pulse.start) / pulse.ms;
        if (t > 0 && t < 1) factor *= 1 + (pulse.peak - 1) * Math.sin(Math.PI * t);
    }
    return factor;
}

/**
 * Short speed-up (peak > 1), brake (peak < 1) or push back (peak < 0). Skipped with LESS MOTION.
 * @param {number} peak speed multiplier at the middle of the pulse
 * @param {number} ms duration
 * @returns {boolean} false if skipped
 */
export function pulseVoyage(peak, ms, now = performance.now()) {
    if (isMotionReduced()) return false;
    voyage.pulses.push({ peak, start: now, ms });
    return true;
}

/** Steady speed factor (1 = normal). Kept at 1 with LESS MOTION. */
export function setCruise(factor) {
    voyage.cruise = isMotionReduced() ? 1 : factor;
}

/**
 * The ship turns a little toward the new screen and speeds up for a moment.
 * @param {number} direction 1 = to the right (going in), -1 = to the left (going back)
 * @returns {boolean} false if skipped (LESS MOTION)
 */
export function turnShip(direction) {
    if (isMotionReduced()) return false;
    // A new turn starts from wherever the previous one is
    view.panFrom = view.pan;
    view.panTarget += direction * PAN_STEP;
    view.turnStart = performance.now();
    pulseVoyage(4, 1800);
    return true;
}

/** Moves `value` toward `target` with a time constant of `tau` ms (frame-rate independent). */
export const ease = (value, target, dt, tau) =>
    value + (target - value) * (1 - Math.exp(-dt / tau));

/** Advances the voyage and the view once per frame, even if several scenes ask for it at once. */
function advanceVoyage(now) {
    if (now === voyage.last) return;
    const dt = voyage.last ? Math.min(100, now - voyage.last) : 0;
    voyage.last = now;
    voyage.distance += dt * voyage.speed * voyage.cruise * pulseFactor(voyage.pulses, now);
    if (voyage.pulses.length) {
        voyage.pulses = voyage.pulses.filter((pulse) => now - pulse.start < pulse.ms);
    }
    view.x = ease(view.x, view.targetX, dt, 160);
    view.y = ease(view.y, view.targetY, dt, 160);
    const turn = easeInOut((now - view.turnStart) / TURN_MS);
    view.pan = view.panFrom + (view.panTarget - view.panFrom) * turn;
}

/** Wraps a texel offset into [0, TEX), so the numbers never grow without limit. */
const wrapTex = (v) => ((v % TEX) + TEX) % TEX;

/** Nebula tint according to the theme chosen in options (purple = original colors). */
const THEME_TINTS = { bg_green: 0x9dffb0, bg_blue: 0x9cc8ff };
export const themeTint = (themeId) => THEME_TINTS[themeId] ?? 0xffffff;

/**
 * The space of a screen is opaque and fills it: whatever is drawn below (the shared
 * background, the menu under STATS, the match under OPTIONS) cannot be seen. Those scenes
 * stop being drawn while this one is open, which saves a lot of work on modest phones,
 * and come back when it closes. Done on the first frame, once the screen is on top.
 * @param {Phaser.Scene} scene
 * @returns {Phaser.Scene[]} the scenes hidden
 */
export function coverScenesBelow(scene) {
    const list = scene.game.scene.scenes;
    const index = list.indexOf(scene);
    const covered = list
        .slice(0, Math.max(0, index))
        .filter(
            (other) => other.sys.settings.visible && (other.sys.isActive() || other.sys.isPaused())
        );
    covered.forEach((other) => other.sys.setVisible(false));
    scene.events.once('shutdown', () => covered.forEach((other) => other.sys.setVisible(true)));
    return covered;
}

/**
 * Creates the moving background (in any scene: it goes below everything).
 * @param {Phaser.Scene} scene
 * @param {string} [themeId] color theme to tint the nebula
 */
export function createSpaceParallax(scene, themeId) {
    const { width, height } = scene.scale;
    const visH = Math.ceil(height / PX); // visible texture rows
    const sprites = LAYERS.map((layer, i) => {
        ensureLayerTexture(scene, layer, visH + 2 * MARGIN, 1234 + i * 977);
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
        // Sway: only toward positive values, so the texture edge never shows
        const sway = (Math.sin(now * 0.0007) + 1) / 2;
        sprites.forEach((sprite, i) => {
            const layer = LAYERS[i];
            const lookX = view.x * LOOK_X * layer.look + view.pan;
            sprite.tilePositionX = wrapTex((voyage.distance * layer.speed) / 1000 / PX + lookX);
            // Looking up shows what is above: the landscape moves down
            sprite.tilePositionY = MARGIN + sway * layer.bob - view.y * LOOK_Y * layer.look;
        });
    };
    onUpdate();
    scene.events.on('update', onUpdate);
    scene.events.once('shutdown', () => scene.events.off('update', onUpdate));
    // A screen with its own space covers everything below (the shared background has nothing below)
    if (scene.sys.settings.key !== 'BackgroundScene') {
        const cover = () => coverScenesBelow(scene);
        scene.events.once('update', cover);
        scene.events.once('shutdown', () => scene.events.off('update', cover));
    }
    return { sprites, setTheme };
}
