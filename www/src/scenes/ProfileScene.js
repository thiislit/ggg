import { DataManager } from '../managers/DataManager.js';
import { CONFIG } from '../data/config.js';
import { AudioManager } from '../managers/AudioManager.js';
import { GAME_DATA } from '../data/GameData.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { ArrowSelector } from '../ui/components/ArrowSelector.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { belowSafeTop, aboveSafeBottom } from '../managers/ScreenFit.js';
import {
    PIXEL_SKIN,
    addPixelFrame,
    addPixelImage,
    fitText,
    labelStyleFor,
} from '../ui/components/PixelFrame.js';
import { CUSTOM_AVATAR_KEY } from '../managers/CustomAvatar.js';
import { showTip } from '../ui/components/TipBubble.js';
import { TIPS } from '../managers/Onboarding.js';
import { checkAchievements } from '../ui/components/AchievementToast.js';
import { t, tValue } from '../managers/I18n.js';
import { createSpaceParallax } from '../ui/components/SpaceParallax.js';
import { ICON, addIcon } from '../ui/components/PixelIcons.js';
import { PROFILE_SECTIONS, profileLayout } from '../ui/ProfileLayout.js';
import { playSynth } from '../managers/SynthSound.js';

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
        const titleY = belowSafeTop(this, height * 0.07);
        fitText(
            this.add
                .text(width / 2, titleY, titleText, {
                    fontFamily: CONFIG.FONTS.MAIN,
                    fontSize: '30px',
                    color: colors.PRIMARY_STR,
                })
                .setOrigin(0.5),
            width - 60
        );

        const centerX = width / 2;

        // --- LAYOUT: the four sections fill the space between the title and the button ---
        const btnY = aboveSafeBottom(this, height * 0.9, 60);
        const layout = profileLayout(titleY + 50, btnY - 70);
        const s = layout.size; // scales every fixed size (smaller only on short screens)
        const [planetY, nameY, avatarY, speciesY] = layout.anchors;
        PROFILE_SECTIONS.forEach((section, i) =>
            this.addSectionPanel(layout.anchors[i], section, layout.scale)
        );

        // --- SECTION A: PLANET (CIRCULAR FIELD) ---
        const P = GAME_DATA.PLANETS;
        this.planets = [P.EARTH, P.MARS, P.KEPLER, P.NEBULA];
        let savedPlanet = DataManager.getPlanet();
        this.planetIdx = Math.max(0, this.planets.indexOf(savedPlanet));

        this.planetNameTxt = this.addSectionLabel(
            planetY - s(140),
            t('HOME', { PLANET: tValue('PLANET', this.planets[this.planetIdx]) }),
            s
        );

        // Using the new reusable component
        new ArrowSelector(
            this,
            centerX,
            planetY,
            {
                type: 'circular',
                size: s(190),
                distance: s(185),
                arrowSize: `${s(46)}px`,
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
            .sprite(centerX, planetY, planetConfigs[initialPlanet].texture)
            .setDisplaySize(s(146), s(146))
            .play(
                initialPlanet === P.EARTH
                    ? ASSET_KEYS.ANIMATIONS.PLANET_ROTATE
                    : planetConfigs[initialPlanet].anim
            );
        this.planetBaseScale = this.planetPreview.scaleX;

        // --- SECTION B: NAME (EDITABLE TEXT WITH OK BUTTON) ---
        const name = DataManager.getName();

        // Label above
        this.addSectionLabel(nameY - s(72), t('CODENAME'), s);

        // Visual input container
        this.nameFieldY = nameY; // to place the invisible keyboard field
        const inputContainer = this.add.container(centerX, nameY);

        // Name box (left) + OK button (right), centered together
        const fieldW = s(310);
        const fieldH = s(72);
        const okW = s(104);
        const gap = s(14);
        const fieldX = -(okW + gap) / 2; // center of the name box
        const okX = fieldW / 2 + gap / 2; // center of the OK button
        const fieldLeft = fieldX - fieldW / 2;

        // Text field background
        // (the graphic always stays: it is the touch area; it is only drawn without the 16-bit panel)
        const inputFrame = addPixelFrame(
            this,
            PIXEL_SKIN.PANEL,
            fieldX,
            0,
            fieldW,
            fieldH,
            colors.PRIMARY,
            3
        );
        const inputBg = this.add.graphics();
        if (!inputFrame) {
            inputBg.fillStyle(0x000000, 0.6);
            inputBg.lineStyle(2, colors.PRIMARY, 0.8);
            inputBg.fillRoundedRect(fieldLeft, -fieldH / 2, fieldW, fieldH, 8);
            inputBg.strokeRoundedRect(fieldLeft, -fieldH / 2, fieldW, fieldH, 8);
        }

        // Name text (inside the background)
        this.nameTxt = this.add
            .text(fieldLeft + s(20), 0, name, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: `${s(24)}px`,
                color: colors.ACCENT_STR,
            })
            .setOrigin(0, 0.5);

        // OK button next to it
        const okBtn = this.add.container(okX, 0);
        const okFrame = addPixelFrame(
            this,
            PIXEL_SKIN.BUTTON,
            0,
            0,
            okW,
            fieldH,
            colors.PRIMARY,
            3
        );
        const okBg = this.add.graphics();
        if (!okFrame) {
            okBg.fillStyle(colors.PRIMARY, 1);
            okBg.fillRoundedRect(-okW / 2, -fieldH / 2, okW, fieldH, 8);
            okBg.lineStyle(2, 0xffffff, 1);
            okBg.strokeRoundedRect(-okW / 2, -fieldH / 2, okW, fieldH, 8);
        }

        const okTxt = this.add
            .text(0, 0, 'OK', {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: `${s(20)}px`,
                color: '#000',
            })
            .setOrigin(0.5);

        okTxt.setColor(labelStyleFor(colors.PRIMARY).fill);
        okBtn.add([okFrame, okBg, okTxt].filter(Boolean));
        okBg.setInteractive(
            new Phaser.Geom.Rectangle(-okW / 2, -fieldH / 2, okW, fieldH),
            Phaser.Geom.Rectangle.Contains
        );

        inputContainer.add([inputFrame, inputBg, this.nameTxt, okBtn].filter(Boolean));

        // --- BLINKING CURSOR ---
        this.cursor = this.add
            .text(0, 0, '_', {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: `${s(24)}px`,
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
            new Phaser.Geom.Rectangle(fieldLeft, -fieldH / 2, fieldW, fieldH),
            Phaser.Geom.Rectangle.Contains
        );
        inputBg.on('pointerdown', triggerEdit);

        // Clear the input when leaving
        this.events.once('shutdown', () => {
            if (this.hiddenInput) {
                this.hiddenInput.remove();
                this.hiddenInput = null;
            }
        });

        // --- SECTION C: AVATAR (SQUARE FIELD) ---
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
        this.addSectionLabel(avatarY - s(182), t('UNIT_APPEARANCE'), s);

        // Avatar window side; the image fills it minus the frame
        this.avatarSize = s(280);
        new ArrowSelector(
            this,
            centerX,
            avatarY,
            {
                type: 'square',
                size: this.avatarSize,
                distance: s(215),
                arrowSize: `${s(46)}px`,
            },
            (dir) => this.updateAvatar(dir)
        );

        this.avatarPreview = this.add
            .image(centerX, avatarY, '__DEFAULT')
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => this.isPhotoSelected() && this.openPhoto());
        // No photo yet: invitation to add one
        // (the icon goes separately: the pixel font has no emojis)
        this.photoPlaceholder = this.add.container(centerX, avatarY, [
            addIcon(this, 0, -s(48), ICON.CAMERA, 5),
            this.add
                .text(0, s(54), t('ADD_PHOTO'), {
                    fontFamily: CONFIG.FONTS.MAIN,
                    fontSize: `${s(20)}px`,
                    color: colors.PRIMARY_STR,
                    align: 'center',
                    lineSpacing: 10,
                })
                .setOrigin(0.5),
        ]);
        this.photoPlaceholder
            .setSize(this.avatarSize - 20, this.avatarSize - 20)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => this.openPhoto());
        // With a photo: 📷 button in the corner to change it
        const corner = this.avatarSize / 2 - s(10);
        this.photoBadge = this.add.container(centerX + corner, avatarY - corner);
        const badgeBg =
            addPixelImage(this, PIXEL_SKIN.ROUND, 0, 0, 3, colors.PRIMARY) ||
            this.add.circle(0, 0, 34, colors.PRIMARY);
        this.photoBadge.add([badgeBg, addIcon(this, 0, -1, ICON.CAMERA, 3)]);
        this.photoBadge
            .setSize(80, 80)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => this.openPhoto());
        this.showAvatar(this.avatars[this.avatarIdx]);
        if (!DataManager.getCustomPhoto()) {
            this.time.delayedCall(900, () =>
                showTip(this, {
                    id: TIPS.PROFILE_PHOTO,
                    x: centerX,
                    y: avatarY + this.avatarSize / 2 + 40,
                    arrow: 'up',
                    text: t('TIP_PROFILE_PHOTO'),
                })
            );
        }

        // --- SECTION D: SPECIES (TEXT WITH ARROWS) ---
        const S = GAME_DATA.SPECIES;
        this.speciesList = [S.CYBORG, S.HUMAN, S.ALIEN];
        let savedSpecies = DataManager.getSpecies();
        this.speciesIdx = Math.max(0, this.speciesList.indexOf(savedSpecies));

        this.addSectionLabel(speciesY - s(58), t('BIOLOGICAL_TYPE'), s);

        this.speciesTxt = this.add
            .text(centerX, speciesY + s(12), tValue('SPECIES', this.speciesList[this.speciesIdx]), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: `${s(28)}px`,
                color: colors.ACCENT_STR,
            })
            .setOrigin(0.5);

        new ArrowSelector(
            this,
            centerX,
            speciesY + s(12),
            { distance: s(190), arrowSize: `${s(46)}px` },
            (dir) => this.updateSpecies(dir)
        );

        // --- FINAL BUTTON (using a reusable component) ---
        const btnText = this.fromStory ? t('CONFIRM_IDENTITY') : t('CONFIRM_PROFILE');
        const btnAction = () => {
            const finalName = this.nameTxt.text.trim();
            DataManager.setName(finalName);

            if (this.fromStory) {
                this.scene.start('StoryScene', { resume: true });
            } else {
                this.scene.start('MainMenuScene');
            }
        };

        new RetroButton(this, centerX, btnY, btnText, colors.PRIMARY, btnAction).setClickSound(
            'confirm'
        );
    }

    /** Section title: large, in the theme color, shrunk only if a language makes it too long. */
    addSectionLabel(y, text, s) {
        const label = this.add
            .text(this.scale.width / 2, y, text, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: `${s(18)}px`,
                color: CONFIG.THEME.PRIMARY_STR,
            })
            .setOrigin(0.5);
        return fitText(label, this.scale.width - 120);
    }

    /** Dark window behind one section, so it reads well over the moving space. */
    addSectionPanel(anchorY, section, scale) {
        const { width } = this.scale;
        const top = anchorY + section.top * scale;
        const bottom = anchorY + section.bottom * scale;
        const panelW = width - 60;
        const panelY = (top + bottom) / 2;
        const panelH = bottom - top;
        const color = CONFIG.THEME.PRIMARY;
        const panel = addPixelFrame(
            this,
            PIXEL_SKIN.PANEL,
            width / 2,
            panelY,
            panelW,
            panelH,
            color,
            3
        );
        if (panel) return panel.setAlpha(0.75);
        // Without WebGL: plain dark box with a theme border
        return this.add
            .rectangle(width / 2, panelY, panelW, panelH, 0x000000, 0.55)
            .setStrokeStyle(3, color, 0.8);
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
                playSynth(this, 'typing');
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
        const finalName = this.nameTxt.text.trim() || t('DEFAULT_PLAYER_NAME');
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

        const base = this.planetBaseScale; // relative to the display size, not an absolute 1.2
        this.tweens.add({
            targets: this.planetPreview,
            scale: base * 1.2,
            duration: 150,
            yoyo: true,
            onComplete: () => this.planetPreview.setScale(base),
        });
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
        // In-game avatars (500 px) fill the window; the photo (288 px) leaves a small margin
        const side = this.avatarSize;
        this.avatarBaseScale = (isPhoto ? side - 16 : side) / this.avatarPreview.width;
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
