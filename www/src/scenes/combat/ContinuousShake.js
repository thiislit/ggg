import { shakeCamera } from '../../managers/Motion.js';

/** Length of each camera shake (ms); it repeats with no gap. */
const SHAKE_MS = 300;
/** Shake strength (fraction of the screen). */
const SHAKE_INTENSITY = 0.02;

/**
 * Camera that keeps shaking (Story level 3, after the player wins the first round:
 * Zorg's base is collapsing) until the match ends.
 */
export class ContinuousShake {
    /** @param {Phaser.Scene} scene */
    constructor(scene) {
        this.scene = scene;
        this.event = null;
    }

    get isActive() {
        return Boolean(this.event);
    }

    start() {
        if (this.event) return;
        this.event = this.scene.time.addEvent({
            delay: SHAKE_MS,
            callback: () => shakeCamera(this.scene.cameras.main, SHAKE_MS, SHAKE_INTENSITY),
            loop: true,
        });
    }

    stop() {
        this.event?.destroy();
        this.event = null;
        this.scene.cameras.main.shakeEffect.reset(); // stop a shake in progress too
    }
}
