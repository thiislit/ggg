jest.mock('./AudioManager.js', () => ({ AudioManager: { volumes: { sfx: 0.5 } } }));
jest.mock('./SynthSfx.js', () => ({ SYNTH_SFX: { confirm: jest.fn(() => 0.1) } }));

const { playSynth, SYNTH_LEVEL } = require('./SynthSound.js');
const { AudioManager } = require('./AudioManager.js');
const { SYNTH_SFX } = require('./SynthSfx.js');

function sceneWith({ mute = false, state = 'running' } = {}) {
    const gain = { gain: { value: 0 }, connect: jest.fn(), disconnect: jest.fn() };
    const limiter = {
        connect: jest.fn(),
        threshold: {},
        knee: {},
        ratio: {},
        attack: {},
        release: {},
    };
    const context = {
        state,
        destination: {},
        createGain: () => gain,
        createDynamicsCompressor: () => limiter,
    };
    return { scene: { sound: { mute, context, destination: {} } }, gain, limiter };
}

describe('playSynth', () => {
    let clock = 0;
    beforeEach(() => {
        jest.clearAllMocks();
        // Each test plays well apart in time (the same sound twice within 50 ms is skipped)
        clock += 10000;
        jest.spyOn(performance, 'now').mockImplementation(() => clock);
        AudioManager.volumes.sfx = 0.5;
    });

    test('plays through the sound manager at the effects volume', () => {
        const { scene, gain, limiter } = sceneWith();
        playSynth(/** @type {any} */ (scene), 'confirm');
        expect(SYNTH_SFX.confirm).toHaveBeenCalledWith(scene.sound.context, gain, undefined);
        expect(gain.gain.value).toBeCloseTo(0.5 * SYNTH_LEVEL);
        // Through the shared limiter into the sound manager
        expect(gain.connect).toHaveBeenCalledWith(limiter);
        expect(limiter.connect).toHaveBeenCalledWith(scene.sound.destination);
    });

    test('stays quiet when muted, with the volume at 0 or before the audio is unlocked', () => {
        playSynth(/** @type {any} */ (sceneWith({ mute: true }).scene), 'confirm');
        playSynth(/** @type {any} */ (sceneWith({ state: 'suspended' }).scene), 'confirm');
        AudioManager.volumes.sfx = 0;
        playSynth(/** @type {any} */ (sceneWith().scene), 'confirm');
        expect(SYNTH_SFX.confirm).not.toHaveBeenCalled();
    });

    test('skips the same sound repeated too fast, plays it again a moment later', () => {
        const { scene } = sceneWith();
        playSynth(/** @type {any} */ (scene), 'confirm');
        playSynth(/** @type {any} */ (scene), 'confirm');
        expect(SYNTH_SFX.confirm).toHaveBeenCalledTimes(1);
        clock += 60;
        playSynth(/** @type {any} */ (scene), 'confirm');
        expect(SYNTH_SFX.confirm).toHaveBeenCalledTimes(2);
    });

    test('ignores unknown sounds and scenes without audio', () => {
        expect(() => playSynth(/** @type {any} */ (sceneWith().scene), 'nope')).not.toThrow();
        expect(() => playSynth(/** @type {any} */ ({}), 'confirm')).not.toThrow();
    });
});
