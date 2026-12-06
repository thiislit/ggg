const {
    computeGameHeight,
    MAX_GAME_HEIGHT,
    belowSafeTop,
    aboveSafeBottom,
} = require('./ScreenFit.js');

const sceneWith = (safe, height = 1560) => ({
    scale: { height },
    game: { registry: { get: (key) => safe[key] } },
});

describe('computeGameHeight', () => {
    it('keeps the original design on 16:9 screens', () => {
        expect(computeGameHeight(360, 640)).toBe(1280);
    });

    it('grows the height on modern tall phones so there are no black bars', () => {
        expect(computeGameHeight(427, 952)).toBe(1605); // Pixel 9 Pro (20:9 aprox.)
        expect(computeGameHeight(390, 844)).toBe(1558); // iPhone 14/15 (19.5:9)
    });

    it('never goes below the design height (tablets, unfolded foldables)', () => {
        expect(computeGameHeight(768, 1024)).toBe(1280);
    });

    it('caps very tall screens to avoid stretching the layout', () => {
        expect(computeGameHeight(360, 1000)).toBe(MAX_GAME_HEIGHT);
    });

    it('falls back to the design height without a valid size', () => {
        expect(computeGameHeight(0, 0)).toBe(1280);
    });
});

describe('safe area helpers', () => {
    it('pushes elements below the camera notch only when needed', () => {
        const scene = sceneWith({ safeTop: 108 });
        expect(belowSafeTop(scene, 109)).toBe(148); // tapado: debajo del notch + margen
        expect(belowSafeTop(scene, 300)).toBe(300); // ya estaba libre
        expect(belowSafeTop(sceneWith({}), 20)).toBe(40); // sin notch: margen mínimo
    });

    it('lifts bottom elements above the home indicator only when needed', () => {
        const scene = sceneWith({ safeBottom: 60 });
        expect(aboveSafeBottom(scene, 1540)).toBe(1470);
        expect(aboveSafeBottom(scene, 1200)).toBe(1200);
    });
});
