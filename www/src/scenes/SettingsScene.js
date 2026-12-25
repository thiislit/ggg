import { aboveSafeBottom } from '../managers/ScreenFit.js';
import { DataManager } from '../managers/DataManager.js';
import { AudioManager } from '../managers/AudioManager.js';
import { CONFIG } from '../data/config.js';
import { CREDITS } from '../data/Credits.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { OptionRow, SwitchRow, SelectorRow } from '../ui/components/OptionRow.js';
import { Slider } from '../ui/components/Slider.js';
import { PIXEL_SKIN, addPixelFrame, labelStyleFor } from '../ui/components/PixelFrame.js';
import { t, tValue, getLanguage, LANGUAGES } from '../managers/I18n.js';
import { createSpaceParallax } from '../ui/components/SpaceParallax.js';
import { playSynth } from '../managers/SynthSound.js';

/** Value color of each difficulty in OPTIONS. */
const DIFFICULTY_COLORS = {
    EASY: CONFIG.PALETTE.DIFF_EASY_STR,
    MEDIUM: CONFIG.PALETTE.DIFF_MEDIUM_STR,
    HARD: CONFIG.PALETTE.DIFF_HARD_STR,
};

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
        const rowStep = height * 0.056; // 8 rows: sound, vibration, motion, background, theme, difficulty, online, language
        const rowY = (i) => startY + rowStep * i;

        const muteRow = new SwitchRow(this, {
            y: rowY(0),
            label: t('MUTE_GAME'),
            value: DataManager.isMuted(),
            onChange: (on) => {
                this.sound.mute = on;
                DataManager.setIsMuted(on);
            },
        });

        const vibrateRow = new SwitchRow(this, {
            y: rowY(1),
            label: t('VIBRATION'),
            value: DataManager.isVibrateEnabled(),
            onChange: (on) => {
                DataManager.setVibrate(on);
                if (on && navigator.vibrate) navigator.vibrate(50);
            },
        });

        const motionRow = new SwitchRow(this, {
            y: rowY(2),
            label: t('REDUCE_MOTION'),
            value: DataManager.isReducedMotion(),
            onChange: (on) => DataManager.setReducedMotion(on),
        });

        const dimRow = new SwitchRow(this, {
            y: rowY(3),
            label: t('BG_DIM'),
            value: DataManager.isBgDim(),
            onChange: (on) => {
                DataManager.setBgDim(on);
                this.backgroundScene()?.applyDim(on);
            },
        });

        const themes = [
            { value: ASSET_KEYS.IMAGES.BG_GREEN, text: t('THEME_GREEN') },
            { value: ASSET_KEYS.IMAGES.BG_PURPLE, text: t('THEME_PURPLE') },
            { value: ASSET_KEYS.IMAGES.BG_BLUE, text: t('THEME_BLUE') },
        ];
        const themeIndex = themes.findIndex((theme) => theme.value === currentBgId);
        const themeRow = new SelectorRow(this, {
            y: rowY(4),
            label: t('BG_THEME'),
            options: themes,
            index: themeIndex === -1 ? 1 : themeIndex,
            onChange: ({ value: themeId }) => {
                CONFIG.THEME.setFromPalette(themeId);
                DataManager.setBgTheme(themeId);
                this.backgroundScene()?.changeBackground?.(themeId);
                this.space.setTheme(themeId);
                this.refreshUIColors();
            },
        });

        const difficulties = ['EASY', 'MEDIUM', 'HARD'].map((value) => ({
            value,
            text: tValue('DIFF', value),
            color: DIFFICULTY_COLORS[value],
        }));
        const diffIndex = difficulties.findIndex((d) => d.value === DataManager.getDifficulty());
        const diffRow = new SelectorRow(this, {
            y: rowY(5),
            label: t('DIFFICULTY'),
            options: difficulties,
            index: diffIndex === -1 ? 1 : diffIndex,
            onChange: ({ value }) => DataManager.setDifficulty(value),
        });

        const onlineRow = this.createOnlineRow(rowY(6));

        // Language: ‹ ENGLISH ›. When changed, OPTIONS is redrawn in the new language
        const langRow = new SelectorRow(this, {
            y: rowY(7),
            label: t('LANGUAGE'),
            options: LANGUAGES.map((language) => ({ value: language.code, text: language.name })),
            index: LANGUAGES.findIndex((language) => language.code === getLanguage()),
            valueSize: '12px',
            onChange: async ({ value }) => {
                await DataManager.setLanguage(value);
                this.scene.restart();
            },
        });

        this.rows = [muteRow, vibrateRow, motionRow, dimRow, themeRow, diffRow, onlineRow, langRow];

        // BACK button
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
            playSynth(this, 'back');
            this.events.emit('settings-closed');
            this.scene.stop();
        });

        // Footer: privacy policy, feedback and credits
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
            .text(width / 2, aboveSafeBottom(this, height - 30), t('FEEDBACK'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '12px',
                color: CONFIG.PALETTE.DIM_STR,
            })
            .setOrigin(0.5, 1)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => {
                AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
                this.scene.launch('FeedbackScene');
                this.scene.bringToTop('FeedbackScene');
            });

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
        this.musicSlider.refreshColors();
        this.sfxSlider.refreshColors();
        this.rows.forEach((row) => row.refreshColors());
        this.closeBtn.setFill(c.PRIMARY_STR);
    }

    /**
     * ONLINE row: a button that opens the ONLINE panel (voice on/off, microphone,
     * test, rival volume and photo sharing).
     * @param {number} y
     * @returns {OptionRow}
     */
    createOnlineRow(y) {
        const row = new OptionRow(this, y, t('ONLINE'));
        const { width } = this.scale;
        // 16-bit button (like all the game's buttons) so it's clear it opens a panel
        const VOICE_BTN = { w: 150, h: 46 };
        const voiceBtn = this.add.container(width / 2 + 110, y);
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
                color: CONFIG.THEME.PRIMARY_STR,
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
        row.label.setInteractive({ useHandCursor: true }).on('pointerdown', openVoice);
        return row;
    }

    backgroundScene() {
        return /** @type {import('./BackgroundScene.js').BackgroundScene} */ (
            this.scene.get('BackgroundScene')
        );
    }
}
