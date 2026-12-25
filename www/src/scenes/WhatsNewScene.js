import { CONFIG } from '../data/config.js';
import { AudioManager } from '../managers/AudioManager.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { PIXEL_SKIN, addPixelFrame } from '../ui/components/PixelFrame.js';
import { t, tList } from '../managers/I18n.js';
import { playSynth } from '../managers/SynthSound.js';

/**
 * WHAT'S NEW: window with the version's news, above the main menu.
 * Launched with { entries: [{ version, items }] } (see Onboarding.takeWhatsNew).
 */
export class WhatsNewScene extends Phaser.Scene {
    constructor() {
        super('WhatsNewScene');
    }

    /** @param {{ entries?: { version: string, items: string[] }[] }} data */
    create(data) {
        playSynth(this, 'panelOpen');
        const { width, height } = this.scale;
        const colors = CONFIG.THEME;
        const entries = data?.entries || [];

        this.add.rectangle(0, 0, width, height, 0x000000, 0.75).setOrigin(0).setInteractive();
        const panelW = width - 60;
        const panelH = height * 0.74;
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

        this.add
            .text(width / 2, top + 60, t('WN_TITLE'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '26px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0.5);
        this.add
            .text(
                width / 2,
                top + 100,
                entries.length ? t('WN_VERSION', { V: entries[0].version }) : '',
                {
                    fontFamily: CONFIG.FONTS.MAIN,
                    fontSize: '12px',
                    color: CONFIG.PALETTE.SUBTLE_STR,
                }
            )
            .setOrigin(0.5);

        // List of news with a ► bullet
        let y = top + 150;
        // Texts in the player's language (WN_1.2.0...), or the ones in data/WhatsNew.js
        const items = entries
            .flatMap((entry) =>
                tList(`WN_${entry.version}`).length ? tList(`WN_${entry.version}`) : entry.items
            )
            .slice(0, 8);
        items.forEach((item) => {
            this.add
                .text(70, y, '►', {
                    fontFamily: CONFIG.FONTS.MAIN,
                    fontSize: '12px',
                    color: colors.PRIMARY_STR,
                })
                .setOrigin(0, 0);
            const line = this.add.text(98, y, item, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '12px',
                color: '#ffffff',
                lineSpacing: 8,
                wordWrap: { width: panelW - 100 },
            });
            y += line.height + 26;
        });

        new RetroButton(
            this,
            width / 2,
            top + panelH - 70,
            t('GOT_IT'),
            CONFIG.PALETTE.CONFIRM,
            () => {
                AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
                this.scene.stop();
            }
        );

        this.cameras.main.fadeIn(250, 0, 0, 0);
    }
}
