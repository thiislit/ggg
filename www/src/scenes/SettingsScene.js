import { aboveSafeBottom } from '../managers/ScreenFit.js';
import { DataManager } from '../managers/DataManager.js';
import { AudioManager } from '../managers/AudioManager.js';
import { CONFIG } from '../data/config.js';
import { CREDITS } from '../data/Credits.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { Switch } from '../ui/components/Switch.js';
import { Slider } from '../ui/components/Slider.js';
import { PIXEL_SKIN, addPixelFrame, labelStyleFor } from '../ui/components/PixelFrame.js';
import { t, tValue, getLanguage, LANGUAGES } from '../managers/I18n.js';
import { createSpaceParallax } from '../ui/components/SpaceParallax.js';

export class SettingsScene extends Phaser.Scene {
    constructor() {
        super('SettingsScene');
    }

    async create() {
        const { width, height } = this.scale;

        // Sync CONFIG.THEME with the saved theme before creating the UI
        const currentBgId = DataManager.getBgTheme();
        CONFIG.THEME.setFromPalette(currentBgId);

        const colors = CONFIG.THEME;

        // 1. Blocking background
        this.bg = this.add
            .rectangle(0, 0, width, height, colors.BG, 0.95)
            .setOrigin(0)
            .setDepth(-100)
            .setInteractive();
        this.space = createSpaceParallax(this, currentBgId); // space sliding by, below everything
        this.bg.on('pointerdown', (pointer, localX, localY, event) => event.stopPropagation());
        this.bg.on('pointerup', (pointer, localX, localY, event) => event.stopPropagation());

        // 2. Title
        this.title = this.add
            .text(width / 2, height * 0.1, t('OPTIONS'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '28px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0.5);

        // --- VOLUME SLIDERS ---
        const sliderX = width / 2;
        const trackW = 240;

        // Music
        this.musicLabel = this.add
            .text(sliderX, height * 0.2, t('MUSIC_VOLUME'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '12px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0.5);

        this.musicSlider = new Slider(
            this,
            sliderX,
            height * 0.25,
            trackW,
            AudioManager.volumes.music,
            (value) => {
                AudioManager.setMusicVolume(value);
            }
        );

        // SFX
        this.sfxLabel = this.add
            .text(sliderX, height * 0.32, t('SFX_VOLUME'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '12px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0.5);

        this.sfxSlider = new Slider(
            this,
            sliderX,
            height * 0.37,
            trackW,
            AudioManager.volumes.sfx,
            (value) => {
                AudioManager.setSfxVolume(value);
            }
        );

        // --- SETTINGS ROWS ---
        const startY = height * 0.45;
        const rowStep = height * 0.064; // 7 rows: sound, vibration, background, theme, difficulty, online, language
        const labelX = -140;
        const valueX = 60;

        this.arrows = [];

        // 4. Mute
        this.muteSwitch = new Switch(this, width / 2, startY, DataManager.isMuted(), (newState) => {
            this.sound.mute = newState;
            DataManager.setIsMuted(newState);
        });
        this.muteSwitch.setX(width / 2 + 30);
        this.muteLabel = this.add
            .text(width / 2 - 140, startY, t('MUTE_GAME'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '14px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0, 0.5);

        // 5. Vibration
        this.vibrateSwitch = new Switch(
            this,
            width / 2,
            startY + rowStep,
            DataManager.isVibrateEnabled(),
            (newState) => {
                DataManager.setVibrate(newState);
                if (newState && navigator.vibrate) navigator.vibrate(50);
            }
        );
        this.vibrateSwitch.setX(width / 2 + 30);
        this.vibrateLabel = this.add
            .text(width / 2 - 140, startY + rowStep, t('VIBRATION'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '14px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0, 0.5);

        // 6. BG Dim
        this.bgDimSwitch = new Switch(
            this,
            width / 2,
            startY + rowStep * 2,
            DataManager.isBgDim(),
            (newState) => {
                DataManager.setBgDim(newState);
                const bgScene = /** @type {import('./BackgroundScene.js').BackgroundScene} */ (
                    this.scene.get('BackgroundScene')
                );
                if (bgScene) bgScene.applyDim(newState);
            }
        );
        this.bgDimSwitch.setX(width / 2 + 30);
        this.bgDimLabel = this.add
            .text(width / 2 - 140, startY + rowStep * 2, t('BG_DIM'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '14px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0, 0.5);

        // 7. BG Theme
        const bgThemes = [
            { id: ASSET_KEYS.IMAGES.BG_GREEN, name: t('THEME_GREEN') },
            { id: ASSET_KEYS.IMAGES.BG_PURPLE, name: t('THEME_PURPLE') },
            { id: ASSET_KEYS.IMAGES.BG_BLUE, name: t('THEME_BLUE') },
        ];
        let bgIdx = bgThemes.findIndex((t) => t.id === currentBgId);
        if (bgIdx === -1) bgIdx = 1;

        const themeRow = this.add.container(width / 2, startY + rowStep * 3);
        this.themeLabel = this.add
            .text(labelX, 0, t('BG_THEME'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '14px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0, 0.5);
        this.themeValue = this.add
            .text(valueX + 40, 0, bgThemes[bgIdx].name, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '14px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0.5);
        const tL = this.add
            .text(valueX - 10, 0, '<', {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '20px',
                color: colors.ACCENT_STR,
            })
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true });
        const tR = this.add
            .text(valueX + 90, 0, '>', {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '20px',
                color: colors.ACCENT_STR,
            })
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true });
        this.arrows.push(tL, tR);

        const updateTheme = (dir) => {
            bgIdx = (bgIdx + dir + bgThemes.length) % bgThemes.length;
            const theme = bgThemes[bgIdx];
            CONFIG.THEME.setFromPalette(theme.id);
            DataManager.setBgTheme(theme.id);

            this.themeValue.setText(theme.name);
            const bgScene = /** @type {import('./BackgroundScene.js').BackgroundScene} */ (
                this.scene.get('BackgroundScene')
            );
            if (bgScene && bgScene.changeBackground) bgScene.changeBackground(theme.id);
            this.space.setTheme(theme.id);
            this.refreshUIColors();
            this.tweens.add({
                targets: this.themeValue,
                scale: { from: 1.2, to: 1 },
                duration: 200,
            });
        };
        tL.on('pointerdown', () => {
            updateTheme(-1);
            AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
        });
        tR.on('pointerdown', () => {
            updateTheme(1);
            AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
        });
        themeRow.add([this.themeLabel, tL, this.themeValue, tR]);

        // 8. Difficulty
        this.difficulties = ['EASY', 'MEDIUM', 'HARD'];
        let savedDiff = DataManager.getDifficulty();
        this.diffIdx = this.difficulties.indexOf(savedDiff);
        if (this.diffIdx === -1) this.diffIdx = 1;

        const diffRow = this.add.container(width / 2, startY + rowStep * 4);
        this.diffLabel = this.add
            .text(labelX, 0, t('DIFFICULTY'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '14px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0, 0.5);
        this.diffValue = this.add
            .text(valueX + 40, 0, tValue('DIFF', this.difficulties[this.diffIdx]), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '14px',
                color: this.getDiffColor(this.difficulties[this.diffIdx]),
            })
            .setOrigin(0.5);
        const dL = this.add
            .text(valueX - 10, 0, '<', {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '20px',
                color: colors.ACCENT_STR,
            })
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true });
        const dR = this.add
            .text(valueX + 90, 0, '>', {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '20px',
                color: colors.ACCENT_STR,
            })
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true });
        this.arrows.push(dL, dR);

        const updateDiff = (dir) => {
            this.diffIdx =
                (this.diffIdx + dir + this.difficulties.length) % this.difficulties.length;
            const d = this.difficulties[this.diffIdx];
            DataManager.setDifficulty(d);
            this.diffValue.setText(tValue('DIFF', d)).setFill(this.getDiffColor(d));
            this.tweens.add({
                targets: this.diffValue,
                scale: { from: 1.2, to: 1 },
                duration: 200,
            });
        };
        dL.on('pointerdown', () => {
            updateDiff(-1);
            AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
        });
        dR.on('pointerdown', () => {
            updateDiff(1);
            AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
        });
        diffRow.add([this.diffLabel, dL, this.diffValue, dR]);

        // 8b. ONLINE: opens the voice panel (on/off, microphone, test, volume) and photos
        const voiceY = startY + rowStep * 5;
        this.voiceLabel = this.add
            .text(width / 2 - 140, voiceY, t('ONLINE'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '14px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0, 0.5);
        // 16-bit button (like all the game's buttons) so it's clear it opens a panel
        const VOICE_BTN = { w: 150, h: 46 };
        const voiceBtn = this.add.container(width / 2 + 110, voiceY);
        const voiceFrame = addPixelFrame(
            this,
            PIXEL_SKIN.BUTTON,
            0,
            0,
            VOICE_BTN.w,
            VOICE_BTN.h,
            CONFIG.PALETTE.OFF,
            2
        );
        const voiceFlat = voiceFrame ? null : this.add.graphics();
        this.voiceValue = this.add
            .text(0, -1, '', { fontFamily: CONFIG.FONTS.MAIN, fontSize: '13px' })
            .setOrigin(0.5);
        const voiceArrow = this.add
            .text(VOICE_BTN.w / 2 + 16, 0, '►', {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '14px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0.5);
        voiceBtn.add([voiceFrame, voiceFlat, this.voiceValue, voiceArrow].filter(Boolean));
        voiceBtn
            .setSize(VOICE_BTN.w + 40, VOICE_BTN.h + 16)
            .setInteractive({ useHandCursor: true });
        // The arrow "pulses" to the right: invites a tap
        this.tweens.add({ targets: voiceArrow, x: '+=8', duration: 450, yoyo: true, repeat: -1 });

        const showVoice = () => {
            if (!this.voiceValue?.active) return;
            // Opens the ONLINE panel: voice (microphone, volume) and photos
            const color = CONFIG.THEME.PRIMARY;
            this.voiceValue.setText(t('SETUP')).setColor(labelStyleFor(color).fill);
            voiceFrame?.setTint(color);
            if (voiceFlat) {
                voiceFlat.clear().fillStyle(color, 1);
                voiceFlat.fillRoundedRect(
                    -VOICE_BTN.w / 2,
                    -VOICE_BTN.h / 2,
                    VOICE_BTN.w,
                    VOICE_BTN.h,
                    8
                );
            }
        };
        showVoice();
        const openVoice = (pointer, localX, localY, event) => {
            event?.stopPropagation?.();
            AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
            this.tweens.add({ targets: voiceBtn, scale: 0.92, duration: 60, yoyo: true });
            this.scene.launch('VoiceSettingsScene');
            this.scene.bringToTop('VoiceSettingsScene');
            this.scene.get('VoiceSettingsScene').events.once('voice-settings-closed', showVoice);
        };
        voiceBtn.on('pointerdown', openVoice);
        this.voiceLabel.setInteractive({ useHandCursor: true }).on('pointerdown', openVoice);

        // 8c. Language: ‹ ENGLISH ›. When changed, OPTIONS is redrawn in the new language
        const langRow = this.add.container(width / 2, startY + rowStep * 6);
        let langIdx = Math.max(
            0,
            LANGUAGES.findIndex((l) => l.code === getLanguage())
        );
        const langLabel = this.add
            .text(labelX, 0, t('LANGUAGE'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '14px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0, 0.5);
        const langValue = this.add
            .text(valueX + 40, 0, LANGUAGES[langIdx].name, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '12px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0.5);
        const langArrow = (x, char, dir) =>
            this.add
                .text(x, 0, char, {
                    fontFamily: CONFIG.FONTS.MAIN,
                    fontSize: '20px',
                    color: colors.ACCENT_STR,
                })
                .setOrigin(0.5)
                .setInteractive({ useHandCursor: true })
                .on('pointerdown', async (pointer, localX, localY, event) => {
                    event?.stopPropagation?.();
                    AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
                    langIdx = (langIdx + dir + LANGUAGES.length) % LANGUAGES.length;
                    await DataManager.setLanguage(LANGUAGES[langIdx].code);
                    this.scene.restart();
                });
        const lL = langArrow(valueX - 10, '<', -1);
        const lR = langArrow(valueX + 90, '>', 1);
        this.arrows.push(lL, lR);
        this.langLabel = langLabel;
        langRow.add([langLabel, lL, langValue, lR]);

        // 9. BACK button
        this.closeBtn = this.add
            .text(width / 2, height * 0.91, t('BACK'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '18px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true });

        this.closeBtn.on('pointerdown', (pointer, localX, localY, event) => {
            if (event) event.stopPropagation();
            AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
            this.events.emit('settings-closed');
            this.scene.stop();
        });

        // 10. Footer
        this.add
            .text(60, aboveSafeBottom(this, height - 30), t('PRIVACY'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '12px',
                color: CONFIG.PALETTE.DIM_STR,
            })
            .setOrigin(0, 1)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () =>
                window.open(`privacy.html?lang=${getLanguage().toLowerCase()}`, '_self')
            );

        this.add
            .text(width - 60, aboveSafeBottom(this, height - 30), t('CREDITS'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '12px',
                color: CONFIG.PALETTE.DIM_STR,
            })
            .setOrigin(1, 1)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => {
                if (this.creditsText) {
                    this.creditsText.destroy();
                    this.creditsText = null;
                    return;
                }
                this.creditsText = this.add
                    .text(
                        width / 2,
                        height * 0.5,
                        [
                            `${CREDITS.TITLE} ${CREDITS.VERSION}`,
                            '',
                            t('CREDITS_BY', { AUTHOR: CREDITS.AUTHOR }),
                            '',
                            ...CREDITS.CONTACT.map((c) => c.value),
                        ].join('\n'),
                        {
                            fontFamily: CONFIG.FONTS.MAIN,
                            fontSize: '12px',
                            color: colors.ACCENT_STR,
                            align: 'center',
                            lineSpacing: 8,
                            backgroundColor: colors.BG_STR,
                            padding: { x: 20, y: 16 },
                        }
                    )
                    .setOrigin(0.5)
                    .setDepth(100);
                this.time.delayedCall(4000, () => {
                    if (this.creditsText) this.creditsText.destroy();
                    this.creditsText = null;
                });
            });
    }

    refreshUIColors() {
        const c = CONFIG.THEME;
        this.title.setFill(c.PRIMARY_STR);
        this.musicLabel.setFill(c.PRIMARY_STR);
        this.sfxLabel.setFill(c.PRIMARY_STR);

        if (this.muteLabel) this.muteLabel.setFill(c.PRIMARY_STR);
        if (this.vibrateLabel) this.vibrateLabel.setFill(c.PRIMARY_STR);
        if (this.bgDimLabel) this.bgDimLabel.setFill(c.PRIMARY_STR);
        if (this.voiceLabel) this.voiceLabel.setFill(c.PRIMARY_STR);
        if (this.langLabel) this.langLabel.setFill(c.PRIMARY_STR);

        // Call refreshColors on the new components
        this.musicSlider.refreshColors();
        this.sfxSlider.refreshColors();
        this.muteSwitch.refreshColors();
        this.vibrateSwitch.refreshColors();
        this.bgDimSwitch.refreshColors();

        this.closeBtn.setFill(c.PRIMARY_STR);
        this.themeLabel.setFill(c.PRIMARY_STR);
        this.diffLabel.setFill(c.PRIMARY_STR);
        if (this.themeValue) this.themeValue.setFill(c.PRIMARY_STR);
        if (this.arrows) this.arrows.forEach((a) => a.setFill(c.ACCENT_STR));
    }

    getDiffColor(diff) {
        switch (diff) {
            case 'EASY':
                return CONFIG.PALETTE.DIFF_EASY_STR;
            case 'MEDIUM':
                return CONFIG.PALETTE.DIFF_MEDIUM_STR;
            case 'HARD':
                return CONFIG.PALETTE.DIFF_HARD_STR;
            default:
                return '#ffffff';
        }
    }
}
