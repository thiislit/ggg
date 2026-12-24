import { EN } from '../data/i18n/en.js';
import { ES } from '../data/i18n/es.js';

/**
 * Game languages. To add one: create data/i18n/xx.js with the same keys as en.js
 * and add it to DICTIONARIES and LANGUAGES. Anything missing in a language is shown in English.
 */
const DICTIONARIES = { EN, ES };

/** Selectable languages (name in its own language). */
export const LANGUAGES = [
    { code: 'EN', name: 'ENGLISH' },
    { code: 'ES', name: 'ESPAÑOL' },
];

let current = 'EN';

/**
 * The pixel font (Press Start 2P) draws Á É Í Ó Ú Ü small, like lowercase letters.
 * When shown, accented capitals become their unaccented letter (as in retro
 * games). Ñ, ¡ ¿ and accented lowercase letters are kept, since they look fine.
 * The dictionary keeps the correct spelling: if the font changes, just remove this.
 */
const PLAIN_CAPITALS = { Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U', Ü: 'U' };
export function forPixelFont(text) {
    return String(text).replace(/[ÁÉÍÓÚÜ]/g, (char) => PLAIN_CAPITALS[char]);
}

export function setLanguage(code) {
    current = DICTIONARIES[code] ? code : 'EN';
    return current;
}

export function getLanguage() {
    return current;
}

/** Suggested language from the phone (Spanish if the system is in Spanish). */
export function detectDeviceLanguage(nav = globalThis.navigator) {
    const languages = [...(nav?.languages || []), nav?.language].filter(Boolean);
    return languages.some((lang) => /^es\b/i.test(lang)) ? 'ES' : 'EN';
}

/**
 * Translated text. `{NAME}` is replaced with params.NAME.
 * If the key does not exist in any language, returns the key itself (easy to spot).
 * @param {string} key
 * @param {Record<string, string | number>} [params]
 * @returns {string}
 */
export function t(key, params = {}) {
    const value = DICTIONARIES[current][key] ?? EN[key] ?? key;
    if (typeof value !== 'string') return key;
    return forPixelFont(
        Object.keys(params).reduce(
            (text, name) => text.split(`{${name}}`).join(String(params[name])),
            value
        )
    );
}

/** Translated list (rivals' lines, story steps...). */
export function tList(key) {
    const value = DICTIONARIES[current][key] ?? EN[key];
    return Array.isArray(value) ? value.map(forPixelFont) : [];
}

/** Translates an internal value (e.g. 'HUMAN' with prefix 'SPECIES') or leaves it as is if there is no translation. */
export function tValue(prefix, value) {
    const key = `${prefix}_${value}`;
    const text = t(key);
    return text === key ? String(value) : text;
}

/** Name stored for a player who never chose one (language independent, also sent online). */
export const DEFAULT_PLAYER_NAME = 'PLAYER 1';

/**
 * Player name ready to show: the default name is shown in the current language
 * ("PLAYER 1" / "JUGADOR 1"); any name the player chose is shown as is.
 * @param {string | null | undefined} name
 */
export function displayName(name) {
    if (!name || name === DEFAULT_PLAYER_NAME || name === t('DEFAULT_PLAYER_NAME')) {
        return t('DEFAULT_PLAYER_NAME');
    }
    return name;
}

/**
 * Name to store: if the player kept the default name shown in any language,
 * the language-independent default is stored, so it follows later language changes.
 * @param {string} name already trimmed and uppercased
 */
export function storableName(name) {
    const defaults = Object.values(DICTIONARIES).map((dict) => dict.DEFAULT_PLAYER_NAME);
    return !name || defaults.includes(name) ? DEFAULT_PLAYER_NAME : name;
}

/**
 * Translated text with a count: uses `KEY_ONE` for exactly 1 when it exists
 * ("1 WIN IN A ROW" / "1 VICTORIA SEGUIDA"), otherwise `KEY`. The count fills {N}.
 * @param {string} key
 * @param {number} count
 * @param {Record<string, string | number>} [params]
 */
export function tCount(key, count, params = {}) {
    const one = `${key}_ONE`;
    const useOne = count === 1 && (DICTIONARIES[current][one] ?? EN[one]) !== undefined;
    return t(useOne ? one : key, { ...params, N: count });
}
