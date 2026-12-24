import { aboveSafeBottom } from '../managers/ScreenFit.js';
import { DataManager } from '../managers/DataManager.js';
import { CONFIG } from '../data/config.js';
import { CampaignManager } from '../managers/CampaignManager.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { APP_VERSION } from '../constants/version.js';
import { PIXEL_SKIN, addPixelFrame, fitText } from '../ui/components/PixelFrame.js';
import { Onboarding } from '../managers/Onboarding.js';
import { checkAchievements } from '../ui/components/AchievementToast.js';
import { AudioManager } from '../managers/AudioManager.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { t, getLanguage } from '../managers/I18n.js';
import { RoundStreak } from '../managers/RoundStreak.js';
import { createMenuLogo } from '../ui/components/MenuLogo.js';
import { ICON, addIcon, addIconButton } from '../ui/components/PixelIcons.js';

export class MainMenuScene extends Phaser.Scene {
    constructor() {
        super('MainMenuScene');
    }

    async create() {
        RoundStreak.reset(); // la racha de rondas es por sesión de juego
        // Al volver al menú, el fondo es solo el espacio (sin la galaxia o el agujero negro de campaña)
        /** @type {any} */ (this.scene.get('BackgroundScene'))?.changeBackground?.(null);
        const { width, height } = this.scale;

        // Lanzar fondo (Estático)
        this.scene.launch('BackgroundScene');
        this.scene.sendToBack('BackgroundScene');

        this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');

        // Llegó con un link de invitación: directo a la sala del amigo (una sola vez)
        const inviteRoom = this.registry.get('inviteRoom');
        if (inviteRoom) {
            this.registry.remove('inviteRoom');
            CampaignManager.stopCampaign();
            this.scene.start('OnlineLobbyScene', { joinCode: inviteRoom });
            return;
        }

        // Cargamos datos
        const playerName = DataManager.getName();
        const bestStreak = DataManager.getBestStreak();

        // Logo animado (las estrellas las pone BackgroundScene, en todo el juego)
        this.menuLogo = createMenuLogo(this, width / 2, height * 0.185);

        // Saludo, debajo del logo
        this.playerText = this.add
            .text(width / 2, height * 0.325, t('HELLO', { NAME: playerName }), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '16px',
                color: CONFIG.COLORS.TEXT_MAIN,
                stroke: '#000000',
                strokeThickness: 6,
                align: 'center',
                wordWrap: { width: width * 0.9 },
            })
            .setOrigin(0.5);

        // --- BOTONES: HISTORIA destacado; ONLINE y RÁPIDO lado a lado; PERFIL más pequeño ---
        this.menuButtons = [];
        const sideX = 165; // dos botones de 304 caben lado a lado en 720

        // 1. STORY MODE (dorado, más grande y latiendo)
        const storyBtn = this.addMenuButton(
            width / 2,
            height * 0.42,
            t('STORY_MODE'),
            'GOLD',
            1.15,
            () => {
                CampaignManager.startCampaign();
                this.goToGame();
            }
        );
        this.tweens.add({
            targets: storyBtn,
            scale: 1.2,
            duration: 700,
            delay: 1400,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
        });

        // 2. ONLINE VERSUS y 3. QUICK PLAY
        this.addMenuButton(
            width / 2 - sideX,
            height * 0.535,
            t('ONLINE_VERSUS'),
            'PRIMARY',
            1,
            () => {
                CampaignManager.stopCampaign();
                this.scene.start('OnlineLobbyScene');
            }
        );
        this.addMenuButton(width / 2 + sideX, height * 0.535, t('QUICK_PLAY'), 'PRIMARY', 1, () => {
            CampaignManager.stopCampaign();
            this.goToGame();
        });

        // 4. EDITAR PERFIL
        this.addMenuButton(width / 2, height * 0.64, t('EDIT_PROFILE'), 'SECONDARY', 0.9, () =>
            this.scene.start('ProfileScene')
        );

