import { APP_VERSION } from '../constants/version.js';
import { getLanguage } from './I18n.js';

/** Longest comment accepted (characters). */
export const FEEDBACK_MAX_LENGTH = 500;

/** 'android' | 'ios' | 'web' */
export function currentPlatform(capacitor = globalThis.Capacitor) {
    return capacitor?.isNativePlatform?.() ? capacitor.getPlatform?.() || 'native' : 'web';
}

/**
 * Comment ready to send, or null if it is empty.
 * Only what the player wrote plus the game version, language and platform: no name or profile.
 * @param {string} message
 */
export function buildFeedback(
    message,
    { version = APP_VERSION, language = getLanguage(), platform = currentPlatform() } = {}
) {
    const text = String(message ?? '')
        .trim()
        .slice(0, FEEDBACK_MAX_LENGTH);
    if (!text) return null;
    return {
        message: text,
        tags: { app_version: version, language, platform, source: 'in-game' },
    };
}

/**
 * Sends a player's comment to Sentry (the same service that receives the error reports).
 * Sentry's loader script downloads the full SDK on demand: onLoad + forceLoad cover both cases.
 * @param {string} message
 * @returns {boolean} false if it could not be sent (empty, or Sentry blocked / not loaded)
 */
export function sendFeedback(message, { sentry = globalThis.Sentry, ...context } = {}) {
    const feedback = buildFeedback(message, context);
    if (!feedback || !sentry) return false;
    const deliver = () => {
        const sdk = globalThis.Sentry || sentry;
        if (typeof sdk?.captureFeedback === 'function') {
            sdk.captureFeedback(
                { message: feedback.message, tags: feedback.tags },
                { captureContext: { tags: feedback.tags } }
            );
        } else if (typeof sdk?.captureMessage === 'function') {
            sdk.captureMessage(`Player feedback: ${feedback.message}`, {
                level: 'info',
                tags: feedback.tags,
            });
        }
    };
    if (typeof sentry.onLoad === 'function') {
        sentry.onLoad(deliver);
        sentry.forceLoad?.();
    } else {
        deliver();
    }
    return true;
}
