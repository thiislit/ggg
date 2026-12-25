import { CONFIG } from '../data/config.js';
import { AudioManager } from '../managers/AudioManager.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { PIXEL_SKIN, addPixelFrame, fitText } from '../ui/components/PixelFrame.js';
import { t } from '../managers/I18n.js';
import { UpdateCheck, runUpdateAction } from '../managers/UpdateCheck.js';
import { playSynth } from '../managers/SynthSound.js';

/**
 * "New version" window above the main menu (see managers/UpdateCheck.js).
 * Launched with { latest, required, action }:
 * - optional: UPDATE + LATER (LATER hides it for that version);
 * - required: UPDATE only, it cannot be closed (the Android back button ignores it too).
 */
export class UpdateScene extends Phaser.Scene {
    constructor() {
        super('UpdateScene');
    }

    /** @param {{ latest: string, required: boolean, action: string | null }} data */
    create(data) {
        playSynth(this, 'panelOpen');
        const { width, height } = this.scale;
        const colors = CONFIG.THEME;
        const { latest, required, action } = data;
        const font = (size, color) => ({ fontFamily: CONFIG.FONTS.MAIN, fontSize: size, color });

        this.add.rectangle(0, 0, width, height, 0x000000, 0.8).setOrigin(0).setInteractive();
        const panelW = width - 60;
        const panelH = height * 0.4;
        const top = height / 2 - panelH / 2;
        addPixelFrame(
            this,
            PIXEL_SKIN.PANEL,
            width / 2,
            height / 2,
            panelW,
            panelH,
            colors.PRIMARY
        ) ||
            this.add
                .rectangle(width / 2, height / 2, panelW, panelH, 0x000000, 0.95)
                .setStrokeStyle(4, colors.PRIMARY);

        const title = this.add
            .text(
                width / 2,
                top + 60,
                t(required ? 'UPDATE_REQUIRED_TITLE' : 'UPDATE_TITLE'),
                font('26px', required ? CONFIG.PALETTE.GOLD_STR : colors.PRIMARY_STR)
            )
            .setOrigin(0.5);
        fitText(title, panelW - 110);

        const message = [
            t(required ? 'UPDATE_REQUIRED_TEXT' : 'UPDATE_TEXT', { V: latest }),
            action ? '' : t('UPDATE_STORE_HINT'),
        ]
            .filter(Boolean)
            .join('\n\n');
        this.add
            .text(width / 2, top + 120, message, {
                ...font('18px', '#ffffff'),
                align: 'center',
                lineSpacing: 14,
                wordWrap: { width: panelW - 70 },
            })
            .setOrigin(0.5, 0);

        const buttonsY = top + panelH - (required ? 70 : 120);
        if (action) {
            new RetroButton(
                this,
                width / 2,
                buttonsY,
                t('UPDATE_NOW'),
                CONFIG.PALETTE.CONFIRM,
                () => {
                    AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
                    runUpdateAction(action);
                }
            );
        }
        if (!required) {
            this.add
                .text(
                    width / 2,
                    top + panelH - 50,
                    t('UPDATE_LATER'),
                    font('16px', CONFIG.PALETTE.SUBTLE_STR)
                )
                .setOrigin(0.5)
                .setInteractive({ useHandCursor: true })
                .on('pointerdown', () => {
                    AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
                    UpdateCheck.dismiss(latest);
                    this.scene.stop();
                });
        }

        this.cameras.main.fadeIn(250, 0, 0, 0);
    }
}
