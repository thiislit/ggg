import { DataManager } from '../managers/DataManager.js';
import { AudioManager } from '../managers/AudioManager.js';
import { CONFIG } from '../data/config.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { Slider } from '../ui/components/Slider.js';
import { Switch } from '../ui/components/Switch.js';
import { PIXEL_SKIN, addPixelFrame } from '../ui/components/PixelFrame.js';
import { pickPhoto } from '../managers/PhotoPicker.js';
import {
    PORTRAIT_STYLES,
    PORTRAIT_LIMITS,
    PORTRAIT_SIZE,
    DEFAULT_PORTRAIT_STYLE,
    cropSquare,
    loadImage,
    renderPortraitCanvas,
    resolvePortraitSettings,
} from '../managers/PixelPortrait.js';
import { CUSTOM_AVATAR_KEY, setTextureFromDataUrl } from '../managers/CustomAvatar.js';
import { t } from '../managers/I18n.js';
import { pixelText } from '../ui/components/PixelText.js';
import { createSpaceParallax } from '../ui/components/SpaceParallax.js';

const PREVIEW_KEY = 'player_custom_photo_preview';
const PREVIEW_SIZE = 320;
/** Lado del recorte que se guarda (para cambiar de estilo sin repetir la foto). */
const SOURCE_SIZE = 256;
const STYLE_KEYS = Object.keys(PORTRAIT_STYLES);
const CUSTOM = 'CUSTOM';
const CONFIRM_COLOR = CONFIG.PALETTE.CONFIRM;
/** Espera tras mover un control antes de volver a pixelar (evita trabajo de más). */
const PREVIEW_DELAY_MS = 70;

/** Controles finos (ADJUST FILTER). */
const SLIDERS = [
    { key: 'detail', label: 'PH_DETAIL', format: (v) => t('PH_PX', { N: v }) },
    { key: 'colors', label: 'PH_COLORS', format: (v) => String(v) },
    { key: 'saturation', label: 'PH_SATURATION', format: (v) => `${Math.round(v * 100)}%` },
    { key: 'contrast', label: 'PH_CONTRAST', format: (v) => `${Math.round(v * 100)}%` },
];

/** Slider 0–1 ↔ valor real del control (con su paso). */
export function sliderToValue(key, t) {
    const { min, max, step } = PORTRAIT_LIMITS[key];
    const value = min + Math.min(1, Math.max(0, t)) * (max - min);
    return Math.round(Math.round(value / step) * step * 100) / 100;
}
export function valueToSlider(key, value) {
    const { min, max } = PORTRAIT_LIMITS[key];
    return (value - min) / (max - min);
}

/**
 * YOUR PHOTO: hacer una selfie o elegir una foto, verla convertida en pixel art y
 * ajustarla:
 * - Estilos rápidos RETRO / SNES / HD.
 * - ADJUST FILTER: detalle, colores, saturación, contraste, tramado y contorno
 *   (como la página de prueba). Al tocar un control el estilo pasa a CUSTOM.
 * La foto se queda en este teléfono; los rivales online ven tu avatar del juego.
 *
 * Se abre desde PlayerProfile (que se duerme mientras tanto) y al cerrar emite
 * 'photo-closed' y despierta al perfil.
 */
export class PhotoScene extends Phaser.Scene {
    constructor() {
        super('PhotoScene');
    }

