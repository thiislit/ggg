import { ONLINE_CONFIG } from '../data/onlineConfig.js';
import { t } from './I18n.js';

/**
 * Sharing the code of an online room.
 * - App (Capacitor): native share menu (WhatsApp, Telegram, SMS...).
 * - Browser with Web Share (phones): system menu.
 * - If there is neither: copies the invite to the clipboard.
 *
 * The invite carries a `…/?room=12345` link: opening it, the game goes straight
 * to the room, and WhatsApp/iMessage show the preview card (og: tags
 * in index.html).
 */

const ROOM_PARAM = 'room';
const ROOM_CODE_RE = /^\d{5}$/;

/**
 * Public address of the game.
 * - On the web: the page itself (works on Netlify and on any other domain).
 * - In the native app (or on localhost): `ONLINE_CONFIG.PUBLIC_GAME_URL`.
 * @returns {string} '' if there is none (the invite goes without a link)
 */
export function getGameUrl({
    location = globalThis.location,
    capacitor = globalThis.Capacitor,
} = {}) {
    const isNative = Boolean(capacitor?.isNativePlatform?.());
    const isPublicWeb =
        !isNative &&
        /^https?:$/.test(location?.protocol || '') &&
        !/^(localhost|127\.0\.0\.1)$/.test(location?.hostname || '');
    const base = isPublicWeb
        ? `${location.origin}${location.pathname}`
        : ONLINE_CONFIG.PUBLIC_GAME_URL || '';
    if (!base) return '';
    return base.replace(/index\.html$/, '').replace(/\/?$/, '/');
}

/** Link that opens the game straight in the room. */
export function buildInviteLink(code, env) {
    const url = getGameUrl(env);
    return url ? `${url}?${ROOM_PARAM}=${code}` : '';
}

/** Text the invited friend receives. */
export function buildInviteText(code, env) {
    const link = buildInviteLink(code, env);
    const lines = [t('INVITE_CHALLENGE'), t('INVITE_CODE', { CODE: code })];
    if (link) lines.push(t('INVITE_JOIN', { LINK: link }));
    return lines.join('\n');
}

/**
 * Room code that comes in the invite link (`?room=12345`), or null.
 * @param {string} [search] window.location.search
 */
export function readInviteCode(search = globalThis.location?.search || '') {
    const code = new URLSearchParams(search).get(ROOM_PARAM);
    return code && ROOM_CODE_RE.test(code) ? code : null;
}

const isCancel = (error) =>
    error?.name === 'AbortError' || /cancel/i.test(String(error?.message || error));

/**
 * @param {string} code 5-digit code
 * @param {{ capacitor?: any, nav?: any, location?: any }} [env] Injectable for tests
 * @returns {Promise<'shared' | 'copied' | 'cancelled' | 'unavailable'>}
 */
export async function shareRoomCode(
    code,
    {
        capacitor = globalThis.Capacitor,
        nav = globalThis.navigator,
        location = globalThis.location,
    } = {}
) {
    const text = buildInviteText(code, { capacitor, location });
    const title = t('INVITE_TITLE');
    try {
        const nativeShare = capacitor?.isNativePlatform?.() && capacitor?.Plugins?.Share;
        if (nativeShare) {
            await nativeShare.share({ title, text, dialogTitle: t('INVITE_DIALOG') });
            return 'shared';
        }
        if (nav?.share) {
            await nav.share({ title, text });
            return 'shared';
        }
    } catch (error) {
        if (isCancel(error)) return 'cancelled';
        // If the menu fails, try copying
    }
    try {
        if (nav?.clipboard?.writeText) {
            await nav.clipboard.writeText(text);
            return 'copied';
        }
    } catch {
        // No clipboard permission
    }
    return 'unavailable';
}
