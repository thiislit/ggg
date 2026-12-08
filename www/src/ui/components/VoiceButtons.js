import { CONFIG } from '../../data/config.js';
import { PIXEL_SKIN, addPixelImage, paintPiece } from './PixelFrame.js';
import { ICON, addIcon, iconKey } from './PixelIcons.js';

/** Esquina superior derecha del marco del avatar (228 x 228, centrado en 0,0). */
const CORNER = { x: 104, y: -104 };
/** Botón redondo 16 bits: 24 px x 3 = 72 (cómodo para el dedo en un teléfono). */
const BUTTON_PIXEL = 3;
const FLAT_RADIUS = 36;
const OFF_COLOR = CONFIG.PALETTE.OFF_DARK;
const REC_COLOR = CONFIG.PALETTE.REC;
/** Avisos por encima de todo el combate (botones de elección = 500, PLAY = 2000). */
const HINT_DEPTH = 2600;

/**
 * Botones de voz pegados a la esquina de cada avatar (se mueven con él al cambiar
 * de lado), para que se sienta que los personajes se hablan:
 * - En TU avatar: el micrófono. Apagado (altavoz tachado) → tocar lo activa. Activado (micro) → tocar
 *   graba hasta 5 s (cuenta atrás dentro del botón; tocar otra vez lo envía antes).
 * - En el avatar del RIVAL: su estado (altavoz tachado = apagado / altavoz = activado). Tocar lo silencia.
 */
export class VoiceButtons {
    /**
     * @param {Phaser.Scene} scene
     * @param {{ myAvatar: any, rivalAvatar: any, onMyTap: () => void, onRivalTap: () => void }} options
     */
    constructor(scene, { myAvatar, rivalAvatar, onMyTap, onRivalTap }) {
        this.scene = scene;
        this.myAvatar = myAvatar;
        this.rivalAvatar = rivalAvatar;
        this.mine = this.createButton(myAvatar, onMyTap);
        this.theirs = this.createButton(rivalAvatar, onRivalTap);
        this.countdownTimer = null;
        this.hintText = null;
    }

    createButton(avatar, onTap) {
        const scene = this.scene;
        const container = scene.add.container(CORNER.x, CORNER.y);
        const pixel = addPixelImage(scene, PIXEL_SKIN.ROUND, 0, 0, BUTTON_PIXEL, OFF_COLOR);
        const background = pixel || scene.add.circle(0, 0, FLAT_RADIUS, OFF_COLOR);
        const icon = addIcon(scene, 0, -1, ICON.SOUND_OFF, 3);
        // Cuenta atrás al grabar (5, 4, 3...): ocupa el sitio del icono
        const count = scene.add
            .text(0, -1, '', { fontFamily: CONFIG.FONTS.MAIN, fontSize: '26px', color: '#ffffff' })
            .setOrigin(0.5)
            .setVisible(false);
        container.add([background, icon, count]);
        // Zona táctil más grande que el botón (dedo)
        container.setSize(88, 88).setInteractive({ useHandCursor: true });
        container.on('pointerdown', (pointer, x, y, event) => {
            event?.stopPropagation?.();
            this.scene.tweens.add({ targets: container, scale: 0.85, duration: 60, yoyo: true });
            onTap();
        });
        avatar?.add(container);
        return { container, background, icon, count };
    }

    /** Pinta ambos botones según el estado de VoiceChat. */
    render(state) {
        if (!this.mine) return;
        const primary = CONFIG.THEME.primary;
        const mine = this.mine;
        if (!state.enabled) this.paint(mine, OFF_COLOR, ICON.SOUND_OFF, 1);
        else if (state.recording)
            this.paint(mine, REC_COLOR, null, 1); // sigue la cuenta atrás
        else this.paint(mine, primary, ICON.MIC, state.canSend ? 1 : 0.5);

        if (!state.rivalEnabled) this.paint(this.theirs, OFF_COLOR, ICON.SOUND_OFF, 1);
        else if (state.rivalMuted) this.paint(this.theirs, REC_COLOR, ICON.SOUND_OFF, 1);
        else this.paint(this.theirs, primary, ICON.SOUND_ON, 1);
    }

