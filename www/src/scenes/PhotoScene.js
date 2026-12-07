import { DataManager } from '../managers/DataManager.js';
import { AudioManager } from '../managers/AudioManager.js';
import { CONFIG } from '../data/config.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { PIXEL_SKIN, addPixelFrame } from '../ui/components/PixelFrame.js';
import { pickPhoto } from '../managers/PhotoPicker.js';
import {
    PORTRAIT_STYLES,
    DEFAULT_PORTRAIT_STYLE,
    cropSquare,
    loadImage,
    renderPortrait,
} from '../managers/PixelPortrait.js';
import { CUSTOM_AVATAR_KEY, setTextureFromDataUrl } from '../managers/CustomAvatar.js';

const PREVIEW_KEY = 'player_custom_photo_preview';
const PREVIEW_SIZE = 320;
/** Lado del recorte que se guarda (para cambiar de estilo sin repetir la foto). */
const SOURCE_SIZE = 256;
const STYLE_KEYS = Object.keys(PORTRAIT_STYLES);
const CONFIRM_COLOR = 0x22dd44;

/**
 * YOUR PHOTO: hacer una selfie o elegir una foto, verla convertida en pixel art,
 * elegir el estilo (RETRO / SNES / HD) y confirmarla como avatar.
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
        this.portrait = null;
        this.busy = false;
        this.styleKey =
            saved?.style && PORTRAIT_STYLES[saved.style] ? saved.style : DEFAULT_PORTRAIT_STYLE;

        const text = (x, y, value, size = '14px', color = colors.PRIMARY_STR) =>
            this.add
                .text(x, y, value, {
                    fontFamily: CONFIG.FONTS.MAIN,
                    fontSize: size,
                    color,
                    align: 'center',
                    lineSpacing: 8,
                })
                .setOrigin(0.5);

        this.add.rectangle(0, 0, width, height, colors.BG, 0.98).setOrigin(0).setInteractive();
        text(width / 2, height * 0.08, 'YOUR PHOTO', '26px');

        // Vista previa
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
        this.preview = this.add.image(width / 2, previewY, '__DEFAULT').setVisible(false);
        this.placeholder = text(
            width / 2,
            previewY,
            'NO PHOTO YET\n\nTAKE A SELFIE\nOR PICK ONE',
            '14px',
            '#aaaaaa'
        );
        this.status = text(width / 2, previewY + PREVIEW_SIZE / 2 + 44, '', '12px', '#ffffff');

        // Cámara / galería
        const rowY = height * 0.5;
        // Dos botones lado a lado (al 72 % de tamaño para que quepan)
        new RetroButton(
            this,
            width / 2 - 168,
            rowY,
            'CAMERA',
            colors.PRIMARY,
            () => this.pick('camera'),
            0.72
        );
        new RetroButton(
            this,
            width / 2 + 168,
            rowY,
            'GALLERY',
            colors.PRIMARY,
            () => this.pick('gallery'),
            0.72
        );

        // Estilo
        text(width / 2, height * 0.58, 'STYLE', '12px', '#888888');
        this.styleText = text(width / 2, height * 0.62, '', '20px', '#ffffff');
        const arrow = (x, dir, label) =>
            text(x, height * 0.62, label, '26px', colors.ACCENT_STR)
                .setInteractive({ useHandCursor: true })
                .on('pointerdown', () => this.changeStyle(dir));
        arrow(width / 2 - 150, -1, '<');
        arrow(width / 2 + 150, 1, '>');
        this.styleHint = text(width / 2, height * 0.66, '', '10px', '#888888');

        text(
            width / 2,
            height * 0.71,
            'TIP: FACE CENTERED, PLAIN BACKGROUND\nONLY SAVED ON THIS PHONE',
            '10px',
            '#777777'
        );

        // Confirmar / borrar / cancelar
        this.confirmBtn = new RetroButton(
            this,
            width / 2,
            height * 0.79,
            'USE THIS PHOTO',
            CONFIRM_COLOR,
            () => this.confirm()
        );
        this.deleteText = text(width * 0.25, height * 0.89, 'DELETE PHOTO', '12px', '#ff5555')
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => this.deletePhoto());
        text(width * 0.75, height * 0.89, 'CANCEL', '14px')
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => this.close());

        this.deleteText.setVisible(Boolean(saved));
        this.showStyle();
        this.refreshButtons();
        if (saved) this.loadSaved(saved);
    }

    /** Foto ya guardada: se recupera su recorte para poder cambiar el estilo. */
    async loadSaved(saved) {
        try {
            const img = await loadImage(saved.source || saved.portrait);
            this.square = this.toSourceCanvas(img);
            await this.renderPreview();
        } catch (error) {
            console.warn('[Photo] could not load saved photo', error);
        }
    }

    async pick(source) {
        if (this.busy) return;
        this.busy = true;
        this.status.setText('OPENING...');
        try {
            const src = await pickPhoto(source);
            if (!src) {
                this.status.setText('');
                return;
            }
            this.status.setText('PIXELATING...');
            const img = await loadImage(src);
            if (src.startsWith('blob:')) URL.revokeObjectURL(src);
            this.square = this.toSourceCanvas(img);
            await this.renderPreview();
            this.status.setText('');
        } catch (error) {
            console.warn('[Photo] pick failed', error);
            if (this.sys.isActive()) this.status.setText('COULD NOT OPEN THE PHOTO');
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

    async renderPreview() {
        if (!this.square) return;
        this.portrait = renderPortrait(this.square, this.styleKey);
        // Soltar la textura anterior antes de reemplazarla
        this.preview.setVisible(false).setTexture('__DEFAULT');
        const ok = await setTextureFromDataUrl(this, PREVIEW_KEY, this.portrait);
        if (!ok || !this.sys.isActive()) return;
        this.preview
            .setTexture(PREVIEW_KEY)
            .setDisplaySize(PREVIEW_SIZE, PREVIEW_SIZE)
            .setVisible(true);
        this.placeholder.setVisible(false);
        this.refreshButtons();
    }

    changeStyle(dir) {
        AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
        const index = STYLE_KEYS.indexOf(this.styleKey);
        this.styleKey = STYLE_KEYS[(index + dir + STYLE_KEYS.length) % STYLE_KEYS.length];
        this.showStyle();
        this.renderPreview();
    }

    showStyle() {
        const style = PORTRAIT_STYLES[this.styleKey];
        this.styleText.setText(style.label);
        this.styleHint.setText(`${style.detail} PX · ${style.colors} COLORS`);
    }

    refreshButtons() {
        this.confirmBtn.setAlpha(this.portrait ? 1 : 0.35);
    }

    async confirm() {
        if (!this.portrait || !this.square) return;
        const source = this.square.toDataURL('image/jpeg', 0.85);
        await DataManager.setCustomPhoto({ portrait: this.portrait, source, style: this.styleKey });
        await setTextureFromDataUrl(this, CUSTOM_AVATAR_KEY, this.portrait);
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
        this.preview?.setTexture('__DEFAULT');
        if (this.textures.exists(PREVIEW_KEY)) this.textures.remove(PREVIEW_KEY);
        this.events.emit('photo-closed');
        this.scene.wake('ProfileScene');
        this.scene.stop();
    }
}
