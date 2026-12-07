import Phaser from 'phaser'; // Import Phaser via importmap
import { CONFIG } from '../../data/config.js';
import { AudioManager } from '../../managers/AudioManager.js';
import { PIXEL_SKIN, DEFAULT_PIXEL, addPixelFrame, labelStyleFor, fitText } from './PixelFrame.js';

const WIDTH = 304;
const HEIGHT = 72;
/** Cuánto baja el texto al presionar (la plantilla presionada baja 2 píxeles). */
const PRESS_OFFSET = 2 * DEFAULT_PIXEL;
const PRESS_MS = 120;

/**
 * Componente de Botón Retro Reutilizable
 * Encapsula visual, animación y sonido en un solo objeto.
 *
 * Aspecto 16 bits: plantillas de www/assets/ui (botón normal y presionado) pintadas
 * con el color del botón. Sin WebGL se usa el dibujo plano anterior.
 */
export class RetroButton extends Phaser.GameObjects.Container {
    constructor(scene, x, y, text, color, callback, scale = 1) {
        super(scene, x, y);
        this.scene = scene;
        this.callback = callback;
        this.color = color;
        this.setScale(scale);

        // --- 1. FONDO: plantilla 16 bits (o dibujo plano si no hay WebGL) ---
        this.skin = addPixelFrame(scene, PIXEL_SKIN.BUTTON, 0, 0, WIDTH, HEIGHT, color);
        this.skinDown = this.skin
            ? addPixelFrame(scene, PIXEL_SKIN.BUTTON_DOWN, 0, 0, WIDTH, HEIGHT, color)
            : null;
        this.skinDown?.setVisible(false);

        if (!this.skin) this.createFlatBackground(color);

        // --- 2. TEXTO ---
        this.label = this.scene.add
            .text(0, this.skin ? -2 : 0, text, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '18px',
                fill: '#000000',
            })
            .setOrigin(0.5);
        this.labelY = this.label.y;
        this.applyLabelStyle(color);
        fitText(this.label, WIDTH - 36); // textos largos (traducciones) se encogen para caber

        // --- 3. ÁREA INTERACTIVA ---
        // Rectángulo invisible para los clics (mismo tamaño en ambos estilos)
        this.hit = this.scene.add.zone(0, 0, WIDTH, HEIGHT);
        this.hit.setInteractive({ useHandCursor: true });

        this.add(
            [this.glow, this.bg, this.skin, this.skinDown, this.label, this.hit].filter(Boolean)
        );

        // --- 4. EVENTOS ---
        this.hit.on('pointerdown', () => this.onDown());
        this.hit.on('pointerup', () => this.onUp());
        this.hit.on('pointerover', () => this.onHover(true));
        this.hit.on('pointerout', () => this.onHover(false));

        // Añadir este componente a la escena y darle profundidad base
        this.scene.add.existing(this);
        this.setDepth(10);
    }

    /** Diseño anterior (plano con halo) para dispositivos sin WebGL. */
    createFlatBackground(color) {
        this.glow = this.scene.add.graphics();
        this.glow.fillStyle(0xffffff, 0.3);
        this.glow.fillRoundedRect(-160, -40, 320, 80, 20);
        this.glow.alpha = 0;
        this.scene.tweens.add({
            targets: this.glow,
            alpha: 0.6,
            duration: 800,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
        });
        this.bg = this.scene.add.graphics();
        this.drawBackground(color);
    }

    drawBackground(color) {
        if (!this.bg) return;
        this.bg.clear();
        this.bg.fillStyle(color, 1);
        this.bg.fillRoundedRect(-150, -35, 300, 70, CONFIG.UI.BUTTON_RADIUS);
        this.bg.lineStyle(CONFIG.UI.BORDER_WIDTH, 0xffffff, 1);
        this.bg.strokeRoundedRect(-150, -35, 300, 70, CONFIG.UI.BUTTON_RADIUS);
    }

    applyLabelStyle(color) {
        const { fill, shadow } = labelStyleFor(color);
        this.label.setColor(fill);
        if (shadow) this.label.setShadow(2, 2, '#000000', 0, false, true);
        else this.label.setShadow(0, 0, '#000000', 0, false, false);
    }

    /** Muestra la plantilla presionada (16 bits) o hace el rebote (diseño plano). */
    setPressed(isPressed) {
        if (!this.skin) return;
        this.skin.setVisible(!isPressed);
        this.skinDown.setVisible(isPressed);
        this.label.y = this.labelY + (isPressed ? PRESS_OFFSET : 0);
    }

    onDown() {
        AudioManager.playSFX(this.scene, 'sfx_button');
        if (navigator.vibrate) navigator.vibrate(20);

        if (this.skin) {
            this.setPressed(true);
            this.scene.time.delayedCall(PRESS_MS, () => this.active && this.setPressed(false));
            return;
        }
        this.scene.tweens.add({
            targets: this,
            scale: 0.95,
            duration: CONFIG.TIMING.BUTTON_BOUNCE,
            yoyo: true,
        });
    }

    onUp() {
        // Pequeño retardo para que se vea la animación antes de ejecutar el callback
        this.scene.time.delayedCall(150, () => {
            if (this.callback) this.callback();
        });
    }

    onHover(isOver) {
        if (this.skin) {
            // 16 bits: aclarar un poco al pasar el ratón (no hay halo)
            this.skin.setAlpha(isOver ? 0.85 : 1);
            return;
        }
        this.scene.tweens.add({
            targets: this.glow,
            alpha: isOver ? 0.9 : 0.6,
            duration: 200,
        });
    }

    // Método para cambiar el texto dinámicamente
    setText(newText) {
        this.label.setText(newText);
        fitText(this.label, WIDTH - 36);
    }

    // Método para cambiar el color (útil para temas)
    setColor(newColor) {
        this.color = newColor;
        this.skin?.setTint(newColor);
        this.skinDown?.setTint(newColor);
        this.drawBackground(newColor);
        this.applyLabelStyle(newColor);
    }
}
