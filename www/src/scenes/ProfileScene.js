import { DataManager } from '../managers/DataManager.js';
import { CONFIG } from '../data/config.js';
import { AudioManager } from '../managers/AudioManager.js';
import { GAME_DATA } from '../data/GameData.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { ArrowSelector } from '../ui/components/ArrowSelector.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { belowSafeTop } from '../managers/ScreenFit.js';
import {
    PIXEL_SKIN,
    addPixelFrame,
    addPixelImage,
    labelStyleFor,
} from '../ui/components/PixelFrame.js';
import { CUSTOM_AVATAR_KEY } from '../managers/CustomAvatar.js';
import { showTip } from '../ui/components/TipBubble.js';
import { TIPS } from '../managers/Onboarding.js';
import { checkAchievements } from '../ui/components/AchievementToast.js';
import { t, tValue } from '../managers/I18n.js';
import { createSpaceParallax } from '../ui/components/SpaceParallax.js';
import { ICON, addIcon } from '../ui/components/PixelIcons.js';

export class ProfileScene extends Phaser.Scene {
    constructor() {
        super('ProfileScene');
    }

    init(data) {
        this.fromStory = data && data.fromStory ? true : false;
    }

    async create() {
        const { width, height } = this.scale;
        const colors = CONFIG.THEME;

        // 1. Solid background
        this.add.rectangle(0, 0, width, height, colors.BG, 1).setOrigin(0).setDepth(-100);
        createSpaceParallax(this, DataManager.getBgTheme()); // space sliding by, below everything

        // 2. Top title
        const titleText = this.fromStory ? t('PROFILE_TITLE_NEW') : t('PROFILE_TITLE');
        this.add
            .text(width / 2, belowSafeTop(this, height * 0.07), titleText, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '26px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0.5);

        const centerX = width / 2;

        // --- SECTION A: PLANET (CIRCULAR FIELD) ---
        let currentY = height * 0.2;
        const P = GAME_DATA.PLANETS;
        this.planets = [P.EARTH, P.MARS, P.KEPLER, P.NEBULA];
        let savedPlanet = DataManager.getPlanet();
        this.planetIdx = Math.max(0, this.planets.indexOf(savedPlanet));

        this.planetNameTxt = this.add
            .text(
                centerX,
                currentY - 90,
                t('HOME', { PLANET: tValue('PLANET', this.planets[this.planetIdx]) }),
                {
                    fontFamily: CONFIG.FONTS.MAIN,
                    fontSize: '12px',
                    color: colors.PRIMARY_STR,
                }
            )
            .setOrigin(0.5);

        // Using the new reusable component
        new ArrowSelector(
            this,
            centerX,
            currentY,
            {
                type: 'circular',
                size: 130,
                distance: 120,
            },
            (dir) => this.updatePlanet(dir)
        );

        const initialPlanet = this.planets[this.planetIdx];
        const planetConfigs = {
            [P.EARTH]: {
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_TIERRA,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_EARTH,
            },
            [P.MARS]: {
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_MARS,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_MARS,
            },
            [P.KEPLER]: {
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_KEPLER,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_KEPLER,
            },
            [P.NEBULA]: {
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_NEBULA,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_NEBULA,
            },
            [P.ZORGTROPOLIS]: {
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_ZORG,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_ZORG_PLANET,
            },
        };

        this.planetPreview = this.add
            .sprite(centerX, currentY, planetConfigs[initialPlanet].texture)
            .setDisplaySize(100, 100)
            .play(
                initialPlanet === P.EARTH
                    ? ASSET_KEYS.ANIMATIONS.PLANET_ROTATE
                    : planetConfigs[initialPlanet].anim
            );

        // --- SECTION B: NAME (EDITABLE TEXT WITH OK BUTTON) ---
        currentY += 160;
        const name = DataManager.getName();

        // Label above
        this.add
            .text(centerX, currentY - 50, t('CODENAME'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '12px',
                color: CONFIG.PALETTE.MUTED_STR,
            })
            .setOrigin(0.5);

        // Visual input container
        this.nameFieldY = currentY; // to place the invisible keyboard field
        const inputContainer = this.add.container(centerX, currentY);

        // Text field background
        // (the graphic always stays: it is the touch area; it is only drawn without the 16-bit panel)
        const inputFrame = addPixelFrame(
            this,
            PIXEL_SKIN.PANEL,
            -40,
            0,
            204,
            54,
            colors.PRIMARY,
            3
        );
        const inputBg = this.add.graphics();
        if (!inputFrame) {
            inputBg.fillStyle(0x000000, 0.6);
            inputBg.lineStyle(2, colors.PRIMARY, 0.8);
            inputBg.fillRoundedRect(-140, -25, 200, 50, 8);
            inputBg.strokeRoundedRect(-140, -25, 200, 50, 8);
        }

        // Name text (inside the background)
        this.nameTxt = this.add
            .text(inputFrame ? -124 : -130, 0, name, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '18px',
                color: colors.ACCENT_STR,
            })
            .setOrigin(0, 0.5);

        // OK button next to it
        const okBtn = this.add.container(100, 0);
        const okFrame = addPixelFrame(this, PIXEL_SKIN.BUTTON, 0, 0, 72, 54, colors.PRIMARY, 3);
        const okBg = this.add.graphics();
        if (!okFrame) {
            okBg.fillStyle(colors.PRIMARY, 1);
            okBg.fillRoundedRect(-35, -25, 70, 50, 8);
            okBg.lineStyle(2, 0xffffff, 1);
            okBg.strokeRoundedRect(-35, -25, 70, 50, 8);
        }

        const okTxt = this.add
            .text(0, 0, 'OK', {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '14px',
                color: '#000',
            })
            .setOrigin(0.5);

        okTxt.setColor(labelStyleFor(colors.PRIMARY).fill);
        okBtn.add([okFrame, okBg, okTxt].filter(Boolean));
        okBg.setInteractive(
            new Phaser.Geom.Rectangle(-35, -25, 70, 50),
            Phaser.Geom.Rectangle.Contains
        );

        inputContainer.add([inputFrame, inputBg, this.nameTxt, okBtn].filter(Boolean));

        // --- BLINKING CURSOR ---
        this.cursor = this.add
            .text(0, 0, '_', {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '18px',
                color: colors.ACCENT_STR,
            })
            .setOrigin(0, 0.5)
            .setVisible(false);
        inputContainer.add(this.cursor);

        this.tweens.add({
            targets: this.cursor,
            alpha: 0,
            duration: 500,
            yoyo: true,
            repeat: -1,
            ease: 'Step',
        });

        // Action when pressing the OK button or the name background
        const triggerEdit = () => {
            AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
            this.tweens.add({ targets: okBtn, scale: 0.9, duration: 80, yoyo: true });
            this.startEditingName();
        };

        okBg.on('pointerdown', triggerEdit);
        inputBg.setInteractive(
            new Phaser.Geom.Rectangle(-140, -25, 200, 50),
            Phaser.Geom.Rectangle.Contains
        );
        inputBg.on('pointerdown', triggerEdit);

        // Clear the input when leaving
        this.events.on('shutdown', () => {
            if (this.hiddenInput) {
                this.hiddenInput.remove();
                this.hiddenInput = null;
            }
        });

        // --- SECTION C: AVATAR (SQUARE FIELD) ---
        currentY += 180;
        const A = ASSET_KEYS.IMAGES; // Use ASSET_KEYS.IMAGES directly
        let allPlayerAvatars = [
            A.PLAYER_AVATAR_ALIEN_2,
            A.PLAYER_AVATAR_ALIEN_3,
            A.PLAYER_AVATAR_ALIEN_4,
            A.PLAYER_AVATAR_ALIEN_5,
            A.PLAYER_AVATAR_MICHAEL,
            A.PLAYER_AVATAR_MATEO,
            A.PLAYER_AVATAR_JOHN,
        ];

        // Add Zorg's avatar (alien-1) if the story is completed
        if (DataManager.hasCompletedStory()) {
            allPlayerAvatars.unshift(A.PLAYER_AVATAR_ALIEN_1); // Add at the beginning
        }

        // At the end: your own pixel art photo (📷 ADD PHOTO if there is none yet)
        allPlayerAvatars.push(CUSTOM_AVATAR_KEY);
        this.avatars = allPlayerAvatars;
        let savedAvatar = DataManager.getAvatar();

        // Make sure the saved avatar is valid for the current selection
        // Photo chosen but deleted: go back to the last in-game avatar
        if (savedAvatar === CUSTOM_AVATAR_KEY && !this.textures.exists(CUSTOM_AVATAR_KEY)) {
            savedAvatar = DataManager.getPublicAvatar();
        }
        let initialAvatarIndex = this.avatars.indexOf(savedAvatar);
        if (initialAvatarIndex === -1) {
            // If the saved avatar is not available (e.g. alien-1 before completing the story)
            // or it is an avatar that does not exist, we select the first available avatar.
            initialAvatarIndex = 0;
            // We also update the DataManager so it reflects the available avatar
            DataManager.setAvatar(this.avatars[initialAvatarIndex]);
        }
        this.avatarIdx = initialAvatarIndex;
        this.add
            .text(centerX, currentY - 130, t('UNIT_APPEARANCE'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '12px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0.5);

        new ArrowSelector(
            this,
            centerX,
            currentY,
            {
                type: 'square',
                size: 200,
                distance: 155,
            },
            (dir) => this.updateAvatar(dir)
        );

        this.avatarPreview = this.add
            .image(centerX, currentY, '__DEFAULT')
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => this.isPhotoSelected() && this.openPhoto());
        // No photo yet: invitation to add one
        // (the icon goes separately: the pixel font has no emojis)
        this.photoPlaceholder = this.add.container(centerX, currentY, [
            addIcon(this, 0, -36, ICON.CAMERA, 4),
            this.add
                .text(0, 40, t('ADD_PHOTO'), {
                    fontFamily: CONFIG.FONTS.MAIN,
                    fontSize: '16px',
                    color: colors.PRIMARY_STR,
                    align: 'center',
                    lineSpacing: 8,
                })
                .setOrigin(0.5),
        ]);
        this.photoPlaceholder
            .setSize(180, 180)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => this.openPhoto());
        // With a photo: 📷 button in the corner to change it
        this.photoBadge = this.add.container(centerX + 92, currentY - 92);
        const badgeBg =
            addPixelImage(this, PIXEL_SKIN.ROUND, 0, 0, 2, colors.PRIMARY) ||
            this.add.circle(0, 0, 24, colors.PRIMARY);
        this.photoBadge.add([badgeBg, addIcon(this, 0, -1, ICON.CAMERA, 2)]);
        this.photoBadge
            .setSize(64, 64)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => this.openPhoto());
        this.showAvatar(this.avatars[this.avatarIdx]);
        if (!DataManager.getCustomPhoto()) {
            this.time.delayedCall(900, () =>
                showTip(this, {
                    id: TIPS.PROFILE_PHOTO,
                    x: centerX,
                    y: currentY + 175,
                    arrow: 'up',
                    text: t('TIP_PROFILE_PHOTO'),
                })
            );
        }

