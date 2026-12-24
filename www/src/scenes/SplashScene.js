import { CONFIG } from '../data/config.js';
import { AudioManager } from '../managers/AudioManager.js';
import { ASSETS } from '../data/AssetManifest.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { DataManager } from '../managers/DataManager.js';
import { CampaignManager } from '../managers/CampaignManager.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { getSafeInsets } from '../managers/ScreenFit.js';
import { loadCustomAvatarTexture } from '../managers/CustomAvatar.js';
import { Onboarding } from '../managers/Onboarding.js';
import { StatsManager } from '../managers/StatsManager.js';
import { readInviteCode } from '../managers/ShareManager.js';
import { t } from '../managers/I18n.js';

export class SplashScene extends Phaser.Scene {
    constructor() {
        super('SplashScene');
    }

    preload() {
        const { width, height } = this.scale;

        // --- TITLE (while loading) ---
        this.tempTitle = this.createRingTitle(width / 2, height * 0.3);

        // --- RETRO-STYLED LOADING BAR ---
        const progressBarWidth = 320;
        const progressBarHeight = 24;
        const x = width / 2 - progressBarWidth / 2;
        const y = height / 2 + 100;

        // Bar background (pixelated frame)
        const progressBox = this.add.graphics();
        progressBox.lineStyle(4, 0x555555, 1);
        progressBox.strokeRect(x, y, progressBarWidth, progressBarHeight);
        progressBox.fillStyle(0x000000, 0.8);
        progressBox.fillRect(x, y, progressBarWidth, progressBarHeight);

        const progressBar = this.add.graphics();

        this.load.on('progress', (value) => {
            progressBar.clear();

            // Bar color (retro neon cyan)
            progressBar.fillStyle(CONFIG.COLORS.P1_BLUE, 1);

            // Draw a segmented bar (block style)
            const padding = 4;
            const fullWidth = (progressBarWidth - padding * 2) * value;
            const segmentWidth = 10;
            const numSegments = Math.floor(fullWidth / segmentWidth);

            for (let i = 0; i < numSegments; i++) {
                progressBar.fillRect(
                    x + padding + i * segmentWidth,
                    y + padding,
                    segmentWidth - 2,
                    progressBarHeight - padding * 2
                );
            }
        });

        this.load.on('complete', () => {
            this.time.delayedCall(500, () => {
                this.tweens.add({
                    targets: [progressBar, progressBox],
                    alpha: 0,
                    duration: 300,
                    onComplete: () => {
                        progressBar.destroy();
                        progressBox.destroy();
                    },
                });
            });
        });

        // --- DYNAMIC LOADING FROM THE MANIFEST ---

        // 1. External scripts
        this.load.script(
            'webfont',
            'https://ajax.googleapis.com/ajax/libs/webfont/1.6.26/webfont.js'
        );

        // 2. Audio (SFX, music, fatalities, etc.)
        Object.values(ASSETS.AUDIO)
            .flat()
            .forEach((audio) => {
                this.load.audio(audio.key, audio.path);
            });

        // 3. Images (avatars, UI)
        Object.values(ASSETS.IMAGES)
            .flat()
            .forEach((img) => {
                this.load.image(img.key, img.path);
            });

        // 4. Spritesheets
        ASSETS.SPRITESHEETS.forEach((sheet) => {
            this.load.spritesheet(sheet.key, sheet.path, sheet.config);
        });
    }

