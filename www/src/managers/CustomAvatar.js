import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { DataManager } from './DataManager.js';

/** Texture key of the player's own photo (always the same: replaced when the photo changes). */
export const CUSTOM_AVATAR_KEY = ASSET_KEYS.IMAGES.PLAYER_CUSTOM_PHOTO;

/**
 * Creates (or replaces) a Phaser texture from a PNG/JPEG data URL.
 * @returns {Promise<boolean>} true if it is ready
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

/** On game start: gets the player's own photo texture ready, if it exists. */
export function loadCustomAvatarTexture(scene) {
    const photo = DataManager.getCustomPhoto();
    return photo
        ? setTextureFromDataUrl(scene, CUSTOM_AVATAR_KEY, photo.portrait)
        : Promise.resolve(false);
}

/**
 * Avatar to draw for the player. If they chose their photo but the texture does not
 * exist (e.g. it was deleted), uses their last in-game avatar instead of a "?".
 */
export function resolvePlayerAvatar(scene) {
    const avatar = DataManager.getAvatar();
    if (avatar === CUSTOM_AVATAR_KEY && !scene?.textures?.exists(CUSTOM_AVATAR_KEY)) {
        return DataManager.getPublicAvatar();
    }
    return avatar;
}
