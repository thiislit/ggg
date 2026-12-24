import { CONFIG } from '../../data/config.js';
import { PIXEL_SKIN, addPixelImage, paintPiece } from './PixelFrame.js';
import { ICON, addIcon, iconKey } from './PixelIcons.js';

/** Top-right corner of the avatar frame (228 x 228, centered on 0,0). */
const CORNER = { x: 104, y: -104 };
/** 16-bit round button: 24 px x 3 = 72 (comfortable for a finger on a phone). */
const BUTTON_PIXEL = 3;
const FLAT_RADIUS = 36;
const OFF_COLOR = CONFIG.PALETTE.OFF_DARK;
const REC_COLOR = CONFIG.PALETTE.REC;
/** Notices above the whole combat (choice buttons = 500, PLAY = 2000). */
const HINT_DEPTH = 2600;

/**
 * Voice buttons stuck to the corner of each avatar (they move with it when switching
 * sides), so it feels like the characters are talking to each other:
 * - On YOUR avatar: the microphone. Off (crossed-out speaker) → tap turns it on. On (mic) → tap
 *   records up to 5 s (countdown inside the button; tapping again sends it earlier).
 * - On the RIVAL's avatar: their status (crossed-out speaker = off / speaker = on). Tap mutes them.
 */
export class VoiceButtons {
    /**
     * @param {Phaser.Scene} scene
     * @param {{ myAvatar: any, rivalAvatar: any, onMyTap: () => void, onRivalTap: () => void }} options
     */
    constructor(scene, { myAvatar, rivalAvatar, onMyTap, onRivalTap }) {
        this.scene = scene;
        this.myAvatar = myAvatar;
        this.rivalAvatar = rivalAvatar;
        this.mine = this.createButton(myAvatar, onMyTap);
        this.theirs = this.createButton(rivalAvatar, onRivalTap);
        this.countdownTimer = null;
        this.hintText = null;
    }

    createButton(avatar, onTap) {
        const scene = this.scene;
        const container = scene.add.container(CORNER.x, CORNER.y);
        const pixel = addPixelImage(scene, PIXEL_SKIN.ROUND, 0, 0, BUTTON_PIXEL, OFF_COLOR);
        const background = pixel || scene.add.circle(0, 0, FLAT_RADIUS, OFF_COLOR);
        const icon = addIcon(scene, 0, -1, ICON.SOUND_OFF, 3);
        // Countdown while recording (5, 4, 3...): takes the icon's place
        const count = scene.add
            .text(0, -1, '', { fontFamily: CONFIG.FONTS.MAIN, fontSize: '26px', color: '#ffffff' })
            .setOrigin(0.5)
            .setVisible(false);
        container.add([background, icon, count]);
        // Touch area bigger than the button (finger)
        container.setSize(88, 88).setInteractive({ useHandCursor: true });
        container.on('pointerdown', (pointer, x, y, event) => {
            event?.stopPropagation?.();
            this.scene.tweens.add({ targets: container, scale: 0.85, duration: 60, yoyo: true });
            onTap();
        });
        avatar?.add(container);
        return { container, background, icon, count };
    }

    /** Paints both buttons according to the VoiceChat state. */
    render(state) {
        if (!this.mine) return;
        const primary = CONFIG.THEME.primary;
        const mine = this.mine;
        if (!state.enabled) this.paint(mine, OFF_COLOR, ICON.SOUND_OFF, 1);
        else if (state.recording)
            this.paint(mine, REC_COLOR, null, 1); // the countdown keeps going
        else this.paint(mine, primary, ICON.MIC, state.canSend ? 1 : 0.5);

        if (!state.rivalEnabled) this.paint(this.theirs, OFF_COLOR, ICON.SOUND_OFF, 1);
        else if (state.rivalMuted) this.paint(this.theirs, REC_COLOR, ICON.SOUND_OFF, 1);
        else this.paint(this.theirs, primary, ICON.SOUND_ON, 1);
    }

