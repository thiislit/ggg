/**
 * 16-bit transitions: when a screen fades (camera.fadeIn / fadeOut),
 * the image also "pixelates" in steps, like in SNES games.
 *
 * It hooks into the Phaser camera only once, so no scene has to
 * change. The pixelate effect only exists with WebGL; without it, the fade stays
 * the same as before.
 */

/** Maximum size of the "fat pixels" at the start/end of the transition. */
export const MAX_PIXEL = 24;
/** Number of steps (the fewer, the more "retro" it looks). */
export const STEPS = 6;

/**
 * Animates a camera's pixelation.
 * @param {any} camera Phaser camera
 * @param {number} duration ms
 * @param {'in' | 'out'} direction in = from pixelated to sharp, out = from sharp to pixelated
 * @returns {boolean} false if no effect is available (no WebGL)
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
            // On entering, remove the effect so nothing is spent during the game
            if (direction === 'in') camera.postFX?.remove?.(fx);
        },
    });
    return true;
}

/**
 * Hooks the pixelation into fadeIn/fadeOut of every camera (only once).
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