    create() {
        const { width, height } = this.scale;
        const colors = CONFIG.THEME;
        const saved = DataManager.getCustomPhoto();
        this.square = null;
        this.hasPortrait = false;
        this.busy = false;
        this.previewTimer = null;
        this.adjustItems = [];

        // Ajustes: los guardados con la foto, o el estilo por defecto
        if (saved?.settings) {
            this.settings = resolvePortraitSettings(saved.settings);
            this.styleKey = PORTRAIT_STYLES[saved.style] ? saved.style : CUSTOM;
        } else {
            this.styleKey = PORTRAIT_STYLES[saved?.style] ? saved.style : DEFAULT_PORTRAIT_STYLE;
            this.settings = resolvePortraitSettings(this.styleKey);
        }

        this.add
            .rectangle(0, 0, width, height, colors.BG, 0.98)
            .setOrigin(0)
            .setDepth(-100)
            .setInteractive();
        createSpaceParallax(this, DataManager.getBgTheme()); // el espacio deslizándose, debajo de todo
        this.label(width / 2, height * 0.08, t('PH_TITLE'), '26px');

        // Vista previa: textura de canvas que se redibuja al instante
        const previewY = height * 0.27;
        addPixelFrame(
            this,
            PIXEL_SKIN.PANEL,
            width / 2,
            previewY,
            PREVIEW_SIZE + 40,
            PREVIEW_SIZE + 40,
            colors.PRIMARY
        );
        if (this.textures.exists(PREVIEW_KEY)) this.textures.remove(PREVIEW_KEY);
        this.previewTexture = this.textures.createCanvas(PREVIEW_KEY, PORTRAIT_SIZE, PORTRAIT_SIZE);
        this.preview = this.add
            .image(width / 2, previewY, PREVIEW_KEY)
            .setDisplaySize(PREVIEW_SIZE, PREVIEW_SIZE)
            .setVisible(false);
        this.placeholder = this.label(
            width / 2,
            previewY,
            t('PH_EMPTY'),
            '14px',
            CONFIG.PALETTE.SUBTLE_STR
        );
        this.status = this.label(
            width / 2,
            previewY + PREVIEW_SIZE / 2 + 40,
            '',
            '12px',
            '#ffffff'
        );

        this.buildBasicView(width, height);
        this.deleteText.setVisible(Boolean(saved));
        this.showStyle();
        this.refreshButtons();
        if (saved) this.loadSaved(saved);
        this.events.once('shutdown', () => clearTimeout(this.previewTimer));
    }

    label(x, y, value, size = 'BODY', color = CONFIG.THEME.PRIMARY_STR) {
        return pixelText(this, x, y, value, { size, color });
    }

    // --- VISTA BÁSICA: foto, estilo rápido, confirmar ---

    buildBasicView(width, height) {
        const colors = CONFIG.THEME;
        const items = [];
        // Dos botones lado a lado (al 72 % de tamaño para que quepan)
        items.push(
            new RetroButton(
                this,
                width / 2 - 168,
                height * 0.46,
                t('PH_CAMERA'),
                colors.PRIMARY,
                () => this.pick('camera'),
                0.72
            ),
            new RetroButton(
                this,
                width / 2 + 168,
                height * 0.46,
                t('PH_GALLERY'),
                colors.PRIMARY,
                () => this.pick('gallery'),
                0.72
            )
        );

        items.push(
            this.label(width / 2, height * 0.53, t('PH_STYLE'), '12px', CONFIG.PALETTE.MUTED_STR)
        );
        this.styleText = this.label(width / 2, height * 0.565, '', '20px', '#ffffff');
        const arrow = (x, dir, text) =>
            this.label(x, height * 0.565, text, '26px', colors.ACCENT_STR)
                .setInteractive({ useHandCursor: true })
                .on('pointerdown', () => this.changeStyle(dir));
        items.push(this.styleText, arrow(width / 2 - 150, -1, '<'), arrow(width / 2 + 150, 1, '>'));
        this.styleHint = this.label(width / 2, height * 0.6, '', '10px', CONFIG.PALETTE.MUTED_STR);
        items.push(this.styleHint);

        this.adjustBtn = new RetroButton(
            this,
            width / 2,
            height * 0.655,
            t('PH_ADJUST'),
            colors.SECONDARY,
            () => this.openAdjust(),
            0.8
        );
        items.push(this.adjustBtn);

        // Compartir con el rival online (mutuo, apagado por defecto)
        const shareLabel = this.add
            .text(width / 2 - 150, height * 0.705, t('PH_SHARE'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '12px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0, 0.5);
        const shareSwitch = new Switch(
            this,
            width / 2,
            height * 0.705,
            DataManager.isPhotoSharingOn(),
            (on) => DataManager.setPhotoSharing(on)
        ).setX(width / 2 + 30);
        items.push(shareLabel, shareSwitch);

        items.push(
            this.label(width / 2, height * 0.745, t('PH_TIP'), '10px', CONFIG.PALETTE.MUTED_STR)
        );

        this.confirmBtn = new RetroButton(
            this,
            width / 2,
            height * 0.79,
            t('PH_USE'),
            CONFIRM_COLOR,
            () => this.confirm()
        );
        this.deleteText = this.label(
            width * 0.25,
            height * 0.89,
            t('PH_DELETE'),
            '12px',
            CONFIG.PALETTE.DANGER_STR
        )
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => this.deletePhoto());
        const cancel = this.label(width * 0.75, height * 0.89, t('CANCEL'), '14px')
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => this.close());
        items.push(this.confirmBtn, this.deleteText, cancel);
        this.basicItems = items;
    }

