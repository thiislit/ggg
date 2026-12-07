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

        // 1. Fondo sólido
        this.add.rectangle(0, 0, width, height, colors.BG, 1).setOrigin(0);

        // 2. Título Superior
        const titleText = this.fromStory ? t('PROFILE_TITLE_NEW') : t('PROFILE_TITLE');
        this.add
            .text(width / 2, belowSafeTop(this, height * 0.07), titleText, {
                fontFamily: '"Press Start 2P"',
                fontSize: '26px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0.5);

        const centerX = width / 2;

        // --- SECCIÓN A: PLANETA (CAMPO CIRCULAR) ---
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
                    fontFamily: '"Press Start 2P"',
                    fontSize: '12px',
                    color: colors.PRIMARY_STR,
                }
            )
            .setOrigin(0.5);

        // Usando el nuevo componente reutilizable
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

        // --- SECCIÓN B: NOMBRE (TEXTO EDITABLE CON BOTÓN OK) ---
        currentY += 160;
        const name = DataManager.getName();

        // Etiqueta arriba
        this.add
            .text(centerX, currentY - 50, t('CODENAME'), {
                fontFamily: '"Press Start 2P"',
                fontSize: '12px',
                color: '#888',
            })
            .setOrigin(0.5);

        // Contenedor del Input Visual
        this.nameFieldY = currentY; // para colocar la casilla invisible del teclado
        const inputContainer = this.add.container(centerX, currentY);

        // Fondo del campo de texto
        // (la gráfica se queda siempre: es la zona táctil; solo se dibuja sin el panel 16 bits)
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

        // Texto del nombre (dentro del fondo)
        this.nameTxt = this.add
            .text(inputFrame ? -124 : -130, 0, name, {
                fontFamily: '"Press Start 2P"',
                fontSize: '18px',
                color: colors.ACCENT_STR,
            })
            .setOrigin(0, 0.5);

        // Botón OK al lado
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
                fontFamily: '"Press Start 2P"',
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

        // --- CURSOR PARPADEANTE ---
        this.cursor = this.add
            .text(0, 0, '_', {
                fontFamily: '"Press Start 2P"',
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

        // Acción al pulsar el botón OK o el fondo del nombre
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

        // Limpiar input al salir
        this.events.on('shutdown', () => {
            if (this.hiddenInput) {
                this.hiddenInput.remove();
                this.hiddenInput = null;
            }
        });

        // --- SECCIÓN C: AVATAR (CAMPO CUADRADO) ---
        currentY += 180;
        const A = ASSET_KEYS.IMAGES; // Usar ASSET_KEYS.IMAGES directamente

        console.warn('DataManager.hasCompletedStory():', DataManager.hasCompletedStory());
        let allPlayerAvatars = [
            A.PLAYER_AVATAR_ALIEN_2,
            A.PLAYER_AVATAR_ALIEN_3,
            A.PLAYER_AVATAR_ALIEN_4,
            A.PLAYER_AVATAR_ALIEN_5,
            A.PLAYER_AVATAR_MICHAEL,
            A.PLAYER_AVATAR_MATEO,
            A.PLAYER_AVATAR_JOHN,
        ];

        // Añadir el avatar de Zorg (alien-1) si la historia está completada
        if (DataManager.hasCompletedStory()) {
            allPlayerAvatars.unshift(A.PLAYER_AVATAR_ALIEN_1); // Añadir al principio
        }

        // Al final: tu propia foto en pixel art (📷 ADD PHOTO si aún no hay)
        allPlayerAvatars.push(CUSTOM_AVATAR_KEY);
        this.avatars = allPlayerAvatars;
        console.warn('Available avatars in ProfileScene:', this.avatars);
        let savedAvatar = DataManager.getAvatar();
        console.warn('Saved avatar:', savedAvatar);

        // Asegurarse de que el avatar guardado sea válido para la selección actual
        // Foto elegida pero borrada: volver al último avatar del juego
        if (savedAvatar === CUSTOM_AVATAR_KEY && !this.textures.exists(CUSTOM_AVATAR_KEY)) {
            savedAvatar = DataManager.getPublicAvatar();
        }
        let initialAvatarIndex = this.avatars.indexOf(savedAvatar);
        if (initialAvatarIndex === -1) {
            // Si el avatar guardado no está disponible (ej. alien-1 antes de completar historia)
            // o si es un avatar que no existe, seleccionamos el primer avatar disponible.
            initialAvatarIndex = 0;
            // También actualizamos el DataManager para que refleje el avatar disponible
            DataManager.setAvatar(this.avatars[initialAvatarIndex]);
        }
        this.avatarIdx = initialAvatarIndex;
        console.warn(
            'Initial avatar index:',
            this.avatarIdx,
            'Avatar selected:',
            this.avatars[this.avatarIdx]
        );
        this.add
            .text(centerX, currentY - 130, t('UNIT_APPEARANCE'), {
                fontFamily: '"Press Start 2P"',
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
        // Sin foto todavía: invitación a añadirla
        // (el emoji va aparte: la fuente pixel no tiene emojis)
        this.photoPlaceholder = this.add.container(centerX, currentY, [
            this.add
                .text(0, -36, '📷', { fontSize: '48px', padding: { x: 6, y: 6 } })
                .setOrigin(0.5),
            this.add
                .text(0, 40, t('ADD_PHOTO'), {
                    fontFamily: '"Press Start 2P"',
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
        // Con foto: botón 📷 en la esquina para cambiarla
        this.photoBadge = this.add.container(centerX + 92, currentY - 92);
        const badgeBg =
            addPixelImage(this, PIXEL_SKIN.ROUND, 0, 0, 2, colors.PRIMARY) ||
            this.add.circle(0, 0, 24, colors.PRIMARY);
        this.photoBadge.add([
            badgeBg,
            this.add
                .text(0, -1, '📷', { fontSize: '22px', padding: { x: 4, y: 4 } })
                .setOrigin(0.5),
        ]);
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

        // --- SECCIÓN D: ESPECIE (TEXTO CON FLECHAS) ---
        currentY += 200;
        const S = GAME_DATA.SPECIES;
        this.speciesList = [S.CYBORG, S.HUMAN, S.ALIEN];
        let savedSpecies = DataManager.getSpecies();
        this.speciesIdx = Math.max(0, this.speciesList.indexOf(savedSpecies));

        this.add
            .text(centerX, currentY - 45, t('BIOLOGICAL_TYPE'), {
                fontFamily: '"Press Start 2P"',
                fontSize: '12px',
                color: '#888',
            })
            .setOrigin(0.5);

        this.speciesTxt = this.add
            .text(centerX, currentY, tValue('SPECIES', this.speciesList[this.speciesIdx]), {
                fontFamily: '"Press Start 2P"',
                fontSize: '20px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0.5);

        new ArrowSelector(this, centerX, currentY, { distance: 130 }, (dir) =>
            this.updateSpecies(dir)
        );

        // --- BOTÓN FINAL (Usando Componente Reutilizable) ---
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
            // Invisible pero FIJA arriba, dentro de la pantalla: si quedara fuera (antes iba
            // debajo del juego), Safari en iPhone desplaza la página para mostrarla al abrir el
            // teclado y el recuadro del nombre se sale de la vista. 16px evita el zoom de iOS.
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
        // Posicionar el cursor justo después del texto actual
        const textWidth = this.nameTxt.width;
        this.cursor.x = this.nameTxt.x + textWidth + 5;
    }

    stopEditingName() {
        // Por si el navegador desplazó la página al abrir el teclado: volver a su sitio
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
        // "ADD PHOTO" sin foto no cambia tu avatar: solo invita a añadirla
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

    /** Muestra un avatar del juego, tu foto, o la invitación "ADD PHOTO". */
    showAvatar(key) {
        const isPhoto = key === CUSTOM_AVATAR_KEY;
        const hasPhoto = this.textures.exists(CUSTOM_AVATAR_KEY);
        this.photoPlaceholder.setVisible(isPhoto && !hasPhoto);
        this.photoBadge.setVisible(isPhoto && hasPhoto);
        this.avatarPreview.setVisible(!isPhoto || hasPhoto);
        if (isPhoto && !hasPhoto) return;
        this.avatarPreview.setTexture(key);
        // Los avatares del juego miden 500 px (x0.4 = 200); la foto, 288 px
        this.avatarBaseScale = isPhoto ? 184 / this.avatarPreview.width : 0.4;
        this.avatarPreview.setScale(this.avatarBaseScale);
    }

    /** Abre YOUR PHOTO (cámara / galería / estilo) y al volver refresca el avatar. */
    openPhoto() {
        AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
        // Soltar la textura de la foto: el editor puede reemplazarla
        this.avatarPreview.setTexture('__DEFAULT');
        this.scene.launch('PhotoScene');
        this.scene.bringToTop('PhotoScene');
        this.scene.get('PhotoScene').events.once('photo-closed', () => {
            const saved = DataManager.getAvatar();
            const index = this.avatars.indexOf(saved);
            if (saved === CUSTOM_AVATAR_KEY || index === -1) {
                // Se guardó una foto: mostrarla. Se borró: volver al último avatar del juego.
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