    /** @param {string | null} icon null = dejar el que hay */
    paint(button, color, icon, alpha) {
        paintPiece(button.background, color);
        if (icon) button.icon.setTexture(iconKey(icon));
        button.container.setAlpha(alpha);
    }

    /** Cuenta atrás 5, 4, 3... dentro de tu botón mientras grabas. */
    startCountdown(ms) {
        this.stopCountdown();
        let remaining = Math.ceil(ms / 1000);
        const show = () => {
            if (!this.mine) return;
            this.mine.icon.setVisible(false);
            this.mine.count.setText(String(remaining)).setVisible(true);
        };
        show();
        this.scene.tweens.add({
            targets: this.mine.container,
            scale: 1.15,
            duration: 300,
            yoyo: true,
            repeat: -1,
        });
        this.countdownTimer = this.scene.time.addEvent({
            delay: 1000,
            repeat: remaining - 1,
            callback: () => {
                remaining -= 1;
                if (remaining > 0) show();
            },
        });
    }

    stopCountdown() {
        this.countdownTimer?.remove(false);
        this.countdownTimer = null;
        if (!this.mine) return;
        this.scene.tweens.killTweensOf(this.mine.container);
        this.mine.container.setScale(1);
        this.mine.count.setVisible(false);
        this.mine.icon.setVisible(true);
    }

    /**
     * Feedback de "este avatar está hablando": el avatar late y su botón vibra
     * durante lo que dura el audio.
     * @param {'mine' | 'rival'} who
     */
    speak(who, ms) {
        const avatar = who === 'mine' ? this.myAvatar : this.rivalAvatar;
        const button = who === 'mine' ? this.mine : this.theirs;
        if (!avatar || !button) return;
        const beats = Math.max(1, Math.round(ms / 300));
        this.scene.tweens.add({
            targets: avatar,
            scale: 1.04,
            duration: 150,
            yoyo: true,
            repeat: beats - 1,
            onComplete: () => avatar.setScale(1),
        });
        this.scene.tweens.add({
            targets: button.container,
            angle: { from: -12, to: 12 },
            duration: 100,
            yoyo: true,
            repeat: beats * 1.5,
            onComplete: () => button.container.setAngle(0),
        });
    }

    /**
     * Mensaje corto bajo tu avatar ("VOICE ON", "RIVAL VOICE IS OFF"...).
     * Va en la escena (no dentro del avatar) con profundidad alta, para que nunca
     * quede detrás de los botones de piedra, papel y tijera.
     */
    hint(text) {
        if (!this.myAvatar) return;
        this.hintText?.destroy();
        const label = this.scene.add
            .text(this.myAvatar.x, this.myAvatar.y + 150, text, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '13px',
                color: '#ffffff',
                backgroundColor: '#000000',
                align: 'center',
                lineSpacing: 6,
                padding: { x: 10, y: 8 },
            })
            .setOrigin(0.5)
            .setDepth(HINT_DEPTH);
        // Borde del color del tema alrededor del aviso
        const border = this.scene.add
            .rectangle(label.x, label.y, label.width + 6, label.height + 6)
            .setStrokeStyle(3, CONFIG.THEME.primary)
            .setDepth(HINT_DEPTH);
        this.hintText = label;
        this.hintBorder?.destroy();
        this.hintBorder = border;
        this.scene.tweens.add({
            targets: [label, border],
            alpha: 0,
            delay: 2200,
            duration: 400,
            onComplete: () => {
                label.destroy();
                border.destroy();
                if (this.hintText === label) this.hintText = null;
                if (this.hintBorder === border) this.hintBorder = null;
            },
        });
    }

    destroy() {
        this.stopCountdown();
        this.mine?.container.destroy();
        this.theirs?.container.destroy();
        this.hintText?.destroy();
        this.hintBorder?.destroy();
        this.mine = null;
        this.theirs = null;
    }
}
