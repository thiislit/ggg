import { DataManager } from './DataManager.js';

/**
 * Vibrates the phone if the player keeps VIBRATION on (OPTIONS) and the device can.
 * Every vibration in the game goes through here so the setting is always respected.
 * @param {number | number[]} pattern milliseconds, or a vibrate/pause pattern
 */
export function vibrate(pattern) {
    if (!DataManager.isVibrateEnabled()) return;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    try {
        navigator.vibrate(pattern);
    } catch {
        // Some browsers block it (e.g. before the first tap): it is only a nicety
    }
}
