import { AudioManager } from './AudioManager.js';

/** Volumen de la nave respecto al de efectos (sonido de fondo: discreto). */
const LEVEL = 0.3;

/** Salida de audio de Phaser (respeta el silencio) o null si no se puede sonar. */
function audioOut(scene) {
    const manager = /** @type {any} */ (scene.sound);
    const ctx = manager?.context;
    if (!ctx || manager.mute || ctx.state !== 'running') return null;
    const volume = AudioManager.volumes.sfx * LEVEL;
    if (volume <= 0) return null;
    return { ctx, out: manager.destination || ctx.destination, volume, now: ctx.currentTime };
}

/** Envolvente: sube, se mantiene y baja. */
function envelope(gain, now, seconds, volume, attack = 0.4, release = 0.6) {
    gain.setValueAtTime(0.0001, now);
    gain.exponentialRampToValueAtTime(volume, now + attack);
    gain.setValueAtTime(volume, now + Math.max(attack, seconds - release));
    gain.exponentialRampToValueAtTime(0.0001, now + seconds);
}

/**
 * "Uuuiuuu" de platillo volante: tono que ondula (vibrato), de un lado al otro del estéreo.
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
 * Zumbido del rayo tractor: grave, con temblor, que sube de tono mientras absorbe.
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

/** "Fiuuu" del salto al hiperespacio: barrido rapidísimo hacia agudo. */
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
