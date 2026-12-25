import { AudioManager } from './AudioManager.js';
import { SYNTH_SFX } from './SynthSfx.js';

/**
 * Level of the generated effects against the effects volume. The sounds are drawn
 * quieter than the recorded ones (peaks 0.1–0.3 vs 0.4–0.8), this brings them in line.
 */
export const SYNTH_LEVEL = 2.2;

/** The same sound again sooner than this (ms) is skipped: fast taps don't pile up. */
export const REPEAT_GAP_MS = 50;

/** @type {WeakMap<BaseAudioContext, AudioNode>} */
const limiters = new WeakMap();
/** @type {Map<string, number>} */
const lastPlayed = new Map();

/**
 * One limiter per audio context that all generated sounds go through: when several
 * play at once (clash: heart + push back) it keeps the sum from saturating.
 */
function limiterFor(ctx, destination) {
    let limiter = limiters.get(ctx);
    if (!limiter) {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.knee.value = 6;
        comp.ratio.value = 12;
        comp.attack.value = 0.003;
        comp.release.value = 0.15;
        comp.connect(destination);
        limiter = comp;
        limiters.set(ctx, limiter);
    }
    return limiter;
}

/**
 * Plays a generated effect (managers/SynthSfx.js) through Phaser's sound manager:
 * respects mute and the effects volume. Does nothing without Web Audio, while the audio
 * is still locked (before the first touch) or with the effects volume at 0.
 * @param {Phaser.Scene} scene
 * @param {string} name a key of SYNTH_SFX
 * @param {object} [options] options of that sound (e.g. { level: 3 } for 'streak')
 */
export function playSynth(scene, name, options) {
    const manager = /** @type {any} */ (scene?.sound);
    const ctx = manager?.context;
    const sound = /** @type {Record<string, Function>} */ (SYNTH_SFX)[name];
    if (!sound || !ctx || manager.mute || ctx.state !== 'running') return;
    const volume = AudioManager.volumes.sfx * SYNTH_LEVEL;
    if (volume <= 0) return;

    const now = performance.now();
    if (now - (lastPlayed.get(name) ?? -Infinity) < REPEAT_GAP_MS) return;
    lastPlayed.set(name, now);

    const gain = ctx.createGain();
    gain.gain.value = volume;
    gain.connect(limiterFor(ctx, manager.destination || ctx.destination));
    const seconds = sound(ctx, gain, options);
    // Free the node once the sound is over
    setTimeout(() => gain.disconnect(), (seconds + 0.5) * 1000);
}
