import { CONFIG } from '../data/config.js';
import { DataManager } from '../managers/DataManager.js';
import { AudioManager } from '../managers/AudioManager.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { PIXEL_SKIN, addPixelFrame } from '../ui/components/PixelFrame.js';
import { LANGUAGES, detectDeviceLanguage } from '../managers/I18n.js';

/**
 * Primera vez que se abre el juego: elegir idioma (ENGLISH / ESPAÑOL).
 * Los textos de esta pantalla van en los dos idiomas (aún no se sabe cuál lee el jugador).
 * El idioma del teléfono aparece primero y resaltado. Emite 'language-chosen' al elegir.
 * Se puede cambiar después en OPTIONS → LANGUAGE.
 */
export class LanguageScene extends Phaser.Scene {
    constructor() {
        super('LanguageScene');
    }

    create() {
        const { width, height } = this.scale;
        const colors = CONFIG.THEME;
        const text = (y, value, size, color = '#ffffff') =>
            this.add
                .text(width / 2, y, value, {
                    fontFamily: CONFIG.FONTS.MAIN,
                    fontSize: size,
                    color,
                    align: 'center',
                    lineSpacing: 10,
                })
                .setOrigin(0.5);

        this.add.rectangle(0, 0, width, height, 0x000000, 0.85).setOrigin(0).setInteractive();
        const panelH = 560;
        addPixelFrame(
            this,
            PIXEL_SKIN.PANEL,
            width / 2,
            height / 2,
            width - 80,
            panelH,
            colors.PRIMARY
        );
        const top = height / 2 - panelH / 2;

        text(top + 70, 'LANGUAGE\nIDIOMA', '24px', colors.PRIMARY_STR);
        text(top + 150, 'CHOOSE YOUR LANGUAGE\nELIGE TU IDIOMA', '11px', '#aaaaaa');

        // El idioma del teléfono, primero y resaltado
        const suggested = detectDeviceLanguage();
        const ordered = [
            ...LANGUAGES.filter((l) => l.code === suggested),
            ...LANGUAGES.filter((l) => l.code !== suggested),
        ];
        ordered.forEach((language, i) => {
            const isSuggested = language.code === suggested;
            const button = new RetroButton(
                this,
                width / 2,
                top + 260 + i * 110,
                language.name,
                isSuggested ? colors.PRIMARY : colors.SECONDARY,
                () => this.choose(language.code)
            );
            if (isSuggested) {
                this.tweens.add({
                    targets: button,
                    scale: 1.05,
                    duration: 500,
                    yoyo: true,
                    repeat: -1,
                });
            }
        });

        text(
            top + panelH - 60,
            'YOU CAN CHANGE IT LATER IN OPTIONS\nPUEDES CAMBIARLO LUEGO EN OPCIONES',
            '9px',
            '#888888'
        );
        this.cameras.main.fadeIn(300, 0, 0, 0);
    }

    async choose(code) {
        if (this.chosen) return;
        this.chosen = true;
        AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
        await DataManager.setLanguage(code);
        this.events.emit('language-chosen', code);
        this.scene.stop();
    }
}