        // 5. OPCIONES: engranaje abajo a la izquierda (como en el combate)
        const gear = addIconButton(this, 54, aboveSafeBottom(this, height - 12) - 30, ICON.GEAR).on(
            'pointerdown',
            () => {
                AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
                this.tweens.add({ targets: gear, angle: gear.angle + 90, duration: 250 });
                this.scene.launch('SettingsScene');
            }
        );

        // --- ESCUCHAR CIERRE DE OPCIONES ---
        const settingsScene = this.scene.get('SettingsScene');
        const shownLanguage = getLanguage();
        const onSettingsClosed = () => {
            if (!this.scene.isActive()) return;
            // Cambió el idioma en OPTIONS: redibujar el menú con los textos nuevos
            if (getLanguage() !== shownLanguage) {
                this.scene.restart();
                return;
            }

            const newName = DataManager.getName();
            const c = CONFIG.THEME;
            this.menuLogo?.getData('applyTheme')?.();

            if (this.playerText && this.playerText.active) {
                this.playerText.setText(t('HELLO', { NAME: newName })).setFill(c.PRIMARY_STR);
            }

            // Actualizar colores
            this.menuButtons.forEach((btnObj) => {
                if (btnObj.instance && btnObj.instance.scene) {
                    let color;
                    if (btnObj.type === 'PRIMARY') color = c.PRIMARY;
                    else if (btnObj.type === 'SECONDARY') color = c.SECONDARY;
                    else if (btnObj.type === 'GOLD') color = CONFIG.PALETTE.GOLD;

                    if (color) btnObj.instance.setColor(color);
                }
            });

            // Actualizar récord
            if (this.recordText && this.recordText.active) {
                this.recordText.setFill(c.PRIMARY_STR);
            }
            this.recordFrame?.setTint(c.PRIMARY);
            if (this.recordBg && this.recordBg.active) {
                this.recordBg.clear();
                this.recordBg.fillStyle(0x000000, 0.7);
                this.recordBg.fillRoundedRect(-150, -25, 300, 50, CONFIG.UI.BUTTON_RADIUS);
                this.recordBg.lineStyle(2, c.PRIMARY);
                this.recordBg.strokeRoundedRect(-150, -25, 300, 50, CONFIG.UI.BUTTON_RADIUS);
            }

            if (this.versionText && this.versionText.active) {
                this.versionText.setFill(c.SECONDARY_STR);
            }
        };

        settingsScene.events.on('settings-closed', onSettingsClosed);

        this.events.once('shutdown', () => {
            settingsScene.events.off('settings-closed', onSettingsClosed);
        });

