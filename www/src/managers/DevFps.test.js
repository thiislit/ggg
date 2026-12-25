import { fpsLabel, drawnSceneKeys, startFpsMeter } from './DevFps.js';

const scene = (key, { visible = true, active = true, paused = false } = {}) => ({
    sys: { settings: { key, visible }, isActive: () => active, isPaused: () => paused },
});

describe('DevFps', () => {
    it('labels the frame rate and the drawn scenes', () => {
        expect(fpsLabel(59.6, ['StatsScene'])).toBe('60 FPS · StatsScene');
    });

    it('lists only the scenes being drawn, top first', () => {
        const game = {
            scene: {
                scenes: [
                    scene('BackgroundScene', { visible: false }),
                    scene('MainMenuScene', { visible: false }),
                    scene('GameScene', { active: false }),
                    scene('SettingsScene'),
                    scene('PausedBelow', { active: false, paused: true }),
                ],
            },
        };
        expect(drawnSceneKeys(game)).toEqual(['PausedBelow', 'SettingsScene']);
    });

    it('never shows up for players (no ?dev)', () => {
        const win = { location: { search: '' } };
        expect(startFpsMeter(/** @type {any} */ ({}), /** @type {any} */ (win))).toBeNull();
    });
});
