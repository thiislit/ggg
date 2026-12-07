import { CONFIG } from '../../data/config.js';

/** Tamaños de texto con nombre (fuente pixel). En teléfono, menos de 10 px no se lee. */
export const TEXT_SIZES = {
    TITLE: '28px',
    HEADING: '18px',
    BODY: '14px',
    LABEL: '12px',
    SMALL: '10px',
    TINY: '9px',
};

/**
 * Texto con la fuente pixel del juego, centrado por defecto.
 * @param {Phaser.Scene} scene
 * @param {number} x
 * @param {number} y
 * @param {string} text
 * @param {{
 *   size?: keyof typeof TEXT_SIZES | string,
 *   color?: string,
 *   align?: string,
 *   originX?: number,
 *   originY?: number,
 *   lineSpacing?: number,
 *   wordWrap?: number,
 * }} [options] size: nombre (TITLE, BODY...) o tamaño en px ('16px')
 */
export function pixelText(scene, x, y, text, options = {}) {
    const {
        size = 'BODY',
        color = CONFIG.THEME.PRIMARY_STR,
        align = 'center',
        originX = 0.5,
        originY = 0.5,
        lineSpacing = 8,
        wordWrap,
    } = options;
    return scene.add
        .text(x, y, text, {
            fontFamily: CONFIG.FONTS.MAIN,
            fontSize: TEXT_SIZES[size] || size,
            color,
            align,
            lineSpacing,
            ...(wordWrap ? { wordWrap: { width: wordWrap } } : {}),
        })
        .setOrigin(originX, originY);
}
