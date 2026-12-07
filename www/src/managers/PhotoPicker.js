/**
 * Obtener una foto para el avatar: cámara (selfie) o galería.
 * - App (Capacitor): plugin oficial @capacitor/camera (cámara y galería nativas).
 * - Web: selector de archivos del navegador (en el teléfono ofrece cámara o galería).
 *
 * Devuelve una dirección que se puede cargar en una <img> (o null si el jugador cancela).
 */

const isCancel = (error) => /cancel/i.test(String(error?.message || error));

/**
 * @param {'camera' | 'gallery'} source
 * @param {{ capacitor?: any, doc?: Document }} [env] Inyectable para tests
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

/** Web: <input type="file"> invisible. `capture` pide la cámara frontal en el teléfono. */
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
        input.addEventListener('cancel', () => finish(null)); // navegadores que lo avisan
        doc.body.appendChild(input);
        input.click();
    });
}