    // --- VISTA ADJUST FILTER: controles finos ---

    openAdjust() {
        if (!this.hasPortrait) {
            this.status.setText(t('PH_NEED_PHOTO'));
            return;
        }
        const { width, height } = this.scale;
        this.basicItems.forEach((item) => item.setVisible(false));
        const add = (item) => {
            this.adjustItems.push(item);
            return item;
        };
        add(this.label(width / 2, height * 0.45, t('PH_ADJUST_TITLE'), '16px'));

        SLIDERS.forEach(({ key, label, format }, i) => {
            const y = height * (0.49 + i * 0.075);
            add(
                this.add
                    .text(width / 2 - 150, y, t(label), {
                        fontFamily: CONFIG.FONTS.MAIN,
                        fontSize: '12px',
                        color: CONFIG.THEME.PRIMARY_STR,
                    })
                    .setOrigin(0, 0.5)
            );
            const value = add(
                this.add
                    .text(width / 2 + 150, y, format(this.settings[key]), {
                        fontFamily: CONFIG.FONTS.MAIN,
                        fontSize: '12px',
                        color: '#ffffff',
                    })
                    .setOrigin(1, 0.5)
            );
            add(
                new Slider(
                    this,
                    width / 2,
                    y + height * 0.032,
                    300,
                    valueToSlider(key, this.settings[key]),
                    (t) => {
                        const next = sliderToValue(key, t);
                        if (next === this.settings[key]) return;
                        this.settings[key] = next;
                        value.setText(format(next));
                        this.markCustom();
                    }
                )
            );
        });

        [
            { key: 'dither', label: 'PH_DITHER', y: 0.8 },
            { key: 'outline', label: 'PH_OUTLINE', y: 0.85 },
        ].forEach(({ key, label, y }) => {
            add(
                this.add
                    .text(width / 2 - 150, height * y, t(label), {
                        fontFamily: CONFIG.FONTS.MAIN,
                        fontSize: '12px',
                        color: CONFIG.THEME.PRIMARY_STR,
                    })
                    .setOrigin(0, 0.5)
            );
            add(
                new Switch(this, width / 2, height * y, this.settings[key], (on) => {
                    this.settings[key] = on;
                    this.markCustom();
                }).setX(width / 2 + 30)
            );
        });

        add(
            new RetroButton(
                this,
                width / 2,
                height * 0.92,
                t('DONE'),
                CONFIRM_COLOR,
                () => this.closeAdjust(),
                0.8
            )
        );
    }

    closeAdjust() {
        this.adjustItems.forEach((item) => item.destroy());
        this.adjustItems = [];
        this.basicItems.forEach((item) => item.setVisible(true));
        this.deleteText.setVisible(Boolean(DataManager.getCustomPhoto()));
        this.showStyle();
        this.refreshButtons();
    }

    /** Un control cambió: el estilo pasa a CUSTOM y se repinta la vista previa. */
    markCustom() {
        this.styleKey = CUSTOM;
        this.schedulePreview();
    }

    schedulePreview() {
        clearTimeout(this.previewTimer);
        this.previewTimer = setTimeout(
            () => this.sys.isActive() && this.renderPreview(),
            PREVIEW_DELAY_MS
        );
    }

    // --- FOTO ---

    /** Foto ya guardada: se recupera su recorte para poder cambiar el estilo. */
    async loadSaved(saved) {
        try {
            const img = await loadImage(saved.source || saved.portrait);
            if (!this.sys.isActive()) return;
            this.square = this.toSourceCanvas(img);
            this.renderPreview();
        } catch (error) {
            console.warn('[Photo] could not load saved photo', error);
        }
    }

