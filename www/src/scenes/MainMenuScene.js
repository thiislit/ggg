import { aboveSafeBottom } from '../managers/ScreenFit.js';
import { DataManager } from '../managers/DataManager.js';
import { CONFIG } from '../data/config.js';
import { CampaignManager } from '../managers/CampaignManager.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { APP_VERSION } from '../constants/version.js';
import { PIXEL_SKIN, addPixelFrame, fitText } from '../ui/components/PixelFrame.js';
import { Onboarding } from '../managers/Onboarding.js';
import { UpdateCheck } from '../managers/UpdateCheck.js';
import { checkAchievements } from '../ui/components/AchievementToast.js';
import { AudioManager } from '../managers/AudioManager.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { t, tCount, getLanguage } from '../managers/I18n.js';
import { RoundStreak } from '../managers/RoundStreak.js';
import { createMenuLogo } from '../ui/components/MenuLogo.js';
import { ICON, addIcon, addIconButton } from '../ui/components/PixelIcons.js';

export class MainMenuScene extends Phaser.Scene {
    constructor() {
        super('MainMenuScene');
    }

    async create() {
        this.menuBusy = false; // the scene object is reused: a new visit starts unlocked
        UpdateCheck.check(); // read version.json in the background, used after WHAT'S NEW
        RoundStreak.reset(); // the round streak is per game session
        // Back in the menu, the background is space only (no campaign galaxy or black hole)
        /** @type {any} */ (this.scene.get('BackgroundScene'))?.changeBackground?.(null);
        const { width, height } = this.scale;

        // Background (launched by SplashScene). Launching it again would restart it on every
        // visit: the layers redrawn, rockets and UFOs cut short, the DIM setting undone
        if (!this.scene.isActive('BackgroundScene')) this.scene.launch('BackgroundScene');
        this.scene.sendToBack('BackgroundScene');

        this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');

        // Arrived with an invite link: straight into the friend's room (only once)
        const inviteRoom = this.registry.get('inviteRoom');
        if (inviteRoom) {
            this.registry.remove('inviteRoom');
            CampaignManager.stopCampaign();
            this.scene.start('OnlineLobbyScene', { joinCode: inviteRoom });
            return;
        }

        // Load data
        const playerName = DataManager.getName();
        const bestStreak = DataManager.getBestStreak();

        // Animated logo (the stars are drawn by BackgroundScene, across the whole game)
        this.menuLogo = createMenuLogo(this, width / 2, height * 0.185);

        // Greeting, below the logo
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

        // --- BUTTONS: STORY highlighted; ONLINE and QUICK side by side; PROFILE smaller ---
        this.menuButtons = [];
        const sideX = 165; // two 304 buttons fit side by side in 720

        // 1. STORY MODE (gold, bigger and pulsing)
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

        // 2. ONLINE VERSUS and 3. QUICK PLAY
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

        // 4. EDIT PROFILE
        this.addMenuButton(width / 2, height * 0.64, t('EDIT_PROFILE'), 'SECONDARY', 0.9, () =>
            this.scene.start('ProfileScene')
        );

        // 5. OPTIONS: gear at the bottom left (like in combat)
        const gear = addIconButton(this, 54, aboveSafeBottom(this, height - 12) - 30, ICON.GEAR).on(
            'pointerdown',
            () => {
                AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
                this.tweens.add({ targets: gear, angle: gear.angle + 90, duration: 250 });
                this.scene.launch('SettingsScene');
            }
        );

        // --- LISTEN FOR OPTIONS CLOSING ---
        const settingsScene = this.scene.get('SettingsScene');
        const shownLanguage = getLanguage();
        const onSettingsClosed = () => {
            if (!this.scene.isActive()) return;
            // The language changed in OPTIONS: redraw the menu with the new texts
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

            // Update colors
            this.menuButtons.forEach((btnObj) => {
                if (btnObj.instance && btnObj.instance.scene) {
                    let color;
                    if (btnObj.type === 'PRIMARY') color = c.PRIMARY;
                    else if (btnObj.type === 'SECONDARY') color = c.SECONDARY;
                    else if (btnObj.type === 'GOLD') color = CONFIG.PALETTE.GOLD;

                    if (color) btnObj.instance.setColor(color);
                }
            });

            // Update record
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

        // --- SHOW BEST STREAK ---
        this.recordText = this.add
            .text(0, 0, tCount('RECORD', bestStreak), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '16px',
                color: CONFIG.THEME.PRIMARY_STR,
            })
            .setOrigin(0.5);

        const recordContainer = this.add.container(width / 2, height * 0.76);
        // 16-bit panel; without WebGL, the previous flat drawing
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

        // The record opens STATS (stats and achievements): trophy + arrow inviting a tap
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
        fitText(this.recordText, 260); // so it doesn't collide with the trophy in any language
        this.tweens.add({ targets: statsArrow, x: '+=8', duration: 450, yoyo: true, repeat: -1 });
        recordContainer
            .setSize(380, 70)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => {
                AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
                this.scene.launch('StatsScene');
                this.scene.bringToTop('StatsScene');
            });

