const {
    installPixelTransitions,
    pixelateCamera,
    MAX_PIXEL,
    STEPS,
} = require('./PixelTransition.js');

function fakeCamera({ webgl = true } = {}) {
    const fx = { amount: null };
    const camera = {
        fx,
        tweensAdded: [],
        removed: [],
        postFX: webgl
            ? {
                  addPixelate: (amount) => {
                      fx.amount = amount;
                      return fx;
                  },
                  remove: (item) => camera.removed.push(item),
              }
            : undefined,
        scene: { tweens: { add: (config) => camera.tweensAdded.push(config) } },
    };
    return camera;
}

describe('PixelTransition', () => {
    it('pixelates in steps when a scene fades in, then removes the effect', () => {
        const camera = fakeCamera();
        expect(pixelateCamera(camera, 500, 'in')).toBe(true);

        expect(camera.fx.amount).toBe(MAX_PIXEL);
        const tween = camera.tweensAdded[0];
        expect(tween).toMatchObject({ amount: 0, duration: 500, ease: 'Stepped' });
        expect(tween.easeParams).toEqual([STEPS]);
        tween.onComplete();
        expect(camera.removed).toEqual([camera.fx]);
    });

    it('pixelates towards big pixels when a scene fades out', () => {
        const camera = fakeCamera();
        pixelateCamera(camera, 400, 'out');
        expect(camera.fx.amount).toBe(0);
        expect(camera.tweensAdded[0].amount).toBe(MAX_PIXEL);
    });

    it('does nothing without WebGL (plain fade stays as before)', () => {
        expect(pixelateCamera(fakeCamera({ webgl: false }), 400, 'in')).toBe(false);
    });

    it('hooks fadeIn/fadeOut once and keeps the original fade', () => {
        const calls = [];
        class Camera {
            fadeIn(...args) {
                calls.push(['in', ...args]);
                return this;
            }
            fadeOut(...args) {
                calls.push(['out', ...args]);
                return this;
            }
        }
        expect(installPixelTransitions(Camera)).toBe(true);
        expect(installPixelTransitions(Camera)).toBe(false); // solo una vez

        const camera = Object.assign(new Camera(), fakeCamera());
        camera.fadeIn(500, 0, 0, 0);
        camera.fadeOut(300, 0, 0, 0);

        expect(calls).toEqual([
            ['in', 500, 0, 0, 0],
            ['out', 300, 0, 0, 0],
        ]);
        expect(camera.tweensAdded).toHaveLength(2);
    });
});
