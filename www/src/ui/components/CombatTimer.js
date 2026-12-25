import { CONFIG } from '../../data/config.js';
import { LAYOUT } from '../../data/Layout.js';
import { PIXEL_SKIN, addPixelFrame, canUsePixelFrames } from './PixelFrame.js';
import { t } from '../../managers/I18n.js';
import { playSynth } from '../../managers/SynthSound.js';

/** 16-bit bar: blocks per side, from the PLAY button outward. */
const SEGMENTS = 10;
const BAR_HEIGHT = 28;
const BAR_PIXEL = 2;
/** Distance from the center where the bar starts (leaves the PLAY button free). */
const INNER_GAP = 70;
const WARNING_COLOR = 0xff0000;

/**
 * A 16-bit time bar: pixel window + blocks that switch off from the outside
 * toward the center. Mimics what CombatUI expects from the flat bar
 * (setVisible, alpha, setFillStyle...).
 */
class PixelTimeBar extends Phaser.GameObjects.Container {
    constructor(scene, x, y, length, direction) {
        super(scene, x, y);
        const frame = addPixelFrame(
            scene,
            PIXEL_SKIN.PANEL,
            (direction * length) / 2,
            0,
            length,
            BAR_HEIGHT,
            CONFIG.THEME.primary,
            BAR_PIXEL
        );
        const border = 4 * BAR_PIXEL;
        const gap = 4;
        const inner = length - border * 2;
        const segmentWidth = (inner - gap * (SEGMENTS - 1)) / SEGMENTS;
        /** Blocks ordered from the center (0) outward. */
        this.segments = Array.from({ length: SEGMENTS }, (_, i) => {
            const offset = border + segmentWidth / 2 + i * (segmentWidth + gap);
            return scene.add.rectangle(
                direction * offset,
                0,
                segmentWidth,
                BAR_HEIGHT - border * 2,
                CONFIG.THEME.primary
            );
        });
        this.add([frame, ...this.segments]);
        scene.add.existing(this);
    }

    setFillStyle(color) {
        this.segments.forEach((segment) => segment.setFillStyle(color));
        return this;
    }

    /** @param {number} fraction Remaining time (1 = full, 0 = empty) */
    setRemaining(fraction) {
        const visible = Math.ceil(fraction * SEGMENTS);
        this.segments.forEach((segment, i) => segment.setVisible(i < visible));
    }
}

/** Display and lifecycle of a round's time bars. */
export class CombatTimer {
    constructor(scene, elements) {
        this.scene = scene;
        this.elements = elements;
    }

    init(width, barY) {
        if (canUsePixelFrames(this.scene, PIXEL_SKIN.PANEL)) {
            this.initPixelBars(width, barY);
            return;
        }
        this.pixelBars = false;
        const barWidth = width * 0.4;
        const barHeight = 20;
        const centerX = width / 2;
        const centerY = barY - 40;
        const radius = 77;
        const drawPath = (graphics, isLeft) => {
            const top = barY - barHeight / 2;
            const bottom = barY + barHeight / 2;
            const deltaTop = Math.sqrt(radius ** 2 - (top - centerY) ** 2);
            const topAngle = Math.asin((top - centerY) / radius);
            const bottomAngle = Math.asin((bottom - centerY) / radius);
            const startX = isLeft ? centerX - barWidth - 20 : centerX + barWidth + 20;
            const arcTopX = isLeft ? centerX - deltaTop : centerX + deltaTop;
            graphics.beginPath().moveTo(startX, top).lineTo(arcTopX, top);
            if (isLeft)
                graphics.arc(
                    centerX,
                    centerY,
                    radius,
                    Math.PI - topAngle,
                    Math.PI - bottomAngle,
                    true
                );
            else graphics.arc(centerX, centerY, radius, topAngle, bottomAngle, false);
            graphics.lineTo(startX, bottom).closePath().fillPath().strokePath();
        };

        this.elements.barLeftBg = this.scene.add
            .graphics()
            .setDepth(100)
            .fillStyle(0x000000, 0.5)
            .lineStyle(2, CONFIG.THEME.primary, 0.5);
        drawPath(this.elements.barLeftBg, true);
        this.elements.barRightBg = this.scene.add
            .graphics()
            .setDepth(100)
            .fillStyle(0x000000, 0.5)
            .lineStyle(2, CONFIG.THEME.primary, 0.5);
        drawPath(this.elements.barRightBg, false);
        this.elements.maskLeft = this.scene.add.graphics().setVisible(false).fillStyle(0xffffff);
        this.elements.maskRight = this.scene.add.graphics().setVisible(false).fillStyle(0xffffff);
        drawPath(this.elements.maskLeft, true);
        drawPath(this.elements.maskRight, false);
        this.elements.timeBar1 = this.scene.add
            .rectangle(0, barY, barWidth, barHeight, CONFIG.THEME.primary)
            .setDepth(101);
        this.elements.timeBar2 = this.scene.add
            .rectangle(0, barY, barWidth, barHeight, CONFIG.THEME.primary)
            .setDepth(101);
        const style = {
            fontSize: '12px',
            fontFamily: CONFIG.FONTS.MAIN,
            fill: CONFIG.THEME.primaryStr,
        };
        this.elements.timeText1 = this.scene.add
            .text(LAYOUT.getColumnX(width, false), barY - 20, t('READY'), style)
            .setOrigin(0.5)
            .setDepth(102);
        this.elements.timeText2 = this.scene.add
            .text(LAYOUT.getColumnX(width, true), barY - 20, t('READY'), style)
            .setOrigin(0.5)
            .setDepth(102);
    }

