import { isValidClip } from './VoiceClip.js';

/** Pausa obligatoria entre dos mensajes tuyos. */
export const VOICE_COOLDOWN_MS = 3000;
/** Mínimo entre dos mensajes recibidos (protege de un rival que inunde la sala). */
export const VOICE_MIN_RECEIVE_GAP_MS = 2000;

/**
 * Reglas de los mensajes de voz en Online Versus (sin dibujo ni micrófono:
 * eso lo inyecta quien lo usa, así se puede probar entero).
 *
 * Protecciones:
 * - Cada jugador lo activa por su cuenta (apagado por defecto).
 * - Solo puedes enviar si el rival TAMBIÉN lo tiene activado.
 * - Solo oyes al rival si tú lo tienes activado y no lo silenciaste.
 * - Máximo 5 s por mensaje, pausa de 3 s entre mensajes, y se descartan
 *   audios inválidos o demasiado seguidos.
 * - Nada se guarda: el audio va directo al rival por la sala y se reproduce.
 *
 * Mensajes por la sala:
 * - 'voice-status' { enabled, reply }  ← estado de cada uno (con respuesta, como la revancha)
 * - 'voice'        { data, rate, ms }  ← el audio
 */
export class VoiceChat {
    /**
     * @param {any} channel OnlineChannel (send/on)
     * @param {{
     *   enabled?: boolean,
     *   now?: () => number,
     *   onPlay?: (clip: any) => void,
     *   onChange?: (state: any) => void,
     * }} [options]
     */
    constructor(
        channel,
        { enabled = false, now = Date.now, onPlay = () => {}, onChange = () => {} } = {}
    ) {
        this.channel = channel;
        this.enabled = enabled;
        this.now = now;
        this.onPlay = onPlay;
        this.onChange = onChange;
        this.rivalEnabled = false;
        this.rivalMuted = false;
        this.recording = false;
        this.cooldownUntil = 0;
        this.lastReceivedAt = -Infinity;
        this.unsubscribers = [
            channel.on('voice-status', (data) => this.onStatus(data)),
            channel.on('voice', (clip) => this.onClip(clip)),
            // El rival volvió tras un corte: volver a decirle nuestro estado
            channel.on('rival-joined', () => this.announce()),
        ];
        this.announce();
    }

    /** Estado para dibujar los botones. */
    get state() {
        return {
            enabled: this.enabled,
            rivalEnabled: this.rivalEnabled,
            rivalMuted: this.rivalMuted,
            recording: this.recording,
            coolingDown: this.now() < this.cooldownUntil,
            canSend: this.canSend(),
        };
    }

    canSend() {
        return (
            this.enabled && this.rivalEnabled && !this.recording && this.now() >= this.cooldownUntil
        );
    }

    announce(reply = false) {
        this.channel.send('voice-status', { enabled: this.enabled, reply });
    }

    onStatus(data) {
        this.rivalEnabled = Boolean(data?.enabled);
        if (!data?.reply) this.announce(true); // contestar para que el otro sepa el nuestro
        this.changed();
    }

    setEnabled(enabled) {
        if (this.enabled === Boolean(enabled)) return;
        this.enabled = Boolean(enabled);
        this.announce();
        this.changed();
    }

    toggleRivalMute() {
        this.rivalMuted = !this.rivalMuted;
        this.changed();
        return this.rivalMuted;
    }

    /** Empezó a grabar (solo si está permitido). */
    beginRecording() {
        if (!this.canSend()) return false;
        this.recording = true;
        this.changed();
        return true;
    }

    /** Terminó de grabar: envía el audio (o nada si se canceló) y empieza la pausa. */
    finishRecording(clip) {
        if (!this.recording) return false;
        this.recording = false;
        this.cooldownUntil = this.now() + VOICE_COOLDOWN_MS;
        const sent = Boolean(clip && isValidClip(clip) && this.rivalEnabled && this.enabled);
        if (sent) this.channel.send('voice', { data: clip.data, rate: clip.rate, ms: clip.ms });
        this.changed();
        return sent;
    }

    /** Se canceló la grabación (p. ej. micrófono denegado): sin pausa. */
    cancelRecording() {
        if (!this.recording) return;
        this.recording = false;
        this.changed();
    }

    onClip(clip) {
        if (!this.enabled || this.rivalMuted || !isValidClip(clip)) return false;
        const now = this.now();
        if (now - this.lastReceivedAt < VOICE_MIN_RECEIVE_GAP_MS) return false;
        this.lastReceivedAt = now;
        this.onPlay(clip);
        return true;
    }

    changed() {
        this.onChange(this.state);
    }

    destroy() {
        this.unsubscribers.forEach((off) => off());
        this.unsubscribers = [];
        this.onPlay = () => {};
        this.onChange = () => {};
    }
}
