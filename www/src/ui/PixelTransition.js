/**
 * Transiciones 16 bits: cuando una pantalla hace fundido (camera.fadeIn / fadeOut),
 * la imagen además se "pixela" por escalones, como en los juegos de SNES.
 *
 * Se engancha una sola vez a la cámara de Phaser, así ninguna escena tiene que
 * cambiar. El efecto de pixelado solo existe con WebGL; sin él, el fundido queda
 * igual que antes.
 */

/** Tamaño máximo de los "píxeles gordos" al principio/final de la transición. */
export const MAX_PIXEL = 24;
/** Número de escalones (cuantos menos, más "retro" se ve). */
export const STEPS = 6;

/**
 * Anima el pixelado de una cámara.
 * @param {any} camera Cámara de Phaser
 * @param {number} duration ms
 * @param {'in' | 'out'} direction in = de pixelado a nítido, out = de nítido a pixelado
 * @returns {boolean} false si no hay efecto disponible (sin WebGL)
 */
export function pixelateCamera(camera, duration, direction) {
    const fx = camera?.postFX?.addPixelate?.(direction === 'in' ? MAX_PIXEL : 0);
    const tweens = camera?.scene?.tweens;
    if (!fx || !tweens) return false;
    tweens.add({
        targets: fx,
        amount: direction === 'in' ? 0 : MAX_PIXEL,
        duration,
        ease: 'Stepped',
        easeParams: [STEPS],
        onComplete: () => {
            // Al entrar, quitar el efecto para no gastar nada durante el juego
            if (direction === 'in') camera.postFX?.remove?.(fx);
        },
    });
    return true;
}

/**
 * Engancha el pixelado a fadeIn/fadeOut de todas las cámaras (una sola vez).
 * @param {any} CameraClass Phaser.Cameras.Scene2D.Camera
 */
export function installPixelTransitions(CameraClass) {
    const proto = CameraClass?.prototype;
    if (!proto || proto.__pixelTransitions) return false;
    const originalIn = proto.fadeIn;
    const originalOut = proto.fadeOut;
    proto.fadeIn = function (duration = 1000, ...rest) {
        pixelateCamera(this, duration, 'in');
        return originalIn.call(this, duration, ...rest);
    };
    proto.fadeOut = function (duration = 1000, ...rest) {
        pixelateCamera(this, duration, 'out');
        return originalOut.call(this, duration, ...rest);
    };
    proto.__pixelTransitions = true;
    return true;
}