    async create() {
        // Initialize all game data from storage
        await DataManager.init();
        // The player's own photo (pixel art) ready before any scene draws it
        await loadCustomAvatarTexture(this);
        // tips already seen, last version opened, and whether this player had played before
        await Onboarding.init({ returningPlayer: DataManager.hasSeenIntro() });
        await StatsManager.init(); // stats and achievements

        // Initialize the color theme before anything is drawn
        const savedBg = DataManager.getBgTheme();
        CONFIG.THEME.setFromPalette(savedBg);

        // Initialize mute state
        this.sound.mute = DataManager.isMuted();

        // Initialize the audio manager
        await AudioManager.init(this);

        // Start the animated background in parallel
        this.scene.launch('BackgroundScene');
        this.scene.sendToBack('BackgroundScene');
        this.scene.bringToTop();

        // --- SAFE AREA (notch / camera / gesture bar), in game units ---
        const updateSafeArea = () => {
            const insets = getSafeInsets();
            this.game.registry.set('safeTop', insets.top);
            this.game.registry.set('safeBottom', insets.bottom);
        };
        updateSafeArea();
        // Capacitor publishes the areas a moment after the page loads
        this.time.delayedCall(400, updateSafeArea);
        window.addEventListener('resize', updateSafeArea);

        this.sound.pauseOnBlur = false;

        const unlockAudio = () => {
            // Only Web Audio has `context`; with HTML5 audio it does not exist and there is nothing to unlock
            const audioContext = /** @type {Phaser.Sound.WebAudioSoundManager} */ (this.sound)
                .context;
            if (audioContext && audioContext.state === 'suspended') {
                audioContext.resume();
            }

            // Smart logic: only play in scenes that allow music
            // const activeKey = this.scene.key; // SplashScene
            // Or we can check the global scene manager
            const currentScenes = this.game.scene.getScenes(true);
            const isStoryActive = currentScenes.some((s) => s.scene.key === 'StoryScene');
            const isProfileActive = currentScenes.some((s) => s.scene.key === 'ProfileScene');

            if (!isStoryActive && !isProfileActive) {
                if (
                    !this.sound.get(ASSET_KEYS.AUDIO.MUSIC_BGM) ||
                    !this.sound.get(ASSET_KEYS.AUDIO.MUSIC_BGM).isPlaying
                ) {
                    AudioManager.playMusic(this, ASSET_KEYS.AUDIO.MUSIC_BGM);
                }
            }

            removeAudioListeners();
        };

        const removeAudioListeners = () => {
            document.removeEventListener('click', unlockAudio);
            document.removeEventListener('touchstart', unlockAudio);
        };

        document.addEventListener('click', unlockAudio);
        document.addEventListener('touchstart', unlockAudio);

        // Mandatory cleanup when leaving the scene
        this.events.once('shutdown', removeAudioListeners);

        // --- AUTO-JUMP DEBUG LOGIC ---
        const urlParams = new URLSearchParams(window.location.search);

        // Invite link (?room=12345): the main menu goes straight into that room.
        // It is removed from the address bar so reloading does not join again.
        const inviteCode = readInviteCode(window.location.search);
        if (inviteCode) {
            this.registry.set('inviteRoom', inviteCode);
            urlParams.delete('room');
            const rest = urlParams.toString();
            window.history.replaceState(
                null,
                '',
                window.location.pathname + (rest ? '?' + rest : '') + window.location.hash
            );
        }

        // RESET MODE (for development)
        if (urlParams.has('reset')) {
            console.warn('RESETTING GAME DATA...');
            DataManager.clear();
            // Or simply continue as a new user:
        }

        // --- CREATE GLOBAL ANIMATIONS ---
        const allAnims = [
            {
                key: ASSET_KEYS.ANIMATIONS.ANIM_EARTH,
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_TIERRA,
                endFrame: 399,
            },
            {
                key: ASSET_KEYS.ANIMATIONS.ANIM_MARS,
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_MARS,
                endFrame: 399,
            },
            {
                key: ASSET_KEYS.ANIMATIONS.ANIM_KEPLER,
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_KEPLER,
                endFrame: 399,
            },
            {
                key: ASSET_KEYS.ANIMATIONS.ANIM_NEBULA,
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_NEBULA,
                endFrame: 399,
            },
            {
                key: ASSET_KEYS.ANIMATIONS.ANIM_ZORG_PLANET,
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_ZORG,
                endFrame: 399,
            },
            {
                key: ASSET_KEYS.ANIMATIONS.ANIM_CAMPAIGN_STAR,
                texture: ASSET_KEYS.SPRITESHEETS.CAMPAIGN_STAR,
                endFrame: 99,
                frameRate: 20,
            },
            {
                key: ASSET_KEYS.ANIMATIONS.ANIM_CAMPAIGN_GALAXY_PURPLE,
                texture: ASSET_KEYS.SPRITESHEETS.CAMPAIGN_GALAXY_PURPLE,
                endFrame: 399,
                frameRate: 20,
            },
            {
                key: ASSET_KEYS.ANIMATIONS.ANIM_CAMPAIGN_BLACKHOLE,
                texture: ASSET_KEYS.SPRITESHEETS.CAMPAIGN_BLACKHOLE,
                endFrame: 224,
                frameRate: 15,
            },
            {
                key: ASSET_KEYS.ANIMATIONS.GALAXY_SPIN,
                texture: ASSET_KEYS.SPRITESHEETS.STORY_GALAXY_ANIM,
                endFrame: 399,
            },
        ];

        allAnims.forEach((anim) => {
            if (!this.anims.exists(anim.key)) {
                this.anims.create({
                    key: anim.key,
                    frames: this.anims.generateFrameNumbers(anim.texture, {
                        start: 0,
                        end: anim.endFrame,
                    }),
                    frameRate: anim.frameRate || 15,
                    repeat: -1,
                });
            }
        });

        // Keep planet_rotate as an alias for Earth for compatibility
        if (!this.anims.exists(ASSET_KEYS.ANIMATIONS.PLANET_ROTATE)) {
            this.anims.create({
                key: ASSET_KEYS.ANIMATIONS.PLANET_ROTATE,
                frames: this.anims.generateFrameNumbers(ASSET_KEYS.SPRITESHEETS.PLANET_TIERRA, {
                    start: 0,
                    end: 399,
                }),
                frameRate: 15,
                repeat: -1,
            });
        }

        // ?level= parameter
        const startLevel = urlParams.get('level');
        if (startLevel) {
            this.time.delayedCall(200, () => {
                CampaignManager.startCampaign();
                CampaignManager.state.currentLevel = parseInt(startLevel, 10);
                this.scene.start('GameScene');
            });
            return;
        }

        // ?scene= parameter
        const startScene = urlParams.get('scene');
        if (startScene) {
            this.time.delayedCall(200, () => {
                switch (startScene) {
                    case 'story':
                        this.scene.start('StoryScene');
                        break;
                    case 'menu':
                        this.scene.start('MainMenuScene');
                        break;
                    case 'game':
                        this.scene.start('GameScene');
                        break;
                    case 'profile':
                        this.scene.start('ProfileScene');
                        break;
                    case 'gameover':
                        this.scene.start('GameOverScene', {
                            winner: 'ZORG',
                            streak: 5,
                            isNewRecord: true,
                        });
                        break;
                    case 'settings':
                        this.scene.start('SettingsScene');
                        break;
                    case 'epilogue':
                        this.scene.start('EpilogueScene');
                        break;
                }
            });
            return;
        }

        // Safety check: if WebFont did not load (offline), start anyway
        if (typeof WebFont === 'undefined') {
            console.warn('WebFont no disponible. Iniciando modo offline.');
            this.buildScene();
        } else {
            WebFont.load({
                google: { families: ['Press Start 2P'] },
                active: () => {
                    this.time.delayedCall(100, () => this.buildScene());
                },
                inactive: () => {
                    console.warn('Font inactive. Starting fallback.');
                    this.buildScene();
                },
                timeout: 2000,
            });
        }
    }