    async pick(source) {
        if (this.busy) return;
        this.busy = true;
        this.status.setText(t('PH_OPENING'));
        try {
            const src = await pickPhoto(source);
            if (!src) {
                this.status.setText('');
                return;
            }
            this.status.setText(t('PH_PIXELATING'));
            const img = await loadImage(src);
            if (src.startsWith('blob:')) URL.revokeObjectURL(src);
            this.square = this.toSourceCanvas(img);
            this.renderPreview();
            this.status.setText('');
        } catch (error) {
            console.warn('[Photo] pick failed', error);
            if (this.sys.isActive()) this.status.setText(t('PH_ERROR'));
        } finally {
            this.busy = false;
            if (this.sys.isActive()) this.refreshButtons();
        }
    }

    /** Recorte cuadrado de la foto, reducido a 256 px (de ahí sale cualquier estilo). */
    toSourceCanvas(img) {
        const square = cropSquare(img);
        const small = document.createElement('canvas');
        small.width = small.height = SOURCE_SIZE;
        const ctx = small.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(square, 0, 0, SOURCE_SIZE, SOURCE_SIZE);
        return small;
    }

    /** Pixela con los ajustes actuales y lo dibuja en la vista previa (al instante). */
    renderPreview() {
        if (!this.square) return;
        const portrait = renderPortraitCanvas(this.square, this.settings);
        const ctx = this.previewTexture.getContext();
        ctx.clearRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE);
        ctx.drawImage(portrait, 0, 0);
        this.previewTexture.refresh();
        this.preview.setVisible(true);
        this.placeholder.setVisible(false);
        this.hasPortrait = true;
        this.refreshButtons();
    }

    changeStyle(dir) {
        AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
        // Desde CUSTOM, las flechas vuelven al primero / último estilo rápido
        const index = STYLE_KEYS.indexOf(this.styleKey);
        const next =
            index === -1
                ? dir > 0
                    ? 0
                    : STYLE_KEYS.length - 1
                : (index + dir + STYLE_KEYS.length) % STYLE_KEYS.length;
        this.styleKey = STYLE_KEYS[next];
        this.settings = resolvePortraitSettings(this.styleKey);
        this.showStyle();
        this.renderPreview();
    }

    showStyle() {
        const s = this.settings;
        this.styleText.setText(
            this.styleKey === CUSTOM ? t('PH_CUSTOM') : PORTRAIT_STYLES[this.styleKey].label
        );
        this.styleHint.setText(t('PH_SUMMARY', { DETAIL: s.detail, COLORS: s.colors }));
    }

    refreshButtons() {
        this.confirmBtn?.setAlpha(this.hasPortrait ? 1 : 0.35);
        this.adjustBtn?.setAlpha(this.hasPortrait ? 1 : 0.35);
    }

    async confirm() {
        if (!this.hasPortrait || !this.square) return;
        const portrait = renderPortraitCanvas(this.square, this.settings).toDataURL('image/png');
        const source = this.square.toDataURL('image/jpeg', 0.85);
        await DataManager.setCustomPhoto({
            portrait,
            source,
            style: this.styleKey,
            settings: { ...this.settings },
        });
        await setTextureFromDataUrl(this, CUSTOM_AVATAR_KEY, portrait);
        await DataManager.setAvatar(CUSTOM_AVATAR_KEY);
        this.close();
    }

    async deletePhoto() {
        AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
        await DataManager.setCustomPhoto(null);
        if (this.textures.exists(CUSTOM_AVATAR_KEY)) this.textures.remove(CUSTOM_AVATAR_KEY);
        if (DataManager.getAvatar() === CUSTOM_AVATAR_KEY) {
            await DataManager.setAvatar(DataManager.getPublicAvatar());
        }
        this.close();
    }

    close() {
        clearTimeout(this.previewTimer);
        this.preview?.setTexture('__DEFAULT');
        if (this.textures.exists(PREVIEW_KEY)) this.textures.remove(PREVIEW_KEY);
        this.events.emit('photo-closed');
        this.scene.wake('ProfileScene');
        this.scene.stop();
    }
}
