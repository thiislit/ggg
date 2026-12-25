import { CONFIG } from '../data/config.js';
import { AudioManager } from '../managers/AudioManager.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { PIXEL_SKIN, addPixelFrame, fitText } from '../ui/components/PixelFrame.js';
import { t } from '../managers/I18n.js';
import { sendFeedback, FEEDBACK_MAX_LENGTH } from '../managers/Feedback.js';
import { playSynth } from '../managers/SynthSound.js';

/** Text box area, as fractions of the game screen (top half: the keyboard covers the bottom). */
const BOX = { top: 0.3, height: 0.2, side: 60 };

/**
 * SEND FEEDBACK window, above OPTIONS: the player writes a bug or an idea and it goes to Sentry
 * with the game version, language and platform (see managers/Feedback.js).
 * The text box is a real HTML <textarea> placed over the canvas (keyboard, paste, accents).
 */
export class FeedbackScene extends Phaser.Scene {
    constructor() {
        super('FeedbackScene');
    }

    create() {
        playSynth(this, 'panelOpen');
        this.sent = false;
        const { width, height } = this.scale;
        const colors = CONFIG.THEME;
        const font = (size, color) => ({ fontFamily: CONFIG.FONTS.MAIN, fontSize: size, color });

        this.add.rectangle(0, 0, width, height, 0x000000, 0.85).setOrigin(0).setInteractive();
        const panelW = width - 40;
        const panelH = height * 0.62;
        const panelTop = height * 0.12;
        addPixelFrame(
            this,
            PIXEL_SKIN.PANEL,
            width / 2,
            panelTop + panelH / 2,
            panelW,
            panelH,
            colors.PRIMARY
        ) ||
            this.add
                .rectangle(width / 2, panelTop + panelH / 2, panelW, panelH, 0x000000, 0.95)
                .setStrokeStyle(4, colors.PRIMARY);

        fitText(
            this.add
                .text(
                    width / 2,
                    panelTop + 50,
                    t('FEEDBACK_TITLE'),
                    font('24px', colors.PRIMARY_STR)
                )
                .setOrigin(0.5),
            panelW - 80
        );
        this.add
            .text(width / 2, panelTop + 90, t('FEEDBACK_HINT'), {
                ...font('11px', CONFIG.PALETTE.SUBTLE_STR),
                align: 'center',
                lineSpacing: 8,
                wordWrap: { width: panelW - 70 },
            })
            .setOrigin(0.5, 0);

        this.counter = this.add
            .text(
                width - BOX.side,
                height * (BOX.top + BOX.height) + 14,
                `0/${FEEDBACK_MAX_LENGTH}`,
                font('10px', CONFIG.PALETTE.MUTED_STR)
            )
            .setOrigin(1, 0);
        this.status = this.add
            .text(width / 2, height * 0.58, '', {
                ...font('13px', CONFIG.PALETTE.WIN_STR),
                align: 'center',
                lineSpacing: 8,
                wordWrap: { width: panelW - 70 },
            })
            .setOrigin(0.5);

        this.sendButton = new RetroButton(
            this,
            width / 2,
            height * 0.64,
            t('FEEDBACK_SEND'),
            CONFIG.PALETTE.CONFIRM,
            () => this.send()
        ).setClickSound('confirm');
        this.add
            .text(width / 2, height * 0.71, t('CANCEL'), font('14px', CONFIG.PALETTE.SUBTLE_STR))
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => {
                AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
                this.scene.stop();
            });

        this.createTextBox();
        this.events.once('shutdown', () => this.removeTextBox());
        this.cameras.main.fadeIn(200, 0, 0, 0);
    }

    createTextBox() {
        const box = document.createElement('textarea');
        box.maxLength = FEEDBACK_MAX_LENGTH;
        box.placeholder = t('FEEDBACK_PLACEHOLDER');
        box.setAttribute('aria-label', t('FEEDBACK_TITLE'));
        Object.assign(box.style, {
            position: 'fixed',
            zIndex: '10',
            boxSizing: 'border-box',
            resize: 'none',
            padding: '10px',
            // Not fully opaque: an opaque box over the WebGL canvas can leave a blank band
            background: 'rgba(0, 0, 0, 0.92)',
            color: '#ffffff',
            border: `3px solid ${CONFIG.THEME.PRIMARY_STR}`,
            borderRadius: '0',
            outline: 'none',
            fontFamily: `${CONFIG.FONTS.MAIN}, monospace`,
            fontSize: '16px', // 16px: iOS does not zoom in
            lineHeight: '1.5',
        });
        box.addEventListener('input', () => {
            this.counter.setText(`${box.value.length}/${FEEDBACK_MAX_LENGTH}`);
            if (box.value.trim()) this.status.setText(''); // clear WRITE SOMETHING FIRST
        });
        document.body.appendChild(box);
        this.textBox = box;
        this.placeTextBox();
        this.scale.on('resize', this.placeTextBox, this);
    }

    /** Keeps the <textarea> over its place on the canvas, whatever the screen scale. */
    placeTextBox() {
        const box = this.textBox;
        const canvas = this.game.canvas;
        if (!box || !canvas) return;
        const rect = canvas.getBoundingClientRect();
        const ratio = rect.width / this.scale.width;
        Object.assign(box.style, {
            left: `${rect.left + BOX.side * ratio}px`,
            top: `${rect.top + this.scale.height * BOX.top * ratio}px`,
            width: `${(this.scale.width - BOX.side * 2) * ratio}px`,
            height: `${this.scale.height * BOX.height * ratio}px`,
        });
    }

    removeTextBox() {
        this.scale.off('resize', this.placeTextBox, this);
        this.textBox?.remove();
        this.textBox = null;
    }

    send() {
        if (this.sent || !this.textBox) return;
        AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
        const text = this.textBox.value;
        if (!text.trim()) {
            this.status.setColor(CONFIG.PALETTE.DANGER_STR).setText(t('FEEDBACK_EMPTY'));
            playSynth(this, 'error');
            this.textBox.focus();
            return;
        }
        if (!sendFeedback(text)) {
            this.status.setColor(CONFIG.PALETTE.DANGER_STR).setText(t('FEEDBACK_FAILED'));
            playSynth(this, 'error');
            return;
        }
        this.sent = true;
        this.textBox.blur();
        this.removeTextBox();
        this.sendButton.setVisible(false);
        this.status.setColor(CONFIG.PALETTE.WIN_STR).setText(t('FEEDBACK_THANKS'));
        this.time.delayedCall(1800, () => this.scene.stop());
    }
}
