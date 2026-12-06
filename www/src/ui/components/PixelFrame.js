import { ASSET_KEYS } from '../../constants/AssetKeys.js';

/**
 * Marcos 16 bits (botones y paneles) a partir de las plantillas de www/assets/ui.
 *
 * Cada plantilla es un PNG gris de 16x16 que se estira en 9 partes (nine-slice):
 * las esquinas de 4 px no se deforman y el resto se estira. Se dibuja con
 * "píxeles grandes" (`pixel`) para que se vea pixel art, y se pinta con el color
 * del tema (tinte).
 *
 * El nine-slice de Phaser solo existe con WebGL (lo normal en móviles). Si no está
 * disponible, `addPixelFrame` devuelve null y quien lo llama dibuja el diseño antiguo.
 */

export const PIXEL_SKIN = {
    BUTTON: ASSET_KEYS.IMAGES.UI_BUTTON,
    BUTTON_DOWN: ASSET_KEYS.IMAGES.UI_BUTTON_DOWN,
    PANEL: ASSET_KEYS.IMAGES.UI_PANEL,
};

/** Tamaño de las esquinas de la plantilla, en píxeles de la imagen. */
const SLICE = 4;
/** Tamaño de cada píxel de la plantilla en pantalla (unidades del juego). */
export const DEFAULT_PIXEL = 4;

/** @param {Phaser.Scene} scene */
export function canUsePixelFrames(scene, key = PIXEL_SKIN.BUTTON) {
    return Boolean(
        typeof Phaser !== 'undefined' &&
        scene?.sys?.renderer?.type === Phaser.WEBGL &&
        typeof scene.add?.nineslice === 'function' &&
        scene.textures?.exists(key)
    );
}

/**
 * Crea un marco 16 bits centrado en (x, y).
 * @param {Phaser.Scene} scene
 * @param {string} key Plantilla (PIXEL_SKIN.*)
 * @param {number} x
 * @param {number} y
 * @param {number} width Ancho final en unidades del juego
 * @param {number} height Alto final en unidades del juego
 * @param {number} tint Color (0xRRGGBB)
 * @param {number} [pixel] Tamaño de cada píxel de la plantilla
 * @returns {Phaser.GameObjects.NineSlice | null}
 */
export function addPixelFrame(scene, key, x, y, width, height, tint, pixel = DEFAULT_PIXEL) {
    if (!canUsePixelFrames(scene, key)) return null;
    const minSize = SLICE * 2;
    const frame = scene.add.nineslice(
        x,
        y,
        key,
        undefined,
        Math.max(minSize, Math.round(width / pixel)),
        Math.max(minSize, Math.round(height / pixel)),
        SLICE,
        SLICE,
        SLICE,
        SLICE
    );
    frame.setScale(pixel);
    frame.setTint(tint);
    return frame;
}

/** Grosor del borde de un panel (para dejar margen al texto de dentro). */
export function panelBorder(pixel = DEFAULT_PIXEL) {
    return SLICE * pixel;
}

/** Texto negro sobre botones claros y blanco (con sombra) sobre botones oscuros. */
export function labelStyleFor(color) {
    const r = (color >> 16) & 255;
    const g = (color >> 8) & 255;
    const b = color & 255;
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
    return luminance < 110 ? { fill: '#ffffff', shadow: true } : { fill: '#000000', shadow: false };
}