    createRingTitle(x, y) {
        const container = this.add.container(x, y);
        const radius = 160;
        const fontSize = '48px';
        // White letters: the color cycle tints them (a tint can only darken a color),
        // and the dark outline keeps them readable over the moving space background
        const color = '#ffffff';

        // --- DARK DISC + CONCENTRIC RINGS (crisp, solid opacities to avoid blur) ---
        const rings = this.add.graphics();
        rings.fillStyle(0x000000, 0.45);
        rings.fillCircle(0, 0, radius + 44);

        rings.lineStyle(8, 0xffffff, 0.18);
        rings.strokeCircle(0, 0, radius + 44);

        rings.lineStyle(4, 0xffffff, 0.1);
        rings.strokeCircle(0, 0, radius + 60);

        rings.lineStyle(2, 0xffffff, 0.06);
        rings.strokeCircle(0, 0, radius + 74);

        container.add(rings);

        const letterSpacingAngle = 17;

        const wordsData = [
            { text: t('SPLASH_ROCK'), angle: -90 },
            { text: t('SPLASH_PAPER'), angle: 10 },
            { text: t('SPLASH_SCISSORS'), angle: 144 },
        ];

        wordsData.forEach((item) => {
            const word = item.text;
            const wordCenterAngle = item.angle;
            const centerIndex = (word.length - 1) / 2;

            for (let i = 0; i < word.length; i++) {
                const offset = (i - centerIndex) * letterSpacingAngle;
                const finalAngleDeg = wordCenterAngle + offset;
                const finalAngleRad = Phaser.Math.DegToRad(finalAngleDeg);

                const tx = Math.cos(finalAngleRad) * radius;
                const ty = Math.sin(finalAngleRad) * radius;

                const char = word[i];
                const letter = this.add
                    .text(tx, ty, char, {
                        fontFamily: CONFIG.FONTS.MAIN,
                        fontSize: fontSize,
                        color: color,
                        stroke: '#14101e',
                        strokeThickness: 8,
                    })
                    .setOrigin(0.5)
                    .setRotation(finalAngleRad + Math.PI / 2)
                    .setShadow(4, 4, '#000000', 0, false, true);

                container.add(letter);
            }
        });

        return container;
    }