        // --- MOSTRAR MEJOR RACHA ---
        this.recordText = this.add
            .text(0, 0, t('RECORD', { N: bestStreak }), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '16px',
                color: CONFIG.THEME.PRIMARY_STR,
            })
            .setOrigin(0.5);

        const recordContainer = this.add.container(width / 2, height * 0.76);
        // Panel 16 bits; sin WebGL, el dibujo plano anterior
        this.recordFrame = addPixelFrame(
            this,
            PIXEL_SKIN.PANEL,
            0,
            0,
            330,
            60,
            CONFIG.THEME.PRIMARY,
            3
        );
        if (!this.recordFrame) {
            this.recordBg = this.add.graphics();
            this.recordBg.fillStyle(0x000000, 0.7);
            this.recordBg.fillRoundedRect(-150, -25, 300, 50, CONFIG.UI.BUTTON_RADIUS);
            this.recordBg.lineStyle(2, CONFIG.THEME.PRIMARY);
            this.recordBg.strokeRoundedRect(-150, -25, 300, 50, CONFIG.UI.BUTTON_RADIUS);
        }

        recordContainer.add([this.recordFrame || this.recordBg, this.recordText]);

        // El récord abre STATS (estadísticas y logros): trofeo + flecha que invita a tocar
        const trophy = addIcon(this, -140, -1, ICON.TROPHY, 2);
        const statsArrow = this.add
            .text(185, 0, '►', {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '16px',
                color: CONFIG.THEME.PRIMARY_STR,
            })
            .setOrigin(0.5);
        recordContainer.add([trophy, statsArrow]);
        this.recordText.setX(14);
        fitText(this.recordText, 260); // que no choque con el trofeo en ningún idioma
        this.tweens.add({ targets: statsArrow, x: '+=8', duration: 450, yoyo: true, repeat: -1 });
        recordContainer
            .setSize(380, 70)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => {
                AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
                this.scene.launch('StatsScene');
                this.scene.bringToTop('StatsScene');
            });

        // --- VERSIÓN ---
        this.versionText = this.add
            .text(width - 30, aboveSafeBottom(this, height - 20), `v${APP_VERSION}`, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: CONFIG.FONTS.SIZES.SMALL,
                color: CONFIG.THEME.secondaryStr,
            })
            .setOrigin(1, 1);

        // --- EFECTO DE ENTRADA PROFESIONAL ---
        this.cameras.main.fadeIn(500, 0, 0, 0);

        // Jugador que actualizó el juego: enseñar las novedades una vez.
        // Los logros pendientes (p. ej. historia completada) se avisan después, sin taparse.
        const news = await Onboarding.takeWhatsNew(APP_VERSION, DataManager.hasSeenIntro());
        if (news.length && this.sys.isActive()) {
            this.time.delayedCall(600, () => {
                this.scene.launch('WhatsNewScene', { entries: news });
                this.scene.bringToTop('WhatsNewScene');
                this.scene
                    .get('WhatsNewScene')
                    .events.once('shutdown', () => this.sys.isActive() && checkAchievements(this));
            });
        } else {
            this.time.delayedCall(800, () => checkAchievements(this));
        }

        // --- ATAJOS DE DESARROLLO: solo con ?dev en la dirección (nunca para jugadores) ---
        if (!new URLSearchParams(window.location.search).has('dev')) return;
        this.input.keyboard.on('keydown-ONE', () => this.startDevCampaign(1));
        this.input.keyboard.on('keydown-TWO', () => this.startDevCampaign(2));
        this.input.keyboard.on('keydown-THREE', () => this.startDevCampaign(3));
        this.input.keyboard.on('keydown-E', () => {
            console.warn('[DEV] Jumping to EpilogueScene');
            this.scene.start('EpilogueScene');
        });
    }

    /**
     * Botón del menú: entra deslizándose (uno tras otro) y, al tocarlo, parpadea
     * como en las máquinas arcade antes de actuar.
     * @param {string} type 'GOLD' | 'PRIMARY' | 'SECONDARY' (para recolorear al cambiar el tema)
     */
    addMenuButton(x, y, label, type, scale, action) {
        const colors = {
            GOLD: CONFIG.PALETTE.GOLD,
            PRIMARY: CONFIG.THEME.PRIMARY,
            SECONDARY: CONFIG.THEME.SECONDARY,
        };
        const button = new RetroButton(
            this,
            x,
            y,
            label,
            colors[type],
            () => {
                if (this.menuBusy) return;
                this.menuBusy = true;
                this.tweens.add({
                    targets: button,
                    alpha: 0.2,
                    duration: 50,
                    yoyo: true,
                    repeat: 2,
                    onComplete: () => {
                        this.menuBusy = false;
                        action();
                    },
                });
            },
            scale
        );
        const index = this.menuButtons.length;
        this.menuButtons.push({ instance: button, type });

        // Entrada escalonada, alternando lados
        const fromX = index % 2 === 0 ? -400 : this.scale.width + 400;
        button.setX(fromX).setAlpha(0);
        this.tweens.add({
            targets: button,
            x,
            alpha: 1,
            duration: 450,
            delay: 500 + index * 110,
            ease: 'Back.easeOut',
        });
        return button;
    }

    startDevCampaign(level) {
        console.warn(`[DEV] Starting Campaign Level ${level}`);
        CampaignManager.startCampaign();
        CampaignManager.state.currentLevel = level;
        this.goToGame();
    }

    goToGame() {
        // Transición de salida profesional más rápida (400ms)
        this.cameras.main.fadeOut(400, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => {
            // Pequeño delay de seguridad (50ms) para asegurar negro total
            this.time.delayedCall(50, () => {
                this.scene.start('GameScene');
            });
        });
    }
}
