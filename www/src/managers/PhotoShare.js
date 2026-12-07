/** Tamaño máximo aceptado del retrato recibido (base64). Un retrato real ronda 8–15 KB. */
export const MAX_PORTRAIT_CHARS = 60_000;
const PNG_PREFIX = 'data:image/png;base64,';

/** ¿Es un retrato aceptable? (solo PNG en data URL y de tamaño razonable) */
export function isValidPortrait(data) {
    return (
        typeof data === 'string' &&
        data.startsWith(PNG_PREFIX) &&
        data.length > PNG_PREFIX.length + 32 &&
        data.length <= MAX_PORTRAIT_CHARS &&
        /^[A-Za-z0-9+/=]+$/.test(data.slice(PNG_PREFIX.length))
    );
}

/**
 * Reglas para ver la foto pixel art del rival en Online Versus (sin dibujo:
 * quien lo usa inyecta qué hacer con la foto, así se prueba entero).
 *
 * Protecciones:
 * - Apagado por defecto y MUTUO: solo hay intercambio si los DOS activaron PHOTO SHARING.
 * - Solo se envía el retrato pixel art (nunca la foto original), y solo si el
 *   jugador lo usa como avatar.
 * - Al recibir se valida (PNG, tamaño máximo); el rival puede ocultarla (🙈).
 * - Nada se guarda: la foto del rival vive solo mientras dura la partida.
 *
 * Mensajes por la sala:
 * - 'photo-status' { enabled, reply }  ← estado de cada uno (con respuesta)
 * - 'photo'        { data }            ← el retrato (PNG data URL)
 */
export class PhotoShare {
    /**
     * @param {any} channel OnlineChannel (send/on)
     * @param {{
     *   enabled?: boolean,
     *   getPortrait?: () => string | null,
     *   onRivalPhoto?: (data: string | null, info: { available: boolean, hidden: boolean }) => void,
     * }} [options]
     *   onRivalPhoto: "data" es la foto a MOSTRAR (null si no hay o está oculta);
     *   "info.available" indica si hay foto del rival (para enseñar el botón 🙈/👁️).
     */
    constructor(
        channel,
        { enabled = false, getPortrait = () => null, onRivalPhoto = () => {} } = {}
    ) {
        this.channel = channel;
        this.enabled = enabled;
        this.getPortrait = getPortrait;
        this.onRivalPhoto = onRivalPhoto;
        this.rivalEnabled = false;
        this.rivalPhoto = null;
        this.hidden = false;
        this.unsubscribers = [
            channel.on('photo-status', (data) => this.onStatus(data)),
            channel.on('photo', (data) => this.onPhoto(data)),
            // El rival volvió tras un corte: puede haber perdido nuestra foto
            channel.on('rival-joined', () => {
                this.announce();
                this.sendPhoto();
            }),
        ];
        this.announce();
    }

    /** Los dos aceptaron compartir fotos. */
    get mutual() {
        return this.enabled && this.rivalEnabled;
    }

    announce(reply = false) {
        this.channel.send('photo-status', { enabled: this.enabled, reply });
    }

    /** Envía nuestro retrato si hay acuerdo mutuo y lo usamos como avatar. */
    sendPhoto() {
        const data = this.mutual ? this.getPortrait() : null;
        if (!isValidPortrait(data)) return false;
        this.channel.send('photo', { data });
        return true;
    }

    onStatus(data) {
        this.rivalEnabled = Boolean(data?.enabled);
        if (!data?.reply) this.announce(true);
        if (this.mutual) this.sendPhoto();
        else this.clearRivalPhoto();
    }

    onPhoto(data) {
        if (!this.mutual || !isValidPortrait(data?.data)) return false;
        if (data.data === this.rivalPhoto) return true; // ya la teníamos (reenvío)
        // Se guarda aunque esté oculta: así se puede volver a mostrar
        this.rivalPhoto = data.data;
        this.notify();
        return true;
    }

    setEnabled(enabled) {
        if (this.enabled === Boolean(enabled)) return;
        this.enabled = Boolean(enabled);
        this.announce();
        if (this.mutual) this.sendPhoto();
        else this.clearRivalPhoto();
    }

    /** 🙈 Ocultar la foto del rival durante el resto de la partida. */
    hideRivalPhoto() {
        this.setHidden(true);
    }

    /** 🙈 ocultar / 👁️ mostrar la foto del rival (no se pierde al ocultarla). */
    setHidden(hidden) {
        this.hidden = Boolean(hidden);
        this.notify();
    }

    /** @returns {boolean} true si queda oculta */
    toggleHidden() {
        this.setHidden(!this.hidden);
        return this.hidden;
    }

    /** Foto que debe verse ahora (null si no hay o está oculta). */
    get visiblePhoto() {
        return this.hidden ? null : this.rivalPhoto;
    }

    notify() {
        this.onRivalPhoto(this.visiblePhoto, {
            available: Boolean(this.rivalPhoto),
            hidden: this.hidden,
        });
    }

    clearRivalPhoto() {
        if (!this.rivalPhoto) return;
        this.rivalPhoto = null;
        this.notify();
    }

    destroy() {
        this.unsubscribers.forEach((off) => off());
        this.unsubscribers = [];
        this.onRivalPhoto = () => {};
    }
}
