import { AudioManager } from './AudioManager.js';

/** Volumen del despegue respecto al de efectos (es un sonido de fondo: discreto). */
const LEVEL = 0.45;

/**
 * Sonido de despegue generado (sin archivo): ruido grave filtrado.
 * Encendido que chisporrotea → rugido al despegar → se apaga a medida que el cohete se aleja.
 * Respeta el silencio y el volumen de efectos (va por el destino del gestor de sonido de Phaser).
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

    // Ruido blanco
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * (total + 0.2)), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    // Filtro: grave al encender, se abre al despegar, se cierra al alejarse
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.linearRampToValueAtTime(420, now + ignition);
    filter.frequency.linearRampToValueAtTime(1400, now + ignition + 0.35);
    filter.frequency.exponentialRampToValueAtTime(260, now + total);

    // Retumbe grave
    const rumble = ctx.createOscillator();
    rumble.type = 'sawtooth';
    rumble.frequency.setValueAtTime(48, now);
    rumble.frequency.linearRampToValueAtTime(62, now + ignition + 0.4);
    rumble.frequency.linearRampToValueAtTime(40, now + total);
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.25;

    // Volumen general
    const gain = ctx.createGain();
    const g = gain.gain;
    g.setValueAtTime(0.0001, now);
    if (sputter) {
        // Falso arranque: dos petardeos antes de encender de verdad
        const step = ignition / 4;
        g.linearRampToValueAtTime(volume * 0.5, now + step * 0.5);
        g.linearRampToValueAtTime(volume * 0.05, now + step);
        g.linearRampToValueAtTime(volume * 0.55, now + step * 1.6);
        g.linearRampToValueAtTime(volume * 0.05, now + step * 2.2);
    }
    g.linearRampToValueAtTime(volume * 0.45, now + ignition * 0.95);
    g.linearRampToValueAtTime(volume, now + ignition + 0.3); // ¡despegue!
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

/** Ruido blanco de `seconds` segundos. */
function noiseSource(ctx, seconds) {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    return source;
}

/**
 * Sonido de viaje: el cohete pasa cerca (zumbido de motor + soplido que sube),
 * cruza de un lado al otro del estéreo y se apaga al alejarse hacia el planeta.
 * Al llegar, un "ding" suave.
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
    const peak = now + total * 0.3; // momento en que pasa más cerca
    const out = manager.destination || ctx.destination;

    // Estéreo: de un lado al otro, siguiendo al cohete
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) {
        pan.pan.setValueAtTime(fromLeft ? -0.9 : 0.9, now);
        pan.pan.linearRampToValueAtTime(fromLeft ? 0.6 : -0.6, now + total);
    }

    // Soplido: ruido por un filtro de banda que baja de tono al pasar (efecto Doppler)
    const noise = noiseSource(ctx, total + 0.2);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.2;
    band.frequency.setValueAtTime(900, now);
    band.frequency.linearRampToValueAtTime(1300, peak);
    band.frequency.exponentialRampToValueAtTime(300, now + total);

    // Zumbido del motor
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

    // Llegada al planeta: "ding" de dos notas, lejano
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