        // --- VERSION ---
        this.versionText = this.add
            .text(width - 30, aboveSafeBottom(this, height - 20), `v${APP_VERSION}`, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: CONFIG.FONTS.SIZES.SMALL,
                color: CONFIG.THEME.secondaryStr,
            })
            .setOrigin(1, 1);

        // --- ENTRANCE EFFECT ---
        this.cameras.main.fadeIn(500, 0, 0, 0);

        // Player who updated the game: show what's new once. Then the "new version" notice,
        // then pending achievements (e.g. story completed), without overlapping.
        const news = await Onboarding.takeWhatsNew(
            APP_VERSION,
            Onboarding.returningAtLaunch // not hasSeenIntro(): a new player has just seen the intro
        );
        if (news.length && this.sys.isActive()) {
            this.time.delayedCall(600, () => {
                this.scene.launch('WhatsNewScene', { entries: news });
                this.scene.bringToTop('WhatsNewScene');
                this.scene
                    .get('WhatsNewScene')
                    .events.once('shutdown', () => this.sys.isActive() && this.showUpdateNotice());
            });
        } else {
            this.time.delayedCall(800, () => this.showUpdateNotice());
        }

        // --- DEVELOPER SHORTCUTS: only with ?dev in the URL (never for players) ---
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
     * Menu button: slides in (one after another) and, when tapped, blinks
     * like arcade machines before acting.
     * @param {string} type 'GOLD' | 'PRIMARY' | 'SECONDARY' (to recolor when the theme changes)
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
                    // Stays locked: every menu button leaves the screen, and a second tap
                    // during the exit fade would start another mode on top of this one
                    onComplete: () => action(),
                });
            },
            scale
        );
        const index = this.menuButtons.length;
        this.menuButtons.push({ instance: button, type });

        // Staggered entrance, alternating sides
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

    /** "New version" window if version.json announces one; achievements come after it. */
    async showUpdateNotice() {
        const notice = await UpdateCheck.pendingNotice();
        if (!this.sys.isActive()) return;
        if (!notice) {
            checkAchievements(this);
            return;
        }
        this.scene.launch('UpdateScene', notice);
        this.scene.bringToTop('UpdateScene');
        this.scene
            .get('UpdateScene')
            .events.once('shutdown', () => this.sys.isActive() && checkAchievements(this));
    }

    startDevCampaign(level) {
        console.warn(`[DEV] Starting Campaign Level ${level}`);
        CampaignManager.startCampaign();
        CampaignManager.state.currentLevel = level;
        this.goToGame();
    }

    goToGame() {
        // Faster professional exit transition (400ms)
        this.cameras.main.fadeOut(400, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => {
            // Small safety delay (50ms) to ensure full black
            this.time.delayedCall(50, () => {
                this.scene.start('GameScene');
            });
        });
    }
}
