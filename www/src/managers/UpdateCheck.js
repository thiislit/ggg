import { APP_VERSION } from '../constants/version.js';
import { ONLINE_CONFIG } from '../data/onlineConfig.js';
import { compareVersions } from './Onboarding.js';
import { Storage } from './Storage.js';

/**
 * "New version available" notice.
 *
 * Every web deploy publishes `version.json` (written by scripts/sync-version.mjs):
 *   { "latest": "1.4.0", "minimum": "1.3.0" }
 * The game reads it when the menu opens and compares it with its own version:
 * - older than `latest`  → optional notice (UPDATE / LATER), once per version;
 * - older than `minimum` → required notice (e.g. the online protocol changed).
 * Without internet, or if the file is missing, nothing happens.
 */

/** Store ids. The App Store id is given by Apple when the app is published. */
export const STORE_IDS = {
    ANDROID_PACKAGE: 'com.axel.rpsretro',
    IOS_APP_STORE_ID: '', // e.g. '1234567890'; empty = no store button on iPhone yet
};

const DISMISSED_KEY = 'updateDismissed';
const TIMEOUT_MS = 4000;

/**
 * @param {string} current version of this game
 * @param {{ latest?: string, minimum?: string } | null} info contents of version.json
 * @returns {'none' | 'optional' | 'required'}
 */
export function updateStatus(current, info) {
    const valid = (v) => typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v);
    if (!info) return 'none';
    if (valid(info.minimum) && compareVersions(current, info.minimum) < 0) return 'required';
    if (valid(info.latest) && compareVersions(current, info.latest) < 0) return 'optional';
    return 'none';
}

/** Address of version.json: the page's own site on the web, the public site in the app. */
export function versionUrl({
    capacitor = globalThis.Capacitor,
    publicUrl = ONLINE_CONFIG.PUBLIC_GAME_URL,
} = {}) {
    if (capacitor?.isNativePlatform?.()) {
        return publicUrl ? `${publicUrl.replace(/\/$/, '')}/version.json` : '';
    }
    return 'version.json';
}

/**
 * What the UPDATE button does: 'reload' on the web, a store link in the app,
 * or null when there is no store to send the player to (iPhone before publishing).
 * @returns {string | null}
 */
export function updateAction({ capacitor = globalThis.Capacitor, ids = STORE_IDS } = {}) {
    if (!capacitor?.isNativePlatform?.()) return 'reload';
    const platform = capacitor.getPlatform?.();
    if (platform === 'android') {
        return `https://play.google.com/store/apps/details?id=${ids.ANDROID_PACKAGE}`;
    }
    if (platform === 'ios' && ids.IOS_APP_STORE_ID) {
        return `https://apps.apple.com/app/id${ids.IOS_APP_STORE_ID}`;
    }
    return null;
}

/**
 * Reads version.json. Never throws: null if offline, slow, missing or malformed.
 * @returns {Promise<{ latest?: string, minimum?: string } | null>}
 */
export async function fetchVersionInfo({
    url = versionUrl(),
    fetchFn = globalThis.fetch,
    timeoutMs = TIMEOUT_MS,
} = {}) {
    if (!url || typeof fetchFn !== 'function') return null;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = setTimeout(() => controller?.abort(), timeoutMs);
    try {
        const response = await fetchFn(url, { cache: 'no-store', signal: controller?.signal });
        if (!response?.ok) return null;
        const info = await response.json();
        return info && typeof info === 'object' ? info : null;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
}

/** Opens the store (app) or reloads the page (web). */
export function runUpdateAction(action, { location = globalThis.location } = {}) {
    if (!action || !location) return;
    if (action === 'reload') location.reload();
    // In Capacitor, leaving the app's own pages opens the system (Play Store / App Store)
    else location.href = action;
}

export const UpdateCheck = {
    /** @type {Promise<any> | null} version.json is read once per session */
    pending: null,
    shownThisSession: false,

    /** Starts reading version.json (call it early; the result is reused). */
    check(options) {
        if (!this.pending) this.pending = fetchVersionInfo(options);
        return this.pending;
    },

    /**
     * The notice to show now, or null.
     * @returns {Promise<{ latest: string, required: boolean, action: string | null } | null>}
     */
    async pendingNotice({ current = APP_VERSION, action = updateAction() } = {}) {
        const info = await this.check();
        const status = updateStatus(current, info);
        if (status === 'none') return null;
        const latest = info.latest || info.minimum;
        if (status === 'optional') {
            // Optional: only if the player can act on it, once per session and per version
            if (!action || this.shownThisSession) return null;
            if ((await Storage.get(DISMISSED_KEY, null)) === latest) return null;
            this.shownThisSession = true;
        }
        return { latest, required: status === 'required', action };
    },

    /** LATER: do not show the notice again for this version. */
    async dismiss(version) {
        await Storage.set(DISMISSED_KEY, version);
    },
};
