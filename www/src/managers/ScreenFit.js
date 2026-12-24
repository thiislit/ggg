import { GAME_WIDTH, GAME_HEIGHT } from '../constants/game.js';

/**
 * Full screen on any phone.
 *
 * The game was designed at 720x1280 (16:9), but current phones are taller
 * (19.5:9, 20:9...). To avoid black bars, the width stays fixed at 720 and the height
 * is computed from the screen's real aspect ratio.
 *
 * The camera area (notch, island, punch-hole camera) is read from the "safe areas":
 * - Android app (Capacitor): CSS variables --safe-area-inset-* injected by SystemBars.
 * - iOS / browser: env(safe-area-inset-*) (requires viewport-fit=cover in index.html).
 */

/** Maximum height (21:9). Anything taller is letterboxed, so the design isn't distorted. */
export const MAX_GAME_HEIGHT = 1700;

/**
 * Game height for a `viewWidth` x `viewHeight` screen (in CSS pixels).
 * Never less than the original design (tablets and open foldables look as before).
 */
export function computeGameHeight(viewWidth, viewHeight) {
    if (!viewWidth || !viewHeight) return GAME_HEIGHT;
    const height = Math.round((GAME_WIDTH * viewHeight) / viewWidth);
    return Math.min(MAX_GAME_HEIGHT, Math.max(GAME_HEIGHT, height));
}

/** Reads an inset in CSS pixels: first the Capacitor variable, otherwise env(). */
function readInset(side, doc = globalThis.document) {
    if (!doc?.body) return 0;
    const fromVar = parseFloat(
        getComputedStyle(doc.documentElement).getPropertyValue(`--safe-area-inset-${side}`)
    );
    if (fromVar > 0) return fromVar;

    const probe = doc.createElement('div');
    probe.style.cssText = `position:fixed;visibility:hidden;pointer-events:none;height:env(safe-area-inset-${side}, 0px);`;
    doc.body.appendChild(probe);
    const value = probe.getBoundingClientRect().height;
    probe.remove();
    return value || 0;
}

/**
 * Safe areas in game units (those of the 720-wide canvas).
 * @param {number} viewWidth Visible width in CSS pixels
 * @returns {{ top: number, bottom: number }}
 */
export function getSafeInsets(viewWidth = globalThis.innerWidth) {
    const toGame = viewWidth ? GAME_WIDTH / viewWidth : 1;
    return {
        top: Math.round(readInset('top') * toGame),
        bottom: Math.round(readInset('bottom') * toGame),
    };
}

/**
 * Vertical position that respects the camera area: `y` if it is already below,
 * or just below the notch (+ `margin`) if it would be covered.
 * @param {{ game: { registry: { get: (key: string) => any } } }} scene
 */
export function belowSafeTop(scene, y, margin = 40) {
    const safeTop = scene.game.registry.get('safeTop') || 0;
    return Math.max(y, safeTop + margin);
}

/**
 * Same as `belowSafeTop` but for the bottom edge (iPhone home bar,
 * rounded corners): `y` if it is already above, or raised as needed.
 * @param {{ scale: { height: number }, game: { registry: { get: (key: string) => any } } }} scene
 */
export function aboveSafeBottom(scene, y, margin = 30) {
    const safeBottom = scene.game.registry.get('safeBottom') || 0;
    return Math.min(y, scene.scale.height - safeBottom - margin);
}
