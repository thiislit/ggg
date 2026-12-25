import Phaser from 'phaser'; // Import Phaser via importmap
import { CONFIG } from '../../data/config.js';
import { AudioManager } from '../../managers/AudioManager.js';
import { PIXEL_SKIN, DEFAULT_PIXEL, addPixelFrame, labelStyleFor, fitText } from './PixelFrame.js';
import { playSynth } from '../../managers/SynthSound.js';
import { vibrate } from '../../managers/Vibration.js';

const WIDTH = 304;
const HEIGHT = 72;
/** How far the text moves down when pressed (the pressed template moves down 2 pixels). */
const PRESS_OFFSET = 2 * DEFAULT_PIXEL;
const PRESS_MS = 120;

/**
 * Reusable Retro Button component
 * Wraps visuals, animation and sound in a single object.
 *
 * 16-bit look: templates from www/assets/ui (normal and pressed button) painted
 * with the button color. Without WebGL the previous flat drawing is used.
 */
export class RetroButton extends Phaser.GameObjects.Container {
    constructor(scene, x, y, text, color, callback, scale = 1) {
        super(scene, x, y);
        this.scene = scene;
        this.callback = callback;
        this.color = color;
        this.setScale(scale);

        // --- 1. BACKGROUND: 16-bit template (or flat drawing if there is no WebGL) ---
        this.skin = addPixelFrame(scene, PIXEL_SKIN.BUTTON, 0, 0, WIDTH, HEIGHT, color);
        this.skinDown = this.skin
            ? addPixelFrame(scene, PIXEL_SKIN.BUTTON_DOWN, 0, 0, WIDTH, HEIGHT, color)
            : null;
        this.skinDown?.setVisible(false);

        if (!this.skin) this.createFlatBackground(color);

        // --- 2. TEXT ---
        this.label = this.scene.add
            .text(0, this.skin ? -2 : 0, text, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '18px',
                fill: '#000000',
            })
            .setOrigin(0.5);
        this.labelY = this.label.y;
        this.applyLabelStyle(color);
        fitText(this.label, WIDTH - 36); // long texts (translations) shrink to fit

        // --- 3. INTERACTIVE AREA ---
        // Invisible rectangle for clicks (same size in both styles)
        this.hit = this.scene.add.zone(0, 0, WIDTH, HEIGHT);
        this.hit.setInteractive({ useHandCursor: true });

        this.add(
            [this.glow, this.bg, this.skin, this.skinDown, this.label, this.hit].filter(Boolean)
        );

        // --- 4. EVENTS ---
        this.hit.on('pointerdown', () => this.onDown());
        this.hit.on('pointerup', () => this.onUp());
        this.hit.on('pointerover', () => this.onHover(true));
        this.hit.on('pointerout', () => this.onHover(false));

        // Add this component to the scene and give it a base depth
        this.scene.add.existing(this);
        this.setDepth(10);
    }

    /** Previous design (flat with glow) for devices without WebGL. */
    createFlatBackground(color) {
        this.glow = this.scene.add.graphics();
        this.glow.fillStyle(0xffffff, 0.3);
        this.glow.fillRoundedRect(-160, -40, 320, 80, 20);
        this.glow.alpha = 0;
        this.scene.tweens.add({
            targets: this.glow,
            alpha: 0.6,
            duration: 800,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
        });
        this.bg = this.scene.add.graphics();
        this.drawBackground(color);
    }

    drawBackground(color) {
        if (!this.bg) return;
        this.bg.clear();
        this.bg.fillStyle(color, 1);
        this.bg.fillRoundedRect(-150, -35, 300, 70, CONFIG.UI.BUTTON_RADIUS);
        this.bg.lineStyle(CONFIG.UI.BORDER_WIDTH, 0xffffff, 1);
        this.bg.strokeRoundedRect(-150, -35, 300, 70, CONFIG.UI.BUTTON_RADIUS);
    }

    applyLabelStyle(color) {
        const { fill, shadow } = labelStyleFor(color);
        this.label.setColor(fill);
        if (shadow) this.label.setShadow(2, 2, '#000000', 0, false, true);
        else this.label.setShadow(0, 0, '#000000', 0, false, false);
    }

    /** Shows the pressed template (16-bit) or does the bounce (flat design). */
    setPressed(isPressed) {
        if (!this.skin) return;
        this.skin.setVisible(!isPressed);
        this.skinDown.setVisible(isPressed);
        this.label.y = this.labelY + (isPressed ? PRESS_OFFSET : 0);
    }

    /**
     * Uses a generated sound instead of the click ('confirm', 'back'...).
     * @param {string} name a sound of managers/SynthSfx.js
     */
    setClickSound(name) {
        this.clickSound = name;
        return this;
    }

    onDown() {
        if (this.clickSound) playSynth(this.scene, this.clickSound);
        else AudioManager.playSFX(this.scene, 'sfx_button');
        vibrate(20);

        if (this.skin) {
            this.setPressed(true);
            this.scene.time.delayedCall(PRESS_MS, () => this.active && this.setPressed(false));
            return;
        }
        this.scene.tweens.add({
            targets: this,
            scale: 0.95,
            duration: CONFIG.TIMING.BUTTON_BOUNCE,
            yoyo: true,
        });
    }

    onUp() {
        // Small delay so the animation is seen before running the callback
        this.scene.time.delayedCall(150, () => {
            if (this.callback) this.callback();
        });
    }

    onHover(isOver) {
        if (this.skin) {
            // 16-bit: lighten a little on mouse hover (there is no glow)
            this.skin.setAlpha(isOver ? 0.85 : 1);
            return;
        }
        this.scene.tweens.add({
            targets: this.glow,
            alpha: isOver ? 0.9 : 0.6,
            duration: 200,
        });
    }

    // Method to change the text dynamically
    setText(newText) {
        this.label.setText(newText);
        fitText(this.label, WIDTH - 36);
    }

    // Method to change the color (useful for themes)
    setColor(newColor) {
        this.color = newColor;
        this.skin?.setTint(newColor);
        this.skinDown?.setTint(newColor);
        this.drawBackground(newColor);
        this.applyLabelStyle(newColor);
    }
}
