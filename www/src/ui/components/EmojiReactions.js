import { CONFIG } from '../../data/config.js';
import { LAYOUT } from '../../data/Layout.js';
import { PIXEL_SKIN, addPixelImage, paintPiece } from './PixelFrame.js';

/** 16-bit ring of the big container (24 px x 8 = 192, like the radius-95 circle). */
const DISPLAY_RING_PIXEL = 8;
/** Radius of the big ring's inner hole. */
const DISPLAY_HOLE_RADIUS = 68;
/** Ring of each emoji in the bar (24 px x 2 = 48, like the radius-24 circle). */
const SLOT_RING_PIXEL = 2;

/**
 * Colors the border of an emoji container: the 16-bit ring if it has one,
 * or the flat circle's stroke.
 */
export function paintDisplayBorder(display, color) {
    if (display?.ring) display.ring.setTint(color);
    else display?.list?.[0]?.setStrokeStyle(4, color);
}

export const REACTION_EMOJIS = ['😂', '😡', '😎', '👍', '💀'];

/**
 * Circular container to show a big emoji (move or reaction).
 * Used by both the rival's container and yours, so they are identical.
 */
export function createEmojiDisplay(
    scene,
    x,
    y,
    {
        placeholder = '?',
        strokeColor = CONFIG.THEME.primary,
        textColor = CONFIG.THEME.primaryStr,
    } = {}
) {
    const radius = LAYOUT.ONLINE.DISPLAY_RADIUS;
    const container = scene.add.container(x, y).setDepth(500);
    // 16-bit ring on top (transparent center); the circle stays as the hole's fill
    const ring = addPixelImage(scene, PIXEL_SKIN.RING, 0, 0, DISPLAY_RING_PIXEL, strokeColor);
    const background = scene.add.circle(0, 0, ring ? DISPLAY_HOLE_RADIUS : radius, 0x000000, 0.45);
    if (!ring) background.setStrokeStyle(4, strokeColor);
    const icon = scene.add
        .text(0, 0, placeholder, {
            fontFamily: CONFIG.FONTS.MAIN,
            fontSize: '80px',
            fill: textColor,
            padding: { x: 16, y: 16 },
        })
        .setOrigin(0.5);
    // Order matters: list[0] = background and list[1] = emoji (other pieces use them)
    container.add([background, icon, ring].filter(Boolean));
    container.ring = ring;
    return container;
}

/**
 * Player communication panel in Online Versus (bottom part):
 * a container where your emojis show and, below, the bar to choose them.
 * With `showInDisplay` the rival's emojis are also painted in their container.
 */
export class EmojiReactions {
    /**
     * @param {Phaser.Scene} scene
     * @param {{ emojis?: string[], cooldownMs?: number, holdMs?: number, onSend?: (emoji: string) => void }} [options]
     */
    constructor(
        scene,
        { emojis = REACTION_EMOJIS, cooldownMs = 2000, holdMs = 2500, onSend = () => {} } = {}
    ) {
        this.scene = scene;
        this.emojis = emojis;
        this.cooldownMs = cooldownMs;
        this.holdMs = holdMs;
        this.onSend = onSend;
        this.panel = null;
        this.display = null;
        this.slots = [];
        this.onCooldown = false;
        this.cooldownTimer = null;
        this.displayTimers = new Map();
    }

    /** Creates the panel in column `x`: container at `displayY` and bar at `barY`. */
    create(x, displayY, barY) {
        const { SLOT_RADIUS, SPACING } = LAYOUT.EMOJI_BAR;
        this.panel = this.scene.add.container(x, 0).setDepth(600);
        this.display = createEmojiDisplay(this.scene, 0, displayY, { placeholder: '💬' });

        const firstX = -((this.emojis.length - 1) * SPACING) / 2;
        this.slots = this.emojis.map((emoji, index) => {
            const slot = this.scene.add.container(firstX + index * SPACING, barY);
            const ring = addPixelImage(
                this.scene,
                PIXEL_SKIN.RING,
                0,
                0,
                SLOT_RING_PIXEL,
                CONFIG.THEME.primary
            );
            const background =
                ring ||
                this.scene.add
                    .circle(0, 0, SLOT_RADIUS, 0x000000, 0.5)
                    .setStrokeStyle(2, CONFIG.THEME.primary, 0.8);
            const icon = this.scene.add
                .text(0, 0, emoji, { fontSize: '26px', padding: { x: 6, y: 6 } })
                .setOrigin(0.5);
            slot.add([background, icon]);
            background.setInteractive({ useHandCursor: true });
            background.on('pointerdown', () => this.send(index));
            return slot;
        });

        this.panel.add([this.display, ...this.slots]);
        return this.panel;
    }

    /** Sends emoji `index` and shows it in your container. Returns false if on cooldown. */
    send(index) {
        const emoji = this.emojis[index];
        if (this.onCooldown || !emoji) return false;

        this.onCooldown = true;
        const slot = this.slots[index];
        if (slot) {
            this.scene.tweens.add({
                targets: slot,
                scale: 0.8,
                duration: 80,
                yoyo: true,
                ease: 'Quad.easeOut',
            });
        }
        this.slots.forEach((s) => s.setAlpha(0.4));
        this.cooldownTimer = this.scene.time.delayedCall(this.cooldownMs, () => {
            this.onCooldown = false;
            this.cooldownTimer = null;
            this.slots.forEach((s) => s.setAlpha(1));
        });

        this.showInDisplay(this.display, emoji);
        this.onSend(emoji);
        return true;
    }

    /**
     * Shows `emoji` inside a container (yours or the rival's) for
     * `holdMs` and then restores what was there (placeholder or the revealed move).
     * If the content changed meanwhile (e.g. the move was revealed), it does not overwrite it.
     */
    showInDisplay(display, emoji) {
        const icon = display?.list?.[1];
        if (!icon || !emoji) return false;

        const pending = this.displayTimers.get(display);
        const previous = pending ? pending.previous : icon.text;
        pending?.timer?.remove?.(false);

        icon.setText(emoji);
        this.scene.tweens.add({
            targets: display,
            scale: 1.12,
            duration: 150,
            yoyo: true,
            ease: 'Back.easeOut',
        });

        const timer = this.scene.time.delayedCall(this.holdMs, () => {
            this.displayTimers.delete(display);
            if (icon.text === emoji) icon.setText(previous);
        });
        this.displayTimers.set(display, { timer, previous });
        return true;
    }

    /** Follows the player when switching sides. */
    move(x) {
        if (!this.panel) return;
        this.scene.tweens.add({ targets: this.panel, x, duration: 400, ease: 'Back.easeOut' });
    }

    applyTheme() {
        paintDisplayBorder(this.display, CONFIG.THEME.primary);
        this.slots.forEach((slot) => {
            const background = slot.list?.[0];
            if (background?.setStrokeStyle) background.setStrokeStyle(2, CONFIG.THEME.primary, 0.8);
            else paintPiece(background, CONFIG.THEME.primary);
        });
    }

    destroy() {
        this.cooldownTimer?.remove?.(false);
        this.cooldownTimer = null;
        this.displayTimers.forEach(({ timer }) => timer?.remove?.(false));
        this.displayTimers.clear();
        this.panel?.destroy();
        this.panel = null;
        this.display = null;
        this.slots = [];
    }
}