        // --- SECTION D: SPECIES (TEXT WITH ARROWS) ---
        currentY += 200;
        const S = GAME_DATA.SPECIES;
        this.speciesList = [S.CYBORG, S.HUMAN, S.ALIEN];
        let savedSpecies = DataManager.getSpecies();
        this.speciesIdx = Math.max(0, this.speciesList.indexOf(savedSpecies));

        this.add
            .text(centerX, currentY - 45, t('BIOLOGICAL_TYPE'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '12px',
                color: CONFIG.PALETTE.MUTED_STR,
            })
            .setOrigin(0.5);

        this.speciesTxt = this.add
            .text(centerX, currentY, tValue('SPECIES', this.speciesList[this.speciesIdx]), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '20px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0.5);

        new ArrowSelector(this, centerX, currentY, { distance: 130 }, (dir) =>
            this.updateSpecies(dir)
        );

        // --- FINAL BUTTON (using a reusable component) ---
        const btnText = this.fromStory ? t('CONFIRM_IDENTITY') : t('CONFIRM_PROFILE');
        const btnAction = () => {
            const finalName = this.nameTxt.text.trim() || 'PLAYER 1';
            DataManager.setName(finalName);

            if (this.fromStory) {
                this.scene.start('StoryScene', { resume: true });
            } else {
                this.scene.start('MainMenuScene');
            }
        };

        new RetroButton(this, centerX, height * 0.77, btnText, colors.PRIMARY, btnAction);
    }

