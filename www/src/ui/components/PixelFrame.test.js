const { addPixelFrame, canUsePixelFrames, labelStyleFor, PIXEL_SKIN } = require('./PixelFrame.js');

/** Escena falsa con el mínimo que usa PixelFrame. */
function fakeScene({ webgl = true, hasTexture = true } = {}) {
    const calls = [];
    const frame = {
        setScale: jest.fn().mockReturnThis(),
        setTint: jest.fn().mockReturnThis(),
    };
    return {
        calls,
        frame,
        sys: { renderer: { type: webgl ? Phaser.WEBGL : Phaser.CANVAS } },
        textures: { exists: () => hasTexture },
        add: {
            nineslice: (...args) => {
                calls.push(args);
                return frame;
            },
        },
    };
}

beforeAll(() => {
    global.Phaser = { WEBGL: 2, CANVAS: 1 };
});
afterAll(() => {
    delete global.Phaser;
});

describe('PixelFrame', () => {
    it('stretches the 16x16 template with fixed 4px corners and big pixels', () => {
        const scene = fakeScene();
        const frame = addPixelFrame(scene, PIXEL_SKIN.BUTTON, 10, 20, 304, 72, 0xdf00ff);

        expect(frame).toBe(scene.frame);
        // 304x72 en pantalla = 76x18 píxeles de plantilla, cortes de 4 px
        expect(scene.calls[0]).toEqual([10, 20, PIXEL_SKIN.BUTTON, undefined, 76, 18, 4, 4, 4, 4]);
        expect(frame.setScale).toHaveBeenCalledWith(4);
        expect(frame.setTint).toHaveBeenCalledWith(0xdf00ff);
    });

    it('never makes a frame smaller than its two corners', () => {
        const scene = fakeScene();
        addPixelFrame(scene, PIXEL_SKIN.PANEL, 0, 0, 10, 10, 0xffffff);
        expect(scene.calls[0].slice(4, 6)).toEqual([8, 8]);
    });

    it('falls back (null) without WebGL or without the template', () => {
        expect(canUsePixelFrames(fakeScene({ webgl: false }))).toBe(false);
        expect(canUsePixelFrames(fakeScene({ hasTexture: false }))).toBe(false);
        expect(addPixelFrame(fakeScene({ webgl: false }), PIXEL_SKIN.BUTTON, 0, 0, 1, 1, 0)).toBe(
            null
        );
    });

    it('keeps labels readable on light and dark buttons', () => {
        expect(labelStyleFor(0xffd700).fill).toBe('#000000'); // dorado
        expect(labelStyleFor(0x00ff41).fill).toBe('#000000'); // verde
        expect(labelStyleFor(0x7a008c)).toEqual({ fill: '#ffffff', shadow: true }); // morado oscuro
        expect(labelStyleFor(0x005c70).fill).toBe('#ffffff'); // azul oscuro
    });
});