    /** 16-bit version: two symmetric block bars (they need no masks). */
    initPixelBars(width, barY) {
        this.pixelBars = true;
        const centerX = width / 2;
        const length = width * 0.4 + 20 - INNER_GAP + 20;
        this.elements.timeBar1 = new PixelTimeBar(
            this.scene,
            centerX - INNER_GAP,
            barY,
            length,
            -1
        ).setDepth(101);
        this.elements.timeBar2 = new PixelTimeBar(
            this.scene,
            centerX + INNER_GAP,
            barY,
            length,
            1
        ).setDepth(101);
        const style = {
            fontSize: '14px',
            fontFamily: CONFIG.FONTS.MAIN,
            fill: CONFIG.THEME.primaryStr,
        };
        this.elements.timeText1 = this.scene.add
            .text(LAYOUT.getColumnX(width, false), barY - 30, t('READY'), style)
            .setOrigin(0.5)
            .setDepth(102);
        this.elements.timeText2 = this.scene.add
            .text(LAYOUT.getColumnX(width, true), barY - 30, t('READY'), style)
            .setOrigin(0.5)
            .setDepth(102);
        this.progress = { value: 0 };
    }

    updatePositions(isPlayerRight, width) {
        if (this.pixelBars) return; // symmetric: they don't change when switching sides
        const { timeBar1, timeBar2, maskLeft, maskRight } = this.elements;
        if (isPlayerRight) {
            timeBar1
                .setOrigin(0, 0.5)
                .setX(width * 0.5 + 20)
                .setMask(maskRight.createGeometryMask());
            timeBar2
                .setOrigin(1, 0.5)
                .setX(width * 0.5 - 20)
                .setMask(maskLeft.createGeometryMask());
        } else {
            timeBar1
                .setOrigin(1, 0.5)
                .setX(width * 0.5 - 20)
                .setMask(maskLeft.createGeometryMask());
            timeBar2
                .setOrigin(0, 0.5)
                .setX(width * 0.5 + 20)
                .setMask(maskRight.createGeometryMask());
        }
    }

    /** Tick on the last 3 seconds; the last one is higher. */
    countdownSound(remaining) {
        if (remaining === this.lastRemaining) return;
        this.lastRemaining = remaining;
        if (remaining >= 1 && remaining <= 3) {
            playSynth(this.scene, 'tick', { final: remaining === 1 });
        }
    }

    start(duration, onTimeout) {
        this.lastRemaining = null;
        if (this.pixelBars) {
            this.startPixel(duration, onTimeout);
            return;
        }
        this.scene.tweens.add({
            targets: [this.elements.timeBar1, this.elements.timeBar2],
            scaleX: 0,
            duration,
            onUpdate: (tween) => {
                const remaining = Math.ceil((1 - tween.progress) * 5);
                this.countdownSound(remaining);
                this.elements.timeText1.setText(`${remaining}s`);
                this.elements.timeText2.setText(`${remaining}s`);
                if (tween.progress > 0.7) {
                    this.elements.timeBar1.setFillStyle(0xff0000);
                    this.elements.timeBar2.setFillStyle(0xff0000);
                }
            },
            onComplete: onTimeout,
        });
    }

    startPixel(duration, onTimeout) {
        const bars = [this.elements.timeBar1, this.elements.timeBar2];
        this.progress.value = 0;
        bars.forEach((bar) => bar.setRemaining(1));
        this.scene.tweens.add({
            targets: this.progress,
            value: 1,
            duration,
            onUpdate: () => {
                const progress = this.progress.value;
                const remaining = Math.ceil((1 - progress) * 5);
                this.countdownSound(remaining);
                this.elements.timeText1.setText(`${remaining}s`);
                this.elements.timeText2.setText(`${remaining}s`);
                bars.forEach((bar) => {
                    bar.setRemaining(1 - progress);
                    if (progress > 0.7) bar.setFillStyle(WARNING_COLOR);
                });
            },
            onComplete: onTimeout,
        });
    }

    stop() {
        if (this.pixelBars) {
            this.scene.tweens.killTweensOf(this.progress);
            return;
        }
        this.scene.tweens.killTweensOf([this.elements.timeBar1, this.elements.timeBar2]);
    }
}
