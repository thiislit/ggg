import { pulseFactor, ease, easeInOut } from './SpaceParallax.js';

describe('pulseFactor', () => {
    test('is 1 with no pulses, before they start and after they end', () => {
        expect(pulseFactor([], 500)).toBe(1);
        const pulses = [{ peak: 3, start: 1000, ms: 500 }];
        expect(pulseFactor(pulses, 900)).toBe(1);
        expect(pulseFactor(pulses, 1600)).toBe(1);
    });

    test('reaches the peak in the middle of the pulse', () => {
        expect(pulseFactor([{ peak: 3, start: 0, ms: 1000 }], 500)).toBeCloseTo(3);
        expect(pulseFactor([{ peak: 0.2, start: 0, ms: 1000 }], 500)).toBeCloseTo(0.2);
    });

    test('pulses at the same time multiply', () => {
        const pulses = [
            { peak: 2, start: 0, ms: 1000 },
            { peak: 3, start: 0, ms: 1000 },
        ];
        expect(pulseFactor(pulses, 500)).toBeCloseTo(6);
    });
});

describe('ease', () => {
    test('moves toward the target without overshooting', () => {
        const v = ease(0, 10, 100, 100);
        expect(v).toBeGreaterThan(5);
        expect(v).toBeLessThan(10);
    });

    test('stays put without time passing', () => {
        expect(ease(4, 10, 0, 100)).toBe(4);
    });
});

describe('easeInOut', () => {
    test('goes from 0 to 1, slow at both ends', () => {
        expect(easeInOut(0)).toBe(0);
        expect(easeInOut(1)).toBe(1);
        expect(easeInOut(0.5)).toBeCloseTo(0.5);
        expect(easeInOut(0.1)).toBeLessThan(0.1);
        expect(easeInOut(0.9)).toBeGreaterThan(0.9);
    });

    test('stays within 0 and 1 outside the range', () => {
        expect(easeInOut(-1)).toBe(0);
        expect(easeInOut(3)).toBe(1);
    });
});
