import { CONFIG } from '../../data/config.js';
import { ASSET_KEYS } from '../../constants/AssetKeys.js';
import { AudioManager } from '../../managers/AudioManager.js';
import { PIXEL_SKIN, addPixelFrame, addPixelImage, paintPiece } from './PixelFrame.js';
import { t } from '../../managers/I18n.js';

export class Switch extends Phaser.GameObjects.Container {
    /**
     * ON/OFF switch component.
     * @param {Phaser.Scene} scene The scene this switch belongs to.
     * @param {number} x The switch's X position.
     * @param {number} y The switch's Y position.
     * @param {boolean} initialState The switch's initial state (true for ON, false for OFF).
     * @param {function(boolean):void} onChangeCallback The function to call when the switch state changes.
     */
    constructor(scene, x, y, initialState, onChangeCallback) {
        super(scene, x, y);

        this.scene = scene;
        this.currentState = initialState;
        this.onChangeCallback = onChangeCallback;

        this.colors = CONFIG.THEME;
        this.valueX = 60; // Hardcoded from SettingsScene, adjust if needed

        this.setupGraphics();
        this.setupText();
        this.setupHandle();
        this.setupInput();

        this.drawSwitch(this.currentState); // Draw the initial state

        this.scene.add.existing(this);
    }

    setupGraphics() {
        // 16-bit: ON = lit button in the theme color, OFF = gray window
        const cx = this.valueX + 40;
        this.frameOn = addPixelFrame(this.scene, PIXEL_SKIN.BUTTON, cx, 0, 88, 34, 0xffffff, 2);
        this.frameOff = this.frameOn
            ? addPixelFrame(this.scene, PIXEL_SKIN.PANEL, cx, 0, 88, 34, CONFIG.PALETTE.OFF, 2)
            : null;
        this.switchBg = this.scene.add.graphics();
        this.add([this.frameOn, this.frameOff, this.switchBg].filter(Boolean));
    }

    setupText() {
        this.offText = this.scene.add
            .text(this.valueX + 65, 0, t('OFF'), {
                // visible when the handle is on the left (off)
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '10px',
                color: this.colors.ACCENT_STR,
            })
            .setOrigin(0.5);
        this.onText = this.scene.add
            .text(this.valueX + 15, 0, t('ON'), {
                // visible when the handle is on the right (on)
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '10px',
                color: this.colors.ACCENT_STR,
            })
            .setOrigin(0.5);
        this.add([this.offText, this.onText]);
    }

    setupHandle() {
        this.handle =
            addPixelImage(this.scene, PIXEL_SKIN.ROUND, 0, 0, 1, this.colors.ACCENT) ||
            this.scene.add.circle(0, 0, 14, this.colors.ACCENT);
        this.add(this.handle);
    }

    setupInput() {
        this.inputArea = this.scene.add
            .rectangle(this.valueX + 40, 0, 80, 30, 0, 0)
            .setInteractive({ useHandCursor: true });
        this.add(this.inputArea);

        this.inputArea.on('pointerup', (pointer, localX, localY, event) => {
            if (event) event.stopPropagation();
            this.toggle();
            AudioManager.playSFX(this.scene, ASSET_KEYS.AUDIO.SFX_BUTTON);
        });
    }

    toggle() {
        this.currentState = !this.currentState;
        this.drawSwitch(this.currentState);
        if (this.onChangeCallback) {
            this.onChangeCallback(this.currentState);
        }
    }

    drawSwitch(enabled) {
        if (this.frameOn) {
            this.frameOn.setVisible(enabled).setTint(this.colors.PRIMARY);
            this.frameOff.setVisible(!enabled);
            paintPiece(this.handle, enabled ? 0xffffff : this.colors.ACCENT);
            const text = enabled ? CONFIG.COLORS.TEXT_DARK : this.colors.ACCENT_STR;
            this.offText.setFill(text);
            this.onText.setFill(text);
            this.moveHandle(enabled);
            return;
        }
        this.switchBg.clear();
        this.switchBg.lineStyle(2, this.colors.ACCENT);
        this.switchBg.strokeRoundedRect(this.valueX, -15, 80, 30, 15);

        if (enabled) {
            this.switchBg.fillStyle(this.colors.ACCENT, 1);
            this.switchBg.fillRoundedRect(this.valueX, -15, 80, 30, 15);
            paintPiece(this.handle, this.colors.PRIMARY);
            this.offText.setFill(CONFIG.COLORS.TEXT_DARK);
            this.onText.setFill(CONFIG.COLORS.TEXT_DARK);
        } else {
            this.switchBg.fillStyle(0x000000, 1);
            this.switchBg.fillRoundedRect(this.valueX, -15, 80, 30, 15);
            paintPiece(this.handle, this.colors.ACCENT);
            this.offText.setFill(this.colors.ACCENT_STR);
            this.onText.setFill(this.colors.ACCENT_STR);
        }

        this.moveHandle(enabled);
    }

    moveHandle(enabled) {
        this.scene.tweens.killTweensOf(this.handle);
        this.scene.tweens.add({
            targets: this.handle,
            x: enabled ? this.valueX + 65 : this.valueX + 15,
            duration: 150,
        });
    }

    // Method to refresh the colors if the theme changes
    refreshColors() {
        this.colors = CONFIG.THEME;
        this.drawSwitch(this.currentState);
    }
}
