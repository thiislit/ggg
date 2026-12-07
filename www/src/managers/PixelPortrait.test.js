const {
    adjustColors,
    buildPalette,
    applyPalette,
    applyOutline,
    pixelateImage,
    PORTRAIT_STYLES,
} = require('./PixelPortrait.js');

/** Imagen falsa N x N con un degradado de colores (como ImageData). */
function gradient(n = 16) {
    const data = new Uint8ClampedArray(n * n * 4);
    for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
            const i = (y * n + x) * 4;
            data[i] = (x / (n - 1)) * 255;
            data[i + 1] = (y / (n - 1)) * 255;
            data[i + 2] = 120;
            data[i + 3] = 255;
        }
    }
    return { data, width: n, height: n };
}

const distinctColors = (image) => {
    const set = new Set();
    for (let i = 0; i < image.data.length; i += 4) {
        set.add(`${image.data[i]},${image.data[i + 1]},${image.data[i + 2]}`);
    }
    return set.size;
};

describe('PixelPortrait filter', () => {
    it('reduces a photo to at most the chosen number of colors', () => {
        const image = gradient(24);
        expect(distinctColors(image)).toBeGreaterThan(100);
        pixelateImage(image, PORTRAIT_STYLES.RETRO);
        expect(distinctColors(image)).toBeLessThanOrEqual(PORTRAIT_STYLES.RETRO.colors);
    });

    it('builds a palette ordered from dark to light', () => {
        const palette = buildPalette(gradient(), 6);
        expect(palette).toHaveLength(6);
        const brightness = palette.map((c) => c[0] + c[1] + c[2]);
        expect([...brightness].sort((a, b) => a - b)).toEqual(brightness);
    });

    it('is deterministic: the same photo gives the same portrait', () => {
        const a = pixelateImage(gradient(), PORTRAIT_STYLES.SNES).image.data;
        const b = pixelateImage(gradient(), PORTRAIT_STYLES.SNES).image.data;
        expect(Array.from(a)).toEqual(Array.from(b));
    });

    it('only uses palette colors, also with dithering', () => {
        const image = gradient();
        const palette = buildPalette(image, 4);
        applyPalette(image, palette, true);
        const allowed = new Set(palette.map((c) => c.join(',')));
        for (let i = 0; i < image.data.length; i += 4) {
            expect(allowed.has(`${image.data[i]},${image.data[i + 1]},${image.data[i + 2]}`)).toBe(
                true
            );
        }
    });

    it('darkens pixels next to much brighter ones (outline)', () => {
        // Mitad izquierda gris, mitad derecha blanca: el borde gris se oscurece
        const n = 8;
        const data = new Uint8ClampedArray(n * n * 4);
        for (let i = 0; i < n * n; i++) {
            const v = i % n < 4 ? 110 : 255;
            data.set([v, v, v, 255], i * 4);
        }
        const image = { data, width: n, height: n };
        const palette = [
            [20, 20, 20],
            [110, 110, 110],
            [255, 255, 255],
        ];
        applyOutline(image, palette);
        expect(image.data[3 * 4]).toBe(20); // x=3 toca el blanco: contorno
        expect(image.data[0]).toBe(110); // x=0 no cambia
    });

    it('saturation 0 turns colors into grey', () => {
        const image = { data: Uint8ClampedArray.from([200, 50, 50, 255]), width: 1, height: 1 };
        adjustColors(image, 0, 1);
        expect(image.data[0]).toBe(image.data[1]);
        expect(image.data[1]).toBe(image.data[2]);
    });
});

describe('PixelPortrait settings (ADJUST FILTER)', () => {
    const { resolvePortraitSettings, PORTRAIT_LIMITS } = require('./PixelPortrait.js');

    it('turns a style name into its settings', () => {
        expect(resolvePortraitSettings('RETRO')).toMatchObject({ detail: 32, colors: 8 });
        expect(resolvePortraitSettings('SNES').saturation).toBe(1.2); // sin 1.2000000000000002
    });

    it('accepts custom settings and keeps them inside the limits', () => {
        const s = resolvePortraitSettings({ detail: 500, colors: 1, saturation: -3, dither: 1 });
        expect(s.detail).toBe(PORTRAIT_LIMITS.detail.max);
        expect(s.colors).toBe(PORTRAIT_LIMITS.colors.min);
        expect(s.saturation).toBe(0);
        expect(s.dither).toBe(true);
    });

    it('falls back to the default for unknown or broken values', () => {
        expect(resolvePortraitSettings('NOPE').detail).toBe(48);
        expect(resolvePortraitSettings({ detail: 'abc' }).detail).toBe(48);
    });
});
