import { ONLINE_CONFIG } from '../data/onlineConfig.js';
import { t } from './I18n.js';

/**
 * Compartir el código de una sala online.
 * - App (Capacitor): menú nativo de compartir (WhatsApp, Telegram, SMS...).
 * - Navegador con Web Share (móviles): menú del sistema.
 * - Si no hay ninguno: copia la invitación al portapapeles.
 *
 * La invitación lleva un link `…/?room=12345`: al abrirlo, el juego entra directo
 * a la sala, y WhatsApp/iMessage muestran la tarjeta de vista previa (etiquetas
 * og: de index.html).
 */

const ROOM_PARAM = 'room';
const ROOM_CODE_RE = /^\d{5}$/;

/**
 * Dirección pública del juego.
 * - En la web: la propia página (funciona en Netlify y en cualquier otro dominio).
 * - En la app nativa (o en localhost): `ONLINE_CONFIG.PUBLIC_GAME_URL`.
 * @returns {string} '' si no hay ninguna (la invitación va sin link)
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

/** Link que abre el juego directamente en la sala. */
export function buildInviteLink(code, env) {
    const url = getGameUrl(env);
    return url ? `${url}?${ROOM_PARAM}=${code}` : '';
}

/** Texto que recibe el amigo invitado. */
export function buildInviteText(code, env) {
    const link = buildInviteLink(code, env);
    const lines = [t('INVITE_CHALLENGE'), t('INVITE_CODE', { CODE: code })];
    if (link) lines.push(t('INVITE_JOIN', { LINK: link }));
    return lines.join('\n');
}

/**
 * Código de sala que viene en el link de invitación (`?room=12345`), o null.
 * @param {string} [search] window.location.search
 */
export function readInviteCode(search = globalThis.location?.search || '') {
    const code = new URLSearchParams(search).get(ROOM_PARAM);
    return code && ROOM_CODE_RE.test(code) ? code : null;
}

const isCancel = (error) =>
    error?.name === 'AbortError' || /cancel/i.test(String(error?.message || error));

/**
 * @param {string} code Código de 5 dígitos
 * @param {{ capacitor?: any, nav?: any, location?: any }} [env] Inyectable para tests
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
        // Si el menú falla, se intenta copiar
    }
    try {
        if (nav?.clipboard?.writeText) {
            await nav.clipboard.writeText(text);
            return 'copied';
        }
    } catch {
        // Sin permiso de portapapeles
    }
    return 'unavailable';
}
