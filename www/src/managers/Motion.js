import { DataManager } from './DataManager.js';

/**
 * Screen effects that respect the REDUCE MOTION option: with it on, camera shakes,
 * white flashes and the hyperspace jump are skipped (players sensitive to motion or flashes).
 * Use these instead of calling camera.shake / camera.flash directly.
 */

/** @returns {boolean} true if the system asks for less motion (default value of the option). */
export function systemPrefersReducedMotion() {
    return Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/** @returns {boolean} true if big screen motion should be skipped. */
export function isMotionReduced() {
    return DataManager.isReducedMotion();
}

/**
 * Camera shake, unless motion is reduced.
 * @param {Phaser.Cameras.Scene2D.Camera} camera
 * @param {number} duration ms
 * @param {number} intensity fraction of the screen
 */
export function shakeCamera(camera, duration, intensity) {
    if (!isMotionReduced()) camera.shake(duration, intensity);
}

/**
 * White flash, unless motion is reduced.
 * @param {Phaser.Cameras.Scene2D.Camera} camera
 * @param {number} duration ms
 */
export function flashCamera(camera, duration) {
    if (!isMotionReduced()) camera.flash(duration, 255, 255, 255);
}
