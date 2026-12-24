/**
 * Getting a photo for the avatar: camera (selfie) or gallery.
 * - App (Capacitor): official @capacitor/camera plugin (native camera and gallery).
 * - Web: the browser's file picker (on a phone it offers camera or gallery).
 *
 * Returns an address that can be loaded in an <img> (or null if the player cancels).
 */

const isCancel = (error) => /cancel/i.test(String(error?.message || error));

/**
 * @param {'camera' | 'gallery'} source
 * @param {{ capacitor?: any, doc?: Document }} [env] Injectable for tests
 * @returns {Promise<string | null>}
 */
export async function pickPhoto(
    source,
    { capacitor = globalThis.Capacitor, doc = globalThis.document } = {}
) {
    const camera = capacitor?.isNativePlatform?.() && capacitor?.Plugins?.Camera;
    if (camera) {
        try {
            if (source === 'camera') {
                const result = await camera.takePhoto({
                    quality: 85,
                    cameraDirection: 'FRONT', // selfie
                    targetWidth: 1024,
                    targetHeight: 1024,
                });
                return result?.webPath || null;
            }
            const { results } = await camera.chooseFromGallery({ quality: 85 });
            return results?.[0]?.webPath || null;
        } catch (error) {
            if (isCancel(error)) return null;
            throw error;
        }
    }
    return pickWithInput(source, doc);
}

/** Web: invisible <input type="file">. `capture` asks for the front camera on a phone. */
function pickWithInput(source, doc) {
    return new Promise((resolve) => {
        const input = doc.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        if (source === 'camera') input.setAttribute('capture', 'user');
        input.style.position = 'fixed';
        input.style.left = '-1000px';
        let settled = false;
        const finish = (value) => {
            if (settled) return;
            settled = true;
            input.remove();
            resolve(value);
        };
        input.addEventListener('change', () => {
            const file = input.files?.[0];
            finish(file ? URL.createObjectURL(file) : null);
        });
        input.addEventListener('cancel', () => finish(null)); // browsers that report it
        doc.body.appendChild(input);
        input.click();
    });
}
