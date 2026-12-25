import { SYNTH_SFX, noteFreq } from './SynthSfx.js';

/** Minimal Web Audio stand-in: records the nodes the sounds create. */
function fakeAudioContext() {
    const param = () => ({
        value: 0,
        setValueAtTime: jest.fn(),
        linearRampToValueAtTime: jest.fn(),
        exponentialRampToValueAtTime: jest.fn(),
    });
    const node = (extra = {}) => {
        const n = { connect: jest.fn(() => n), disconnect: jest.fn(), ...extra };
        return n;
    };
    const ctx = {
        currentTime: 0,
        sampleRate: 8000,
        started: 0,
        createOscillator: () =>
            node({ type: '', frequency: param(), start: () => ctx.started++, stop: jest.fn() }),
        createGain: () => node({ gain: param() }),
        createBiquadFilter: () => node({ type: '', Q: param(), frequency: param() }),
        createStereoPanner: () => node({ pan: param() }),
        createBuffer: (channels, length) => ({ getChannelData: () => new Float32Array(length) }),
        createBufferSource: () =>
            node({ buffer: null, start: () => ctx.started++, stop: jest.fn() }),
    };
    return ctx;
}

describe('noteFreq', () => {
    test('knows the reference notes', () => {
        expect(noteFreq('A4')).toBeCloseTo(440);
        expect(noteFreq('A5')).toBeCloseTo(880);
        expect(noteFreq('C4')).toBeCloseTo(261.63, 1);
        expect(noteFreq('F#4')).toBeCloseTo(noteFreq('Gb4'));
    });

    test('rejects a bad note name', () => {
        expect(() => noteFreq('H2')).toThrow();
    });
});

describe('SYNTH_SFX', () => {
    test.each(Object.keys(SYNTH_SFX))('%s plays something and reports a short length', (name) => {
        const ctx = fakeAudioContext();
        const out = { connect: jest.fn() };
        const seconds = SYNTH_SFX[name](/** @type {any} */ (ctx), /** @type {any} */ (out), {});
        expect(ctx.started).toBeGreaterThan(0);
        expect(seconds).toBeGreaterThan(0);
        expect(seconds).toBeLessThan(3);
    });

    test('options change the sound (streak level, final tick, turn direction)', () => {
        const run = (name, options) => {
            const ctx = fakeAudioContext();
            return SYNTH_SFX[name](/** @type {any} */ (ctx), /** @type {any} */ ({}), options);
        };
        expect(run('tick', { final: true })).toBeGreaterThan(run('tick', {}));
        expect(() => run('streak', { level: 9 })).not.toThrow();
        expect(() => run('shipTurn', { direction: -1 })).not.toThrow();
    });
});
