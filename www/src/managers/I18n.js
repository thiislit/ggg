import { EN } from '../data/i18n/en.js';
import { ES } from '../data/i18n/es.js';

/**
 * Idiomas del juego. Para añadir uno: crear data/i18n/xx.js con las mismas claves que en.js
 * y sumarlo a DICTIONARIES y LANGUAGES. Lo que falte en un idioma se muestra en inglés.
 */
const DICTIONARIES = { EN, ES };

/** Idiomas que se pueden elegir (name en su propio idioma). */
export const LANGUAGES = [
    { code: 'EN', name: 'ENGLISH' },
    { code: 'ES', name: 'ESPAÑOL' },
];

let current = 'EN';

/**
 * La fuente pixel (Press Start 2P) dibuja Á É Í Ó Ú Ü en pequeño, como minúsculas.
 * Al mostrar, las mayúsculas acentuadas pasan a su letra sin tilde (como en los juegos
 * retro). Se mantienen la Ñ, ¡ ¿ y las minúsculas con tilde, que sí se ven bien.
 * El diccionario guarda la ortografía correcta: si se cambia de fuente, basta con quitar esto.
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

/** Idioma sugerido según el teléfono (español si el sistema está en español). */
export function detectDeviceLanguage(nav = globalThis.navigator) {
    const languages = [...(nav?.languages || []), nav?.language].filter(Boolean);
    return languages.some((lang) => /^es\b/i.test(lang)) ? 'ES' : 'EN';
}

/**
 * Texto traducido. `{NOMBRE}` se reemplaza con params.NOMBRE.
 * Si la clave no existe en ningún idioma, devuelve la propia clave (fácil de detectar).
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

/** Lista traducida (frases de los rivales, pasos de la historia...). */
export function tList(key) {
    const value = DICTIONARIES[current][key] ?? EN[key];
    return Array.isArray(value) ? value.map(forPixelFont) : [];
}

/** Traduce un valor interno (p. ej. 'HUMAN' con prefijo 'SPECIES') o lo deja igual si no hay traducción. */
export function tValue(prefix, value) {
    const key = `${prefix}_${value}`;
    const text = t(key);
    return text === key ? String(value) : text;
}
