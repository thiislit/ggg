import { voyage } from './SpaceParallax.js';
import { playUfoWarp } from '../../managers/UfoSound.js';
import { isMotionReduced } from '../../managers/Motion.js';

/** Total length of the jump. */
export const JUMP_MS = 1100;
/** Moment of the white flash (the "arrival"), from the start. */
export const JUMP_FLASH_MS = 420;
/** Top speed multiplier of the shared voyage during the jump. */
const MAX_SPEED = 45;
const STREAKS = 70;
/** Size of one art pixel, as in the parallax layers. */
const PX = 4;
/** Above the parallax layers, below everything else in the background scene. */
const DEPTH = -40;

/**
 * Intensity of the jump (0..1) at `elapsed` ms: fast rise up to the flash, slow fall after it.
 * @param {number} elapsed
 */
export function jumpIntensity(elapsed) {
    if (elapsed <= 0 || elapsed >= JUMP_MS) return 0;
    if (elapsed < JUMP_FLASH_MS) {
        const p = elapsed / JUMP_FLASH_MS;
        return p * p; // accelerates
    }
    const p = (elapsed - JUMP_FLASH_MS) / (JUMP_MS - JUMP_FLASH_MS);
    return (1 - p) * (1 - p); // brakes
}

/**
 * Hyperspace jump: the space background speeds up, the stars stretch into streaks,
 * a white flash marks the arrival and the voyage brakes back to its normal speed.
 * Purely visual: it never blocks input.
 * @param {Phaser.Scene} scene scene that draws the streaks (the background one)
 * @param {{ flashScene?: Phaser.Scene }} [options] scene whose camera flashes (the one on top)
 */
export function playHyperspaceJump(scene, { flashScene = scene } = {}) {
    if (isMotionReduced()) return; // REDUCE MOTION: arrive without the jump
    const { width, height } = scene.scale;
    const rnd = new Phaser.Math.RandomDataGenerator([String(Date.now())]);
    const streaks = Array.from({ length: STREAKS }, () => ({
        x: rnd.between(0, width),
        y: Math.round(rnd.between(0, height) / PX) * PX,
        speed: rnd.realInRange(0.6, 1.4),
        thick: rnd.pick([PX / 2, PX, PX]),
        color: rnd.pick([0xffffff, 0xffffff, 0xbfe8ff, 0xffd6ff]),
    }));
    const gfx = scene.add.graphics().setDepth(DEPTH);
    const start = performance.now();
    let flashed = false;

    const onUpdate = () => {
        const elapsed = performance.now() - start;
        const k = jumpIntensity(elapsed);
        voyage.speed = 1 + (MAX_SPEED - 1) * k;
        gfx.clear();
        if (elapsed >= JUMP_MS) return finish();
        if (!flashed && elapsed >= JUMP_FLASH_MS) {
            flashed = true;
            flashScene.cameras?.main?.flash(220, 255, 255, 255);
        }
        // The background scrolls to the left, so the streaks travel left and trail to the right
        streaks.forEach((s) => {
            s.x -= s.speed * (4 + 60 * k);
            if (s.x < -width / 2) s.x += width * 1.5;
            const len = Math.max(PX, Math.round((8 + 260 * k * s.speed) / PX) * PX);
            gfx.fillStyle(s.color, 0.25 + 0.75 * k);
            gfx.fillRect(Math.round(s.x / PX) * PX, s.y, len, s.thick);
        });
    };

    let done = false;
    const finish = () => {
        if (done) return;
        done = true;
        scene.events.off('update', onUpdate);
        scene.events.off('shutdown', finish);
        voyage.speed = 1;
        gfx.destroy();
    };

    playUfoWarp(scene);
    scene.events.on('update', onUpdate);
    scene.events.once('shutdown', finish);
    onUpdate();
}