    buildScene() {
        const { width, height } = this.scale;

        if (this.tempTitle) this.tempTitle.destroy();

        this.cameras.main.setBackgroundColor(CONFIG.COLORS.BG_DARK);
        this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');

        const title = this.createRingTitle(width / 2, height * 0.3);

        this.tweens.add({
            targets: title,
            angle: 360,
            duration: 16000,
            repeat: -1,
            ease: 'Linear',
        });

        this.tweens.add({
            targets: title,
            scale: 1.1,
            duration: 1500,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
        });

        // Neon effect
        const colorCycle = { h: 0.33 };
        this.tweens.add({
            targets: colorCycle,
            h: 0.4,
            duration: 4000,
            yoyo: true,
            repeat: -1,
            onUpdate: () => {
                const color = Phaser.Display.Color.HSVToRGB(colorCycle.h, 1, 1).color;
                title.list.forEach((child) => {
                    const tintable = /** @type {Phaser.GameObjects.Text} */ (child);
                    if (tintable.setTint) tintable.setTint(color);
                });
            },
        });

        // PREMIUM START BUTTON (arcade style with blinking)
        const startBtn = new RetroButton(
            this,
            width / 2,
            height * 0.63,
            t('TAP_TO_START'),
            CONFIG.COLORS.P1_BLUE,
            () => {
                // Faster professional exit transition (400ms)
                this.cameras.main.fadeOut(400, 0, 0, 0);
                this.cameras.main.once('camerafadeoutcomplete', () => {
                    // Small safety delay (50ms) to ensure full black
                    this.time.delayedCall(50, () => {
                        if (!DataManager.hasSeenIntro()) {
                            this.scene.start('StoryScene');
                        } else {
                            this.scene.start('ProfileScene');
                        }
                    });
                });
            }
        );

        // Add classic arcade-style blinking
        this.tweens.add({
            targets: startBtn,
            alpha: 0.3,
            duration: 600,
            yoyo: true,
            repeat: -1,
            ease: 'Steps(1)', // Abrupt change for retro style
        });

        // First time the game opens: choose the language (it can be changed in OPTIONS).
        // When choosing, the start screen is redrawn in that language.
        if (!DataManager.hasChosenLanguage()) {
            this.scene.launch('LanguageScene');
            this.scene.bringToTop('LanguageScene');
            this.scene
                .get('LanguageScene')
                .events.once('language-chosen', () => this.scene.restart());
        }
    }
}