    startEditingName() {
        if (!this.hiddenInput) {
            this.hiddenInput = document.createElement('input');
            this.hiddenInput.type = 'text';
            this.hiddenInput.maxLength = 10;
            this.hiddenInput.autocapitalize = 'characters';
            this.hiddenInput.autocomplete = 'off';
            this.hiddenInput.spellcheck = false;
            // Invisible but FIXED at the top, inside the screen: if it were outside (it used to be
            // below the game), Safari on iPhone scrolls the page to show it when the keyboard
            // opens and the name box goes out of view. 16px avoids the iOS zoom.
            Object.assign(this.hiddenInput.style, {
                position: 'fixed',
                top: `${Math.round((this.nameFieldY / this.scale.height) * 100)}%`,
                left: '0',
                width: '1px',
                height: '1px',
                opacity: '0',
                border: '0',
                padding: '0',
                fontSize: '16px',
                pointerEvents: 'none',
            });
            document.body.appendChild(this.hiddenInput);

            this.hiddenInput.addEventListener('input', (e) => {
                let val = /** @type {HTMLInputElement} */ (e.target).value
                    .toUpperCase()
                    .replace(/[^A-Z0-9 ]/g, '');
                this.nameTxt.setText(val);
                this.updateCursorPosition();
            });

            this.hiddenInput.addEventListener('blur', () => {
                this.stopEditingName();
            });

            this.hiddenInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') this.hiddenInput.blur();
            });
        }

        this.hiddenInput.value = this.nameTxt.text;
        this.hiddenInput.focus({ preventScroll: true });
        this.cursor.setVisible(true);
        this.updateCursorPosition();
    }

    updateCursorPosition() {
        // Place the cursor right after the current text
        const textWidth = this.nameTxt.width;
        this.cursor.x = this.nameTxt.x + textWidth + 5;
    }

    stopEditingName() {
        // In case the browser scrolled the page when opening the keyboard: put it back
        window.scrollTo(0, 0);
        this.cursor.setVisible(false);
        const finalName = this.nameTxt.text.trim() || 'PLAYER 1';
        this.nameTxt.setText(finalName);
        DataManager.setName(finalName);
    }

    updatePlanet(dir) {
        this.planetIdx = (this.planetIdx + dir + this.planets.length) % this.planets.length;
        const p = this.planets[this.planetIdx];
        this.planetNameTxt.setText(t('HOME', { PLANET: tValue('PLANET', p) }));
        DataManager.setPlanet(p);

        const P = GAME_DATA.PLANETS;
        const planetConfigs = {
            [P.EARTH]: {
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_TIERRA,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_EARTH,
            },
            [P.MARS]: {
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_MARS,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_MARS,
            },
            [P.KEPLER]: {
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_KEPLER,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_KEPLER,
            },
            [P.NEBULA]: {
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_NEBULA,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_NEBULA,
            },
            [P.ZORGTROPOLIS]: {
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_ZORG,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_ZORG_PLANET,
            },
        };

        const config = planetConfigs[p];
        if (config) {
            this.planetPreview.setTexture(config.texture);
            this.planetPreview.play(
                p === P.EARTH ? ASSET_KEYS.ANIMATIONS.PLANET_ROTATE : config.anim
            );
        }

        this.tweens.add({ targets: this.planetPreview, scale: 1.2, duration: 150, yoyo: true });
    }

    updateAvatar(dir) {
        this.avatarIdx = (this.avatarIdx + dir + this.avatars.length) % this.avatars.length;
        const a = this.avatars[this.avatarIdx];
        this.showAvatar(a);
        // "ADD PHOTO" without a photo does not change your avatar: it only invites you to add one
        if (a !== CUSTOM_AVATAR_KEY || this.textures.exists(CUSTOM_AVATAR_KEY)) {
            DataManager.setAvatar(a);
        }
        const base = this.avatarBaseScale;
        this.tweens.add({
            targets: this.avatarPreview,
            scale: base * 1.25,
            duration: 100,
            yoyo: true,
            onComplete: () => this.avatarPreview.setScale(base),
        });
    }

    isPhotoSelected() {
        return this.avatars[this.avatarIdx] === CUSTOM_AVATAR_KEY;
    }

    /** Shows an in-game avatar, your photo, or the "ADD PHOTO" invitation. */
    showAvatar(key) {
        const isPhoto = key === CUSTOM_AVATAR_KEY;
        const hasPhoto = this.textures.exists(CUSTOM_AVATAR_KEY);
        this.photoPlaceholder.setVisible(isPhoto && !hasPhoto);
        this.photoBadge.setVisible(isPhoto && hasPhoto);
        this.avatarPreview.setVisible(!isPhoto || hasPhoto);
        if (isPhoto && !hasPhoto) return;
        this.avatarPreview.setTexture(key);
        // In-game avatars are 500 px (x0.4 = 200); the photo, 288 px
        this.avatarBaseScale = isPhoto ? 184 / this.avatarPreview.width : 0.4;
        this.avatarPreview.setScale(this.avatarBaseScale);
    }

    /** Opens YOUR PHOTO (camera / gallery / style) and refreshes the avatar when coming back. */
    openPhoto() {
        AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
        // Release the photo texture: the editor may replace it
        this.avatarPreview.setTexture('__DEFAULT');
        this.scene.launch('PhotoScene');
        this.scene.bringToTop('PhotoScene');
        this.scene.get('PhotoScene').events.once('photo-closed', () => {
            const saved = DataManager.getAvatar();
            const index = this.avatars.indexOf(saved);
            if (saved === CUSTOM_AVATAR_KEY || index === -1) {
                // A photo was saved: show it. It was deleted: go back to the last in-game avatar.
                const hasPhoto = this.textures.exists(CUSTOM_AVATAR_KEY);
                const key = hasPhoto ? CUSTOM_AVATAR_KEY : DataManager.getPublicAvatar();
                this.avatarIdx = Math.max(0, this.avatars.indexOf(key));
            } else {
                this.avatarIdx = index;
            }
            this.showAvatar(this.avatars[this.avatarIdx]);
            checkAchievements(this); // SELFIE STAR
        });
        this.scene.sleep();
    }

    updateSpecies(dir) {
        this.speciesIdx =
            (this.speciesIdx + dir + this.speciesList.length) % this.speciesList.length;
        const s = this.speciesList[this.speciesIdx];
        this.speciesTxt.setText(tValue('SPECIES', s));
        DataManager.setSpecies(s);
        this.tweens.add({ targets: this.speciesTxt, scale: 1.2, duration: 100, yoyo: true });
    }
}
