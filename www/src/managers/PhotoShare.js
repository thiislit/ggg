/** Maximum accepted size of the received portrait (base64). A real portrait is around 8–15 KB. */
export const MAX_PORTRAIT_CHARS = 60_000;
const PNG_PREFIX = 'data:image/png;base64,';

/** Is it an acceptable portrait? (PNG data URL only and of reasonable size) */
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
 * Rules to see the rival's pixel art photo in Online Versus (no drawing:
 * the caller injects what to do with the photo, so it can be fully tested).
 *
 * Protections:
 * - Off by default and MUTUAL: there is only an exchange if BOTH turned on PHOTO SHARING.
 * - Only the pixel art portrait is sent (never the original photo), and only if the
 *   player uses it as avatar.
 * - It is validated on receipt (PNG, maximum size); the rival can hide it (🙈).
 * - Nothing is saved: the rival's photo lives only for the duration of the match.
 *
 * Messages through the room:
 * - 'photo-status' { enabled, reply }  ← each player's status (with reply)
 * - 'photo'        { data }            ← the portrait (PNG data URL)
 */
export class PhotoShare {
    /**
     * @param {any} channel OnlineChannel (send/on)
     * @param {{
     *   enabled?: boolean,
     *   getPortrait?: () => string | null,
     *   onRivalPhoto?: (data: string | null, info: { available: boolean, hidden: boolean }) => void,
     * }} [options]
     *   onRivalPhoto: "data" is the photo to SHOW (null if there is none or it is hidden);
     *   "info.available" tells whether there is a rival photo (to show the 🙈/👁️ button).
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
            // The rival came back after a drop: they may have lost our photo
            channel.on('rival-joined', () => {
                this.announce();
                this.sendPhoto();
            }),
        ];
        this.announce();
    }

    /** Both agreed to share photos. */
    get mutual() {
        return this.enabled && this.rivalEnabled;
    }

    announce(reply = false) {
        this.channel.send('photo-status', { enabled: this.enabled, reply });
    }

    /** Sends our portrait if there is mutual agreement and we use it as avatar. */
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
        if (data.data === this.rivalPhoto) return true; // we already had it (resend)
        // It is kept even if hidden: that way it can be shown again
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

    /** 🙈 Hide the rival's photo for the rest of the match. */
    hideRivalPhoto() {
        this.setHidden(true);
    }

    /** 🙈 hide / 👁️ show the rival's photo (it is not lost when hidden). */
    setHidden(hidden) {
        this.hidden = Boolean(hidden);
        this.notify();
    }

    /** @returns {boolean} true if it stays hidden */
    toggleHidden() {
        this.setHidden(!this.hidden);
        return this.hidden;
    }

    /** Photo that should be shown now (null if there is none or it is hidden). */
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
