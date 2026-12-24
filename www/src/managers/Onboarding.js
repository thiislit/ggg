import { Storage } from './Storage.js';
import { WHATS_NEW } from '../data/WhatsNew.js';

/** First-time tips (each one is shown only once). */
export const TIPS = {
    PROFILE_PHOTO: 'profile-photo',
    LOBBY_SHARE: 'lobby-share',
    MATCH_VOICE: 'match-voice',
};

const KEYS = { TIPS_SEEN: 'tipsSeen', LAST_VERSION: 'lastSeenVersion' };

/** Compares "1.2.0" versions (negative if a < b). */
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
 * What's new that a player who went from `previous` to `current` has not seen.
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
 * Remembers which tips the player saw and the last version they opened.
 * - New player: does not see WHAT'S NEW (everything is new to them); does see the tips.
 * - Updating player: sees WHAT'S NEW once.
 */
export const Onboarding = {
    seen: new Set(),
    lastVersion: null,
    /** The player had already played when the game opened (decided before this session's intro). */
    returningAtLaunch: false,

    /**
     * @param {{ returningPlayer?: boolean }} [options] returningPlayer: read at startup,
     *   before the first-launch intro marks the player as having seen it.
     */
    async init({ returningPlayer = false } = {}) {
        this.returningAtLaunch = returningPlayer;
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
     * What's new to show now (and marks it as seen).
     * @param {string} currentVersion
     * @param {boolean} isReturningPlayer the player had played before
     */
    async takeWhatsNew(currentVersion, isReturningPlayer) {
        const previous = this.lastVersion;
        if (previous === currentVersion) return [];
        this.lastVersion = currentVersion;
        await Storage.set(KEYS.LAST_VERSION, currentVersion);
        // No saved version: either a new player, or coming from a version without this notice
        if (!previous && !isReturningPlayer) return [];
        return whatsNewSince(previous, currentVersion);
    },
};
