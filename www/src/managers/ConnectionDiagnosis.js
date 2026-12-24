import { ONLINE_CONFIG } from '../data/onlineConfig.js';
import { versionUrl } from './UpdateCheck.js';

const PROBE_TIMEOUT_MS = 4000;

/**
 * True if `url` answers at all (any HTTP status, even 401/404): the server is up.
 * False on a network error or timeout.
 * @param {string} url
 * @param {{ fetchFn?: typeof fetch, timeoutMs?: number, headers?: Record<string, string> }} [options]
 */
export async function isReachable(
    url,
    { fetchFn = globalThis.fetch, timeoutMs = PROBE_TIMEOUT_MS, headers } = {}
) {
    if (!url || typeof fetchFn !== 'function') return false;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = setTimeout(() => controller?.abort(), timeoutMs);
    try {
        await fetchFn(url, { cache: 'no-store', signal: controller?.signal, headers });
        return true;
    } catch {
        return false;
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Why an online connection failed, so the lobby can tell the player something useful:
 * - 'offline': the phone has no internet;
 * - 'server':  internet works but the online server does not answer (e.g. paused);
 * - 'unknown': both answer (a passing glitch): try again.
 * @returns {Promise<'offline' | 'server' | 'unknown'>}
 */
export async function diagnoseConnection({
    onLine = globalThis.navigator?.onLine,
    serverUrl = ONLINE_CONFIG.SUPABASE_URL ? `${ONLINE_CONFIG.SUPABASE_URL}/rest/v1/` : '',
    siteUrl = versionUrl(),
    apiKey = ONLINE_CONFIG.SUPABASE_ANON_KEY,
    fetchFn = globalThis.fetch,
} = {}) {
    if (onLine === false) return 'offline';
    const [server, site] = await Promise.all([
        isReachable(serverUrl, { fetchFn, headers: apiKey ? { apikey: apiKey } : undefined }),
        isReachable(siteUrl, { fetchFn }),
    ]);
    if (server) return 'unknown';
    return site ? 'server' : 'offline';
}

/** i18n key of the message for each diagnosis. */
export const DIAGNOSIS_MESSAGE = {
    offline: 'CONNECTION_ERROR',
    server: 'SERVER_DOWN',
    unknown: 'CONNECTION_RETRY',
};
