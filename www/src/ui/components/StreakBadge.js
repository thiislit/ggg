import { CONFIG } from '../../data/config.js';
import { PIXEL_SKIN, addPixelFrame } from './PixelFrame.js';
import { sparkBurst } from './ClashEffect.js';
import { streakTier } from '../../managers/RoundStreak.js';
import { t } from '../../managers/I18n.js';
import { playSynth } from '../../managers/SynthSound.js';

const BADGE_DEPTH = 1550;
const W = 132;
const H = 96;

/** Color of each streak level (1 = theme, 2 = gold, 3 = gold + fire). */
function tierColor(tier) {
    return tier >= 2 ? CONFIG.PALETTE.GOLD : CONFIG.THEME.primary;
}

/**
 * Streak badge in the center of the combat: "STREAK / x3 / ON FIRE!".
 * Appears from 2 rounds won in a row, bigger and golden as it rises.
 * If a streak of 2 or more is lost, the badge breaks and falls.
 */
export class StreakBadge {
    constructor(scene) {
        this.scene = scene;
        this.container = null;
    }

    /**
     * @param {number} x
     * @param {number} y
     * @param {{ value: number, broken: number }} streak
     * @param {number} delay ms after the clash
     */
    show(x, y, { value, broken }, delay = 0) {
        this.hide();
        const tier = streakTier(value);
        if (tier > 0)
            this.pending = this.scene.time.delayedCall(delay, () => this.pop(x, y, value, tier));
        else if (broken >= 2)
            this.pending = this.scene.time.delayedCall(delay, () => this.shatter(x, y, broken));
    }

    build(x, y, top, big, bottom, color, colorStr) {
        const font = CONFIG.FONTS.MAIN;
        const frame =
            addPixelFrame(this.scene, PIXEL_SKIN.PANEL, 0, 0, W, H, color, 3) ||
            this.scene.add.rectangle(0, 0, W, H, 0x000000, 0.85).setStrokeStyle(4, color);
        const parts = [
            frame,
            this.scene.add
                .text(0, -30, top, { fontFamily: font, fontSize: '10px', color: colorStr })
                .setOrigin(0.5),
            this.scene.add
                .text(0, 2, big, { fontFamily: font, fontSize: '30px', color: '#ffffff' })
                .setOrigin(0.5),
        ];
        if (bottom) {
            parts.push(
                this.scene.add
                    .text(0, 33, bottom, { fontFamily: font, fontSize: '9px', color: colorStr })
                    .setOrigin(0.5)
            );
        }
        this.container = this.scene.add.container(x, y, parts).setDepth(BADGE_DEPTH);
        return this.container;
    }

    pop(x, y, value, tier) {
        playSynth(this.scene, 'streak', { level: value });
        const color = tierColor(tier);
        const colorStr = tier >= 2 ? CONFIG.PALETTE.GOLD_STR : CONFIG.THEME.primaryStr;
        const word = tier === 3 ? t('STREAK_UNSTOPPABLE') : tier === 2 ? t('STREAK_FIRE') : '';
        const badge = this.build(x, y, t('STREAK'), `x${value}`, word, color, colorStr);

        badge.setScale(0).setAngle(-12);
        this.scene.tweens.add({
            targets: badge,
            scale: 1 + 0.08 * tier,
            angle: 0,
            duration: 320,
            ease: 'Back.easeOut',
        });
        if (tier >= 2) {
            sparkBurst(this.scene, x, y, CONFIG.PALETTE.GOLD_STR, tier === 3 ? 40 : 22);
            // Continuous pulse while it lasts
            this.scene.tweens.add({
                targets: badge,
                scale: 1.12 + 0.08 * tier,
                duration: 360,
                delay: 320,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut',
            });
        }
        if (tier === 3)
            this.scene.cameras.main.zoomTo(1.04, 120, 'Sine.easeOut', true, (_c, p) => {
                if (p === 1) this.scene.cameras.main.zoomTo(1, 220);
            });
    }

    shatter(x, y, broken) {
        const badge = this.build(
            x,
            y,
            t('STREAK_LOST'),
            `x${broken}`,
            '',
            CONFIG.PALETTE.OFF_DARK,
            CONFIG.PALETTE.MUTED_STR
        );
        this.scene.tweens.add({
            targets: badge,
            y: y + 120,
            angle: 25,
            alpha: 0,
            duration: 900,
            delay: 350,
            ease: 'Cubic.easeIn',
            onComplete: () => this.hide(),
        });
    }

    hide() {
        if (this.pending) this.pending.remove(false);
        this.pending = null;
        if (!this.container) return;
        this.scene.tweens.killTweensOf(this.container);
        this.container.destroy();
        this.container = null;
    }
}
