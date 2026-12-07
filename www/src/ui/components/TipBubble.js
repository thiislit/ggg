import { CONFIG } from '../../data/config.js';
import { PIXEL_SKIN, addPixelFrame } from './PixelFrame.js';
import { Onboarding } from '../../managers/Onboarding.js';
import { t } from '../../managers/I18n.js';

/** Por encima de todo (botones = 10–2000, avisos de voz = 2600). */
const TIP_DEPTH = 2800;
const PADDING = 22;

/**
 * Consejo de primera vez: ventana 16 bits con flecha que parpadea señalando algo.
 * Se cierra al tocar en cualquier sitio y no vuelve a salir (Onboarding).
 * Texto en la fuente pixel: sin emojis.
 *
 * @param {Phaser.Scene} scene
 * @param {{ id: string, x: number, y: number, text: string, arrow?: 'up' | 'down' | null }} options
 *   (x, y) = centro de la ventana; la flecha sale por arriba o por abajo.
 * @returns {Phaser.GameObjects.Container | null} null si ya se vio
 */
export function showTip(scene, { id, x, y, text, arrow = null }) {
    if (!Onboarding.shouldShowTip(id)) return null;
    const { width } = scene.scale;

    const label = scene.add
        .text(0, -8, text, {
            fontFamily: CONFIG.FONTS.MAIN,
            fontSize: '13px',
            color: '#ffffff',
            align: 'center',
            lineSpacing: 8,
        })
        .setOrigin(0.5);
    const close = scene.add
        .text(0, label.height / 2 + 10, t('TAP_TO_CLOSE'), {
            fontFamily: CONFIG.FONTS.MAIN,
            fontSize: '9px',
            color: CONFIG.PALETTE.SUBTLE_STR,
        })
        .setOrigin(0.5);
    const w = Math.min(width - 32, label.width + PADDING * 2);
    const h = label.height + PADDING * 2 + 18;
    const frame =
        addPixelFrame(scene, PIXEL_SKIN.PANEL, 0, 0, w, h, CONFIG.THEME.primary, 3) ||
        scene.add.rectangle(0, 0, w, h, 0x000000, 0.9).setStrokeStyle(4, CONFIG.THEME.primary);

    const children = [frame, label, close];
    if (arrow) {
        const pointer = scene.add
            .text(0, arrow === 'up' ? -h / 2 - 16 : h / 2 + 16, arrow === 'up' ? '▲' : '▼', {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '22px',
                color: CONFIG.THEME.primaryStr,
            })
            .setOrigin(0.5);
        scene.tweens.add({
            targets: pointer,
            y: pointer.y + (arrow === 'up' ? -8 : 8),
            duration: 380,
            yoyo: true,
            repeat: -1,
        });
        children.push(pointer);
    }

    // Que no se salga de la pantalla por los lados
    const clampedX = Math.min(width - w / 2 - 8, Math.max(w / 2 + 8, x));
    const tip = scene.add.container(clampedX, y, children).setDepth(TIP_DEPTH).setScale(0);
    scene.tweens.add({ targets: tip, scale: 1, duration: 250, ease: 'Back.easeOut' });

    // Cerrar al tocar en cualquier sitio (tras un instante, para que el mismo toque no lo cierre)
    const dismiss = () => {
        scene.input.off('pointerdown', dismiss);
        Onboarding.markTipSeen(id);
        if (!tip.active) return;
        scene.tweens.add({
            targets: tip,
            scale: 0,
            duration: 150,
            onComplete: () => tip.destroy(),
        });
    };
    scene.time.delayedCall(400, () => tip.active && scene.input.on('pointerdown', dismiss));
    tip.once('destroy', () => scene.input?.off('pointerdown', dismiss));
    return tip;
}
