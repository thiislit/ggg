import { jumpIntensity, JUMP_MS, JUMP_FLASH_MS } from './HyperspaceJump.js';

describe('jumpIntensity', () => {
    test('is zero before and after the jump', () => {
        expect(jumpIntensity(0)).toBe(0);
        expect(jumpIntensity(-50)).toBe(0);
        expect(jumpIntensity(JUMP_MS)).toBe(0);
        expect(jumpIntensity(JUMP_MS + 500)).toBe(0);
    });

    test('peaks at the flash', () => {
        expect(jumpIntensity(JUMP_FLASH_MS)).toBeCloseTo(1);
        expect(jumpIntensity(JUMP_FLASH_MS - 1)).toBeLessThan(1);
    });

    test('rises before the flash and falls after it', () => {
        const before = [0.25, 0.5, 0.75].map((p) => jumpIntensity(JUMP_FLASH_MS * p));
        expect(before[0]).toBeLessThan(before[1]);
        expect(before[1]).toBeLessThan(before[2]);
        const span = JUMP_MS - JUMP_FLASH_MS;
        const after = [0.25, 0.5, 0.75].map((p) => jumpIntensity(JUMP_FLASH_MS + span * p));
        expect(after[0]).toBeGreaterThan(after[1]);
        expect(after[1]).toBeGreaterThan(after[2]);
    });
});
