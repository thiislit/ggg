/**
 * Compartir el código de una sala online.
 * - App (Capacitor): menú nativo de compartir (WhatsApp, Telegram, SMS...).
 * - Navegador con Web Share (móviles): menú del sistema.
 * - Si no hay ninguno: copia el código al portapapeles.
 */

/** Texto que recibe el amigo invitado. */
export function buildInviteText(code) {
    return `Play RPS Retro with me! Room code: ${code}`;
}

const isCancel = (error) =>
    error?.name === 'AbortError' || /cancel/i.test(String(error?.message || error));

/**
 * @param {string} code Código de 5 dígitos
 * @param {{ capacitor?: any, nav?: any }} [env] Inyectable para tests
 * @returns {Promise<'shared' | 'copied' | 'cancelled' | 'unavailable'>}
 */
export async function shareRoomCode(
    code,
    { capacitor = globalThis.Capacitor, nav = globalThis.navigator } = {}
) {
    const text = buildInviteText(code);
    try {
        const nativeShare = capacitor?.isNativePlatform?.() && capacitor?.Plugins?.Share;
        if (nativeShare) {
            await nativeShare.share({ title: 'RPS Retro', text, dialogTitle: 'Invite a friend' });
            return 'shared';
        }
        if (nav?.share) {
            await nav.share({ title: 'RPS Retro', text });
            return 'shared';
        }
    } catch (error) {
        if (isCancel(error)) return 'cancelled';
        // Si el menú falla, se intenta copiar
    }
    try {
        if (nav?.clipboard?.writeText) {
            await nav.clipboard.writeText(code);
            return 'copied';
        }
    } catch {
        // Sin permiso de portapapeles
    }
    return 'unavailable';
}
