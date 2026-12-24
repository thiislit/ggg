import { ASSET_KEYS } from '../../constants/AssetKeys.js';

/**
 * 16-bit frames (buttons and panels) from the templates in www/assets/ui.
 *
 * Each template is a 16x16 gray PNG stretched in 9 parts (nine-slice):
 * the 4 px corners do not deform and the rest stretches. It is drawn with
 * "big pixels" (`pixel`) so it looks like pixel art, and painted with the
 * theme color (tint).
 *
 * Phaser's nine-slice only exists with WebGL (the norm on phones). If it is not
 * available, `addPixelFrame` returns null and the caller draws the old design.
 */

// (|| {}: some tests replace ASSET_KEYS with a minimal version without IMAGES)
const IMAGES = ASSET_KEYS.IMAGES || /** @type {typeof ASSET_KEYS.IMAGES} */ ({});

export const PIXEL_SKIN = {
    BUTTON: IMAGES.UI_BUTTON,
    BUTTON_DOWN: IMAGES.UI_BUTTON_DOWN,
    PANEL: IMAGES.UI_PANEL,
    /** Screen frame (transparent center) */
    BORDER: IMAGES.UI_BORDER,
    /** Filled 24x24 circle (PLAY / NEXT button) */
    ROUND: IMAGES.UI_ROUND,
    /** 24x24 ring with a transparent center (rock, paper, scissors, emojis) */
    RING: IMAGES.UI_RING,
};

/** Template corner size, in image pixels. */
const SLICE = 4;
/** Corners of the rounded screen frame (80x80 template, radius 34). */
export const BORDER_SLICE = 38;
/** Size of each template pixel on screen (game units). */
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
 * Creates a 16-bit frame centered at (x, y).
 * @param {Phaser.Scene} scene
 * @param {string} key Plantilla (PIXEL_SKIN.*)
 * @param {number} x
 * @param {number} y
 * @param {number} width Final width in game units
 * @param {number} height Final height in game units
 * @param {number} tint Color (0xRRGGBB)
 * @param {number} [pixel] Size of each template pixel
 * @param {number} [slice] Size of the fixed corners, in template pixels
 * @returns {Phaser.GameObjects.NineSlice | null}
 */
export function addPixelFrame(
    scene,
    key,
    x,
    y,
    width,
    height,
    tint,
    pixel = DEFAULT_PIXEL,
    slice = SLICE
) {
    if (!canUsePixelFrames(scene, key)) return null;
    const minSize = slice * 2;
    const frame = scene.add.nineslice(
        x,
        y,
        key,
        undefined,
        Math.max(minSize, Math.round(width / pixel)),
        Math.max(minSize, Math.round(height / pixel)),
        slice,
        slice,
        slice,
        slice
    );
    frame.setScale(pixel);
    frame.setTint(tint);
    return frame;
}

/**
 * Template that does NOT stretch (the circles): it is enlarged a whole number of times
 * so the pixels stay square.
 * @returns {Phaser.GameObjects.Image | null}
 */
export function addPixelImage(scene, key, x, y, pixel, tint) {
    if (!canUsePixelFrames(scene, key)) return null;
    return scene.add.image(x, y, key).setScale(pixel).setTint(tint);
}

/** Colors a piece that can be a 16-bit image (tint) or a flat shape (fill). */
export function paintPiece(piece, color) {
    if (!piece) return;
    if (typeof piece.setFillStyle === 'function') piece.setFillStyle(color);
    else piece.setTint?.(color);
}

/** Border thickness of a panel (to leave margin for the text inside). */
export function panelBorder(pixel = DEFAULT_PIXEL) {
    return SLICE * pixel;
}

/** Black text on light buttons and white (with shadow) on dark buttons. */
export function labelStyleFor(color) {
    const r = (color >> 16) & 255;
    const g = (color >> 8) & 255;
    const b = color & 255;
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
    return luminance < 110 ? { fill: '#ffffff', shadow: true } : { fill: '#000000', shadow: false };
}

/**
 * Shrinks a text if it does not fit in `maxWidth` (e.g. translations longer than English).
 * @returns {any} the same text (chainable)
 */
export function fitText(text, maxWidth) {
    if (!text?.setScale) return text;
    text.setScale(1);
    if (text.width > maxWidth) text.setScale(maxWidth / text.width);
    return text;
}
