import { GAME_WIDTH, GAME_HEIGHT } from '../constants/game.js';

/**
 * Pantalla completa en cualquier teléfono.
 *
 * El juego se diseñó a 720x1280 (16:9), pero los teléfonos actuales son más alargados
 * (19.5:9, 20:9...). Para no dejar franjas negras, el ancho queda fijo en 720 y el alto
 * se calcula según la proporción real de la pantalla.
 *
 * La zona de la cámara (notch, isla, cámara perforada) se lee de las "safe areas":
 * - App Android (Capacitor): variables CSS --safe-area-inset-* que inyecta SystemBars.
 * - iOS / navegador: env(safe-area-inset-*) (requiere viewport-fit=cover en index.html).
 */

/** Alto máximo (21:9). Más alargado que esto se ajusta con franjas, para no deformar el diseño. */
export const MAX_GAME_HEIGHT = 1700;

/**
 * Alto del juego para una pantalla de `viewWidth` x `viewHeight` (en píxeles CSS).
 * Nunca menos que el diseño original (tablets y plegables abiertos se ven como antes).
 */
export function computeGameHeight(viewWidth, viewHeight) {
    if (!viewWidth || !viewHeight) return GAME_HEIGHT;
    const height = Math.round((GAME_WIDTH * viewHeight) / viewWidth);
    return Math.min(MAX_GAME_HEIGHT, Math.max(GAME_HEIGHT, height));
}

/** Lee un inset en píxeles CSS: primero la variable de Capacitor y si no, env(). */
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
 * Zonas seguras en unidades del juego (las del canvas de 720 de ancho).
 * @param {number} viewWidth Ancho visible en píxeles CSS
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
 * Posición vertical que respeta la zona de la cámara: `y` si ya está por debajo,
 * o justo debajo del notch (+ `margin`) si quedaría tapado.
 * @param {{ game: { registry: { get: (key: string) => any } } }} scene
 */
export function belowSafeTop(scene, y, margin = 40) {
    const safeTop = scene.game.registry.get('safeTop') || 0;
    return Math.max(y, safeTop + margin);
}

/**
 * Igual que `belowSafeTop` pero para el borde inferior (barra de inicio del iPhone,
 * esquinas redondeadas): `y` si ya está por encima, o subido lo necesario.
 * @param {{ scale: { height: number }, game: { registry: { get: (key: string) => any } } }} scene
 */
export function aboveSafeBottom(scene, y, margin = 30) {
    const safeBottom = scene.game.registry.get('safeBottom') || 0;
    return Math.min(y, scene.scale.height - safeBottom - margin);
}
