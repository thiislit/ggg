import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { DataManager } from './DataManager.js';

/** Clave de textura de la foto propia (siempre la misma: se reemplaza al cambiar la foto). */
export const CUSTOM_AVATAR_KEY = ASSET_KEYS.IMAGES.PLAYER_CUSTOM_PHOTO;

/**
 * Crea (o reemplaza) una textura de Phaser a partir de un PNG/JPEG en data URL.
 * @returns {Promise<boolean>} true si quedó lista
 */
export function setTextureFromDataUrl(scene, key, dataUrl) {
    const textures = scene?.textures;
    if (!textures || !dataUrl) return Promise.resolve(false);
    if (textures.exists(key)) textures.remove(key);
    return new Promise((resolve) => {
        const done = (ok) => {
            textures.off('addtexture', onAdd);
            textures.off('onerror', onError);
            clearTimeout(timer);
            resolve(ok);
        };
        const onAdd = (addedKey) => addedKey === key && done(true);
        const onError = (failedKey) => failedKey === key && done(false);
        const timer = setTimeout(() => done(textures.exists(key)), 3000);
        textures.on('addtexture', onAdd);
        textures.on('onerror', onError);
        textures.addBase64(key, dataUrl);
    });
}

/** Al arrancar el juego: deja lista la textura de la foto propia, si existe. */
export function loadCustomAvatarTexture(scene) {
    const photo = DataManager.getCustomPhoto();
    return photo
        ? setTextureFromDataUrl(scene, CUSTOM_AVATAR_KEY, photo.portrait)
        : Promise.resolve(false);
}

/**
 * Avatar que debe dibujarse para el jugador. Si eligió su foto pero la textura no
 * existe (p. ej. se borró), usa su último avatar del juego en vez de un "?".
 */
export function resolvePlayerAvatar(scene) {
    const avatar = DataManager.getAvatar();
    if (avatar === CUSTOM_AVATAR_KEY && !scene?.textures?.exists(CUSTOM_AVATAR_KEY)) {
        return DataManager.getPublicAvatar();
    }
    return avatar;
}
