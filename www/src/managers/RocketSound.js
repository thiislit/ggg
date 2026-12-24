import { AudioManager } from './AudioManager.js';

/** Takeoff volume relative to the effects volume (it is a background sound: discreet). */
const LEVEL = 0.45;

/**
 * Generated takeoff sound (no file): filtered low noise.
 * Crackling ignition → roar on takeoff → fades as the rocket moves away.
 * Respects mute and the effects volume (goes through Phaser's sound manager destination).
 * @param {Phaser.Scene} scene
 * @param {{ ignitionMs: number, flightMs: number, sputter?: boolean }} timing
 */
export function playRocketLaunch(scene, { ignitionMs, flightMs, sputter = false }) {
    const manager = /** @type {any} */ (scene.sound);
    const ctx = manager?.context;
    if (!ctx || manager.mute || ctx.state !== 'running') return;
    const volume = AudioManager.volumes.sfx * LEVEL;
    if (volume <= 0) return;

    const now = ctx.currentTime;
    const ignition = ignitionMs / 1000;
    const flight = flightMs / 1000;
    const total = ignition + flight;

    // White noise
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * (total + 0.2)), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    // Filter: low on ignition, opens on takeoff, closes as it moves away
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.linearRampToValueAtTime(420, now + ignition);
    filter.frequency.linearRampToValueAtTime(1400, now + ignition + 0.35);
    filter.frequency.exponentialRampToValueAtTime(260, now + total);

    // Low rumble
    const rumble = ctx.createOscillator();
    rumble.type = 'sawtooth';
    rumble.frequency.setValueAtTime(48, now);
    rumble.frequency.linearRampToValueAtTime(62, now + ignition + 0.4);
    rumble.frequency.linearRampToValueAtTime(40, now + total);
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.25;

    // Overall volume
    const gain = ctx.createGain();
    const g = gain.gain;
    g.setValueAtTime(0.0001, now);
    if (sputter) {
        // False start: two sputters before really igniting
        const step = ignition / 4;
        g.linearRampToValueAtTime(volume * 0.5, now + step * 0.5);
        g.linearRampToValueAtTime(volume * 0.05, now + step);
        g.linearRampToValueAtTime(volume * 0.55, now + step * 1.6);
        g.linearRampToValueAtTime(volume * 0.05, now + step * 2.2);
    }
    g.linearRampToValueAtTime(volume * 0.45, now + ignition * 0.95);
    g.linearRampToValueAtTime(volume, now + ignition + 0.3); // liftoff!
    g.setValueAtTime(volume, now + ignition + 0.9);
    g.exponentialRampToValueAtTime(0.0001, now + total);

    noise.connect(filter);
    rumble.connect(rumbleGain).connect(filter);
    filter.connect(gain).connect(manager.destination || ctx.destination);
    noise.start(now);
    rumble.start(now);
    noise.stop(now + total + 0.1);
    rumble.stop(now + total + 0.1);
}

/** White noise of `seconds` seconds. */
function noiseSource(ctx, seconds) {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    return source;
}

/**
 * Voyage sound: the rocket passes close by (engine hum + rising whoosh),
 * crosses from one side of the stereo field to the other and fades as it heads to the planet.
 * On arrival, a soft "ding".
 * @param {Phaser.Scene} scene
 * @param {{ durationMs: number, fromLeft: boolean }} options
 */
export function playRocketVoyage(scene, { durationMs, fromLeft }) {
    const manager = /** @type {any} */ (scene.sound);
    const ctx = manager?.context;
    if (!ctx || manager.mute || ctx.state !== 'running') return;
    const volume = AudioManager.volumes.sfx * LEVEL * 0.8;
    if (volume <= 0) return;

    const now = ctx.currentTime;
    const total = durationMs / 1000;
    const peak = now + total * 0.3; // moment when it passes closest
    const out = manager.destination || ctx.destination;

    // Stereo: from one side to the other, following the rocket
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) {
        pan.pan.setValueAtTime(fromLeft ? -0.9 : 0.9, now);
        pan.pan.linearRampToValueAtTime(fromLeft ? 0.6 : -0.6, now + total);
    }

    // Whoosh: noise through a band-pass filter that drops in pitch as it passes (Doppler effect)
    const noise = noiseSource(ctx, total + 0.2);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.2;
    band.frequency.setValueAtTime(900, now);
    band.frequency.linearRampToValueAtTime(1300, peak);
    band.frequency.exponentialRampToValueAtTime(300, now + total);

    // Engine hum
    const hum = ctx.createOscillator();
    hum.type = 'triangle';
    hum.frequency.setValueAtTime(120, now);
    hum.frequency.linearRampToValueAtTime(132, peak);
    hum.frequency.exponentialRampToValueAtTime(85, now + total);
    const humGain = ctx.createGain();
    humGain.gain.value = 0.35;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, peak);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + total);

    noise.connect(band).connect(gain);
    hum.connect(humGain).connect(gain);
    if (pan) gain.connect(pan).connect(out);
    else gain.connect(out);
    noise.start(now);
    hum.start(now);
    noise.stop(now + total + 0.1);
    hum.stop(now + total + 0.1);

    // Arrival at the planet: distant two-note "ding"
    [880, 1320].forEach((freq, i) => {
        const start = now + total + i * 0.12;
        const tone = ctx.createOscillator();
        tone.type = 'sine';
        tone.frequency.value = freq;
        const toneGain = ctx.createGain();
        toneGain.gain.setValueAtTime(0.0001, start);
        toneGain.gain.exponentialRampToValueAtTime(volume * 0.35, start + 0.02);
        toneGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);
        tone.connect(toneGain);
        if (pan) toneGain.connect(pan);
        else toneGain.connect(out);
        tone.start(start);
        tone.stop(start + 0.7);
    });
}