    /** @param {string | null} icon null = keep the current one */
    paint(button, color, icon, alpha) {
        paintPiece(button.background, color);
        if (icon) button.icon.setTexture(iconKey(icon));
        button.container.setAlpha(alpha);
    }

    /** Countdown 5, 4, 3... inside your button while recording. */
    startCountdown(ms) {
        this.stopCountdown();
        let remaining = Math.ceil(ms / 1000);
        const show = () => {
            if (!this.mine) return;
            this.mine.icon.setVisible(false);
            this.mine.count.setText(String(remaining)).setVisible(true);
        };
        show();
        this.scene.tweens.add({
            targets: this.mine.container,
            scale: 1.15,
            duration: 300,
            yoyo: true,
            repeat: -1,
        });
        this.countdownTimer = this.scene.time.addEvent({
            delay: 1000,
            repeat: remaining - 1,
            callback: () => {
                remaining -= 1;
                if (remaining > 0) show();
            },
        });
    }

    stopCountdown() {
        this.countdownTimer?.remove(false);
        this.countdownTimer = null;
        if (!this.mine) return;
        this.scene.tweens.killTweensOf(this.mine.container);
        this.mine.container.setScale(1);
        this.mine.count.setVisible(false);
        this.mine.icon.setVisible(true);
    }

    /**
     * "This avatar is talking" feedback: the avatar pulses and its button shakes
     * for as long as the audio lasts.
     * @param {'mine' | 'rival'} who
     */
    speak(who, ms) {
        const avatar = who === 'mine' ? this.myAvatar : this.rivalAvatar;
        const button = who === 'mine' ? this.mine : this.theirs;
        if (!avatar || !button) return;
        const beats = Math.max(1, Math.round(ms / 300));
        this.scene.tweens.add({
            targets: avatar,
            scale: 1.04,
            duration: 150,
            yoyo: true,
            repeat: beats - 1,
            onComplete: () => avatar.setScale(1),
        });
        this.scene.tweens.add({
            targets: button.container,
            angle: { from: -12, to: 12 },
            duration: 100,
            yoyo: true,
            repeat: beats * 1.5,
            onComplete: () => button.container.setAngle(0),
        });
    }

    /**
     * Short message below your avatar ("VOICE ON", "RIVAL VOICE IS OFF"...).
     * It goes in the scene (not inside the avatar) with a high depth, so it never
     * ends up behind the rock, paper and scissors buttons.
     */
    hint(text) {
        if (!this.myAvatar) return;
        this.hintText?.destroy();
        const label = this.scene.add
            .text(this.myAvatar.x, this.myAvatar.y + 150, text, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '13px',
                color: '#ffffff',
                backgroundColor: '#000000',
                align: 'center',
                lineSpacing: 6,
                padding: { x: 10, y: 8 },
            })
            .setOrigin(0.5)
            .setDepth(HINT_DEPTH);
        // Theme-colored border around the notice
        const border = this.scene.add
            .rectangle(label.x, label.y, label.width + 6, label.height + 6)
            .setStrokeStyle(3, CONFIG.THEME.primary)
            .setDepth(HINT_DEPTH);
        this.hintText = label;
        this.hintBorder?.destroy();
        this.hintBorder = border;
        this.scene.tweens.add({
            targets: [label, border],
            alpha: 0,
            delay: 2200,
            duration: 400,
            onComplete: () => {
                label.destroy();
                border.destroy();
                if (this.hintText === label) this.hintText = null;
                if (this.hintBorder === border) this.hintBorder = null;
            },
        });
    }

    destroy() {
        this.stopCountdown();
        this.mine?.container.destroy();
        this.theirs?.container.destroy();
        this.hintText?.destroy();
        this.hintBorder?.destroy();
        this.mine = null;
        this.theirs = null;
    }
}
