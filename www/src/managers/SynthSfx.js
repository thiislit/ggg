/**
 * Chiptune sound effects generated in code (Web Audio, no files).
 *
 * Each sound is a function (ctx, out, options) that schedules oscillators and noise on
 * the AudioContext `ctx`, connected to the node `out`, and returns its length in seconds.
 * The game plays them through Phaser's sound manager (mute and effects volume apply);
 * the sound test page plays them straight to the speakers.
 */

/** Frequency of a note name such as 'C5', 'F#4' or 'Bb3' (A4 = 440 Hz). */
export function noteFreq(name) {
    const match = /^([A-G])([#b]?)(-?\d)$/.exec(name);
    if (!match) throw new Error(`Bad note: ${name}`);
    const steps = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[match[1]];
    const accidental = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0;
    const octave = Number(match[3]) - 4;
    return 440 * Math.pow(2, (steps + accidental + octave * 12) / 12);
}

const freqOf = (f) => (typeof f === 'string' ? noteFreq(f) : f);

/**
 * Every sound starts this many seconds from now. Scheduling for "right now" cuts the
 * attack (a click) when the phone is busy and the audio thread is already a bit ahead.
 */
export const LOOKAHEAD = 0.03;

/** Seconds of white noise shared by every noise sound (made once per audio context). */
const NOISE_SECONDS = 2;
/** @type {WeakMap<BaseAudioContext, AudioBuffer>} */
const noiseBuffers = new WeakMap();

/** The shared noise buffer: filling a new one on every sound made the game stutter. */
function sharedNoise(ctx) {
    let buffer = noiseBuffers.get(ctx);
    if (!buffer) {
        buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * NOISE_SECONDS), ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        noiseBuffers.set(ctx, buffer);
    }
    return buffer;
}

/**
 * One oscillator note with a quick attack and a decay.
 * @param {AudioContext} ctx
 * @param {AudioNode} out
 * @param {{ type?: OscillatorType, freq: number | string, to?: number | string, at?: number,
 *           dur: number, vol?: number, attack?: number, vibrato?: number }} n
 */
export function tone(ctx, out, n) {
    const start = ctx.currentTime + LOOKAHEAD + (n.at || 0);
    const end = start + n.dur;
    const osc = ctx.createOscillator();
    osc.type = n.type || 'square';
    osc.frequency.setValueAtTime(freqOf(n.freq), start);
    if (n.to) osc.frequency.exponentialRampToValueAtTime(freqOf(n.to), end);
    if (n.vibrato) {
        const lfo = ctx.createOscillator();
        const depth = ctx.createGain();
        lfo.frequency.value = 6;
        depth.gain.value = n.vibrato;
        lfo.connect(depth).connect(osc.frequency);
        lfo.start(start);
        lfo.stop(end);
    }
    const gain = ctx.createGain();
    const vol = n.vol ?? 0.2;
    const attack = n.attack ?? 0.005;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(vol, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain).connect(out);
    osc.start(start);
    osc.stop(end + 0.02);
    return (n.at || 0) + n.dur;
}

/**
 * A burst of filtered noise (hits, whooshes, clicks).
 * @param {AudioContext} ctx
 * @param {AudioNode} out
 * @param {{ at?: number, dur: number, vol?: number, filter?: BiquadFilterType,
 *           freq: number, to?: number, q?: number, attack?: number, pan?: [number, number] }} n
 */
export function noise(ctx, out, n) {
    const start = ctx.currentTime + LOOKAHEAD + (n.at || 0);
    const end = start + n.dur;
    const src = ctx.createBufferSource();
    src.buffer = sharedNoise(ctx);
    src.loop = true; // a random point of the shared noise, so it never sounds the same
    const filter = ctx.createBiquadFilter();
    filter.type = n.filter || 'bandpass';
    filter.Q.value = n.q ?? 1;
    filter.frequency.setValueAtTime(n.freq, start);
    if (n.to) filter.frequency.exponentialRampToValueAtTime(n.to, end);
    const gain = ctx.createGain();
    const vol = n.vol ?? 0.2;
    const attack = n.attack ?? 0.005;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(vol, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    let node = src.connect(filter).connect(gain);
    if (n.pan && ctx.createStereoPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(n.pan[0], start);
        panner.pan.linearRampToValueAtTime(n.pan[1], end);
        node = node.connect(panner);
    }
    node.connect(out);
    src.start(start, Math.random() * NOISE_SECONDS);
    src.stop(end + 0.05);
    return (n.at || 0) + n.dur;
}

/**
 * A little melody: notes one after another at a tempo, with an optional bass line.
 * @param {AudioContext} ctx
 * @param {AudioNode} out
 * @param {{ notes: [string, number][], bass?: [string, number][], beat: number,
 *           type?: OscillatorType, vol?: number, at?: number }} m
 *   Each note is [name, beats]; '-' is a rest.
 */
export function melody(ctx, out, m) {
    const play = (line, opts) => {
        let t = m.at || 0;
        for (const [name, beats] of line) {
            const dur = beats * m.beat;
            if (name !== '-') tone(ctx, out, { ...opts, freq: name, at: t, dur: dur * 0.95 });
            t += dur;
        }
        return t;
    };
    const end = play(m.notes, { type: m.type || 'square', vol: m.vol ?? 0.16, attack: 0.01 });
    if (m.bass) play(m.bass, { type: 'triangle', vol: (m.vol ?? 0.16) * 1.4, attack: 0.01 });
    return end;
}

/** Every effect, by name. Options vary per sound (see each one). */
export const SYNTH_SFX = {
    // ---------------------------------------------------------- end of match and progress

    /** Victory fanfare (GAME OVER screen, you won). */
    victory: (ctx, out) =>
        melody(ctx, out, {
            beat: 0.11,
            vol: 0.11,
            notes: [
                ['G4', 1],
                ['C5', 1],
                ['E5', 1],
                ['G5', 2],
                ['E5', 1],
                ['G5', 1],
                ['C6', 6],
            ],
            bass: [
                ['C3', 3],
                ['G3', 3],
                ['C3', 1],
                ['E3', 1],
                ['C4', 5],
            ],
        }),

    /** Defeat tune (GAME OVER screen, you lost): slow and falling. */
    defeat: (ctx, out) => {
        const end = melody(ctx, out, {
            beat: 0.2,
            type: 'triangle',
            vol: 0.13,
            notes: [
                ['G4', 1],
                ['F#4', 1],
                ['F4', 1],
                ['E4', 4],
            ],
            bass: [
                ['C3', 3],
                ['C2', 4],
            ],
        });
        tone(ctx, out, {
            type: 'square',
            freq: 'E4',
            to: 'B3',
            at: 0.6,
            dur: 0.8,
            vol: 0.05,
            vibrato: 6,
        });
        return end;
    },

    /** Story level passed: quick rising arpeggio with a sparkle. */
    levelUp: (ctx, out) => {
        const notes = ['C5', 'E5', 'G5', 'C6', 'E6', 'G6'];
        notes.forEach((freq, i) => tone(ctx, out, { freq, at: i * 0.06, dur: 0.12, vol: 0.14 }));
        tone(ctx, out, { type: 'triangle', freq: 'C7', at: 0.36, dur: 0.5, vol: 0.1, vibrato: 20 });
        return 0.9;
    },

    /** Achievement unlocked: three bright notes with an echo. */
    achievement: (ctx, out) => {
        ['G5', 'C6', 'E6'].forEach((freq, i) => {
            tone(ctx, out, { freq, at: i * 0.08, dur: 0.18, vol: 0.14 });
            tone(ctx, out, { freq, at: 0.3 + i * 0.08, dur: 0.18, vol: 0.05 }); // echo
        });
        tone(ctx, out, {
            type: 'triangle',
            freq: 'C7',
            at: 0.16,
            dur: 0.6,
            vol: 0.06,
            vibrato: 25,
        });
        return 0.8;
    },

    // ---------------------------------------------------------- combat

    /** Countdown tick (last seconds). Option final: the last one, higher and longer. */
    tick: (ctx, out, { final = false } = {}) =>
        tone(ctx, out, {
            freq: final ? 1320 : 880,
            dur: final ? 0.12 : 0.05,
            vol: final ? 0.14 : 0.1,
        }),

    /** The rival has chosen: soft two-note ping. */
    rivalReady: (ctx, out) => {
        tone(ctx, out, { type: 'triangle', freq: 'E6', dur: 0.08, vol: 0.12 });
        return tone(ctx, out, { type: 'triangle', freq: 'B6', at: 0.07, dur: 0.16, vol: 0.12 });
    },

    /** A heart is lost: dry crunch falling down. */
    heartLost: (ctx, out) => {
        noise(ctx, out, { filter: 'lowpass', freq: 1800, to: 200, dur: 0.22, vol: 0.25 });
        return tone(ctx, out, { freq: 320, to: 70, dur: 0.28, vol: 0.14 });
    },

    /** Win streak badge. Option level: 2, 3, 4... climbs higher each time. */
    streak: (ctx, out, { level = 2 } = {}) => {
        const root = noteFreq('C5') * Math.pow(2, (Math.min(level - 2, 5) / 12) * 2);
        [1, 1.25, 1.5, 2].forEach((k, i) =>
            tone(ctx, out, { freq: root * k, at: i * 0.05, dur: 0.1, vol: 0.12 })
        );
        return 0.35;
    },

    // ---------------------------------------------------------- interface

    /** Confirm / go into a screen: blip going up. */
    confirm: (ctx, out) => {
        tone(ctx, out, { freq: 'A5', dur: 0.06, vol: 0.12 });
        return tone(ctx, out, { freq: 'E6', at: 0.05, dur: 0.09, vol: 0.12 });
    },

    /** Back / cancel: blip going down. */
    back: (ctx, out) => {
        tone(ctx, out, { freq: 'E6', dur: 0.06, vol: 0.12 });
        return tone(ctx, out, { freq: 'A5', at: 0.05, dur: 0.09, vol: 0.12 });
    },

    /** Switch turned on: rising slide. */
    switchOn: (ctx, out) =>
        tone(ctx, out, { type: 'triangle', freq: 500, to: 1000, dur: 0.1, vol: 0.18 }),

    /** Switch turned off: falling slide. */
    switchOff: (ctx, out) =>
        tone(ctx, out, { type: 'triangle', freq: 1000, to: 500, dur: 0.1, vol: 0.18 }),

    /** Selector arrows: very short, soft tick. */
    arrow: (ctx, out) => tone(ctx, out, { type: 'triangle', freq: 1250, dur: 0.035, vol: 0.14 }),

    /** Error (server down, empty message): two low buzzes. */
    error: (ctx, out) => {
        tone(ctx, out, { freq: 150, dur: 0.09, vol: 0.12 });
        tone(ctx, out, { freq: 153, dur: 0.09, vol: 0.06, type: 'sawtooth' });
        tone(ctx, out, { freq: 150, at: 0.13, dur: 0.12, vol: 0.12 });
        return tone(ctx, out, { freq: 153, at: 0.13, dur: 0.12, vol: 0.06, type: 'sawtooth' });
    },

    /** A key typed in the name: tiny click with a slightly different pitch each time. */
    typing: (ctx, out) =>
        noise(ctx, out, {
            filter: 'highpass',
            freq: 2500 + Math.random() * 1500,
            dur: 0.03,
            vol: 0.14,
            attack: 0.001,
        }),

    /** A panel opens (feedback, what's new...): soft rising whoosh. */
    panelOpen: (ctx, out) =>
        noise(ctx, out, { freq: 400, to: 2200, q: 2, dur: 0.25, vol: 0.7, attack: 0.08 }),

    // ---------------------------------------------------------- background (the ship)

    /** The ship turns on a screen change. Option direction: 1 = right, -1 = left. */
    shipTurn: (ctx, out, { direction = 1 } = {}) =>
        noise(ctx, out, {
            freq: 300,
            to: 1300,
            q: 1.5,
            dur: 0.9,
            vol: 0.75,
            attack: 0.35,
            pan: [-0.7 * direction, 0.7 * direction],
        }),

    /** Speed-up after a won round: engine rising. */
    boost: (ctx, out) => {
        noise(ctx, out, {
            filter: 'lowpass',
            freq: 300,
            to: 2400,
            dur: 0.8,
            vol: 0.3,
            attack: 0.25,
        });
        return tone(ctx, out, {
            type: 'sawtooth',
            freq: 90,
            to: 260,
            dur: 0.8,
            vol: 0.08,
            attack: 0.2,
        });
    },

    /** Pushed back after a lost round: low thud and a falling rush. */
    pushBack: (ctx, out) => {
        tone(ctx, out, { type: 'sine', freq: 110, to: 38, dur: 0.45, vol: 0.24 });
        return noise(ctx, out, { filter: 'lowpass', freq: 2000, to: 150, dur: 0.9, vol: 0.14 });
    },
};
