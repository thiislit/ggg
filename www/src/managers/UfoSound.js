import { AudioManager } from './AudioManager.js';

/** Ship volume relative to the effects volume (background sound: discreet). */
const LEVEL = 0.3;

/** Phaser audio output (respects mute) or null if no sound can play. */
function audioOut(scene) {
    const manager = /** @type {any} */ (scene.sound);
    const ctx = manager?.context;
    if (!ctx || manager.mute || ctx.state !== 'running') return null;
    const volume = AudioManager.volumes.sfx * LEVEL;
    if (volume <= 0) return null;
    return { ctx, out: manager.destination || ctx.destination, volume, now: ctx.currentTime };
}

/** Envelope: rises, holds and falls. */
function envelope(gain, now, seconds, volume, attack = 0.4, release = 0.6) {
    gain.setValueAtTime(0.0001, now);
    gain.exponentialRampToValueAtTime(volume, now + attack);
    gain.setValueAtTime(volume, now + Math.max(attack, seconds - release));
    gain.exponentialRampToValueAtTime(0.0001, now + seconds);
}

/**
 * Flying-saucer "woo-ee-oo": a wavering tone (vibrato), from one side of the stereo field to the other.
 * @param {Phaser.Scene} scene
 * @param {{ durationMs: number, fromLeft: boolean }} options
 */
export function playUfoWarble(scene, { durationMs, fromLeft }) {
    const a = audioOut(scene);
    if (!a) return;
    const { ctx, out, volume, now } = a;
    const seconds = durationMs / 1000;

    const tone = ctx.createOscillator();
    tone.type = 'sine';
    tone.frequency.value = 620;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 6.5;
    const depth = ctx.createGain();
    depth.gain.value = 90;
    lfo.connect(depth).connect(tone.frequency);

    const gain = ctx.createGain();
    envelope(gain.gain, now, seconds, volume * 0.6, 0.8, 1.2);
    tone.connect(gain);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) {
        pan.pan.setValueAtTime(fromLeft ? -0.9 : 0.9, now);
        pan.pan.linearRampToValueAtTime(fromLeft ? 0.9 : -0.9, now + seconds);
        gain.connect(pan).connect(out);
    } else gain.connect(out);

    [tone, lfo].forEach((osc) => {
        osc.start(now);
        osc.stop(now + seconds + 0.1);
    });
}

/**
 * Tractor beam hum: low, trembling, rising in pitch while it absorbs.
 * @param {Phaser.Scene} scene
 * @param {number} durationMs
 */
export function playUfoBeam(scene, durationMs) {
    const a = audioOut(scene);
    if (!a) return;
    const { ctx, out, volume, now } = a;
    const seconds = durationMs / 1000;

    const hum = ctx.createOscillator();
    hum.type = 'square';
    hum.frequency.setValueAtTime(110, now);
    hum.frequency.linearRampToValueAtTime(180, now + seconds);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;

    const tremolo = ctx.createOscillator();
    tremolo.frequency.value = 14;
    const tremoloDepth = ctx.createGain();
    tremoloDepth.gain.value = volume * 0.25;

    const gain = ctx.createGain();
    envelope(gain.gain, now, seconds, volume * 0.5, 0.15, 0.3);
    tremolo.connect(tremoloDepth).connect(gain.gain);
    hum.connect(filter).connect(gain).connect(out);
    [hum, tremolo].forEach((osc) => {
        osc.start(now);
        osc.stop(now + seconds + 0.1);
    });
}

/** Hyperspace jump "fwoosh": a very fast sweep upward. */
export function playUfoWarp(scene) {
    const a = audioOut(scene);
    if (!a) return;
    const { ctx, out, volume, now } = a;
    const zip = ctx.createOscillator();
    zip.type = 'triangle';
    zip.frequency.setValueAtTime(260, now);
    zip.frequency.exponentialRampToValueAtTime(2400, now + 0.35);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume * 0.7, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    zip.connect(gain).connect(out);
    zip.start(now);
    zip.stop(now + 0.45);
}
