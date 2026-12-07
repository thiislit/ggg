import { Storage } from './Storage.js';
import { WHATS_NEW } from '../data/WhatsNew.js';

/** Consejos de primera vez (cada uno se muestra una sola vez). */
export const TIPS = {
    PROFILE_PHOTO: 'profile-photo',
    LOBBY_SHARE: 'lobby-share',
    MATCH_VOICE: 'match-voice',
};

const KEYS = { TIPS_SEEN: 'tipsSeen', LAST_VERSION: 'lastSeenVersion' };

/** Compara versiones "1.2.0" (negativo si a < b). */
export function compareVersions(a, b) {
    const pa = String(a).split('.').map(Number);
    const pb = String(b).split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const diff = (pa[i] || 0) - (pb[i] || 0);
        if (diff !== 0) return diff;
    }
    return 0;
}

/**
 * Novedades que no ha visto un jugador que pasó de `previous` a `current`.
 * @returns {{ version: string, items: string[] }[]}
 */
export function whatsNewSince(previous, current, entries = WHATS_NEW) {
    return entries.filter(
        (entry) =>
            compareVersions(entry.version, current) <= 0 &&
            (!previous || compareVersions(entry.version, previous) > 0)
    );
}

/**
 * Recuerda qué consejos vio el jugador y la última versión que abrió.
 * - Jugador nuevo: no ve WHAT'S NEW (todo es nuevo para él); sí los consejos.
 * - Jugador que actualiza: ve WHAT'S NEW una vez.
 */
export const Onboarding = {
    seen: new Set(),
    lastVersion: null,

    async init() {
        const seen = await Storage.get(KEYS.TIPS_SEEN, []);
        this.seen = new Set(Array.isArray(seen) ? seen : []);
        this.lastVersion = await Storage.get(KEYS.LAST_VERSION, null);
    },

    shouldShowTip(id) {
        return !this.seen.has(id);
    },

    async markTipSeen(id) {
        if (this.seen.has(id)) return;
        this.seen.add(id);
        await Storage.set(KEYS.TIPS_SEEN, [...this.seen]);
    },

    /**
     * Novedades a enseñar ahora (y las da por vistas).
     * @param {string} currentVersion
     * @param {boolean} isReturningPlayer el jugador ya había jugado antes
     */
    async takeWhatsNew(currentVersion, isReturningPlayer) {
        const previous = this.lastVersion;
        if (previous === currentVersion) return [];
        this.lastVersion = currentVersion;
        await Storage.set(KEYS.LAST_VERSION, currentVersion);
        // Sin versión guardada: o es un jugador nuevo, o venía de una versión sin este aviso
        if (!previous && !isReturningPlayer) return [];
        return whatsNewSince(previous, currentVersion);
    },
};
