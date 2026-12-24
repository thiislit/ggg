import { DataManager } from './DataManager.js';
import { shakeCamera, flashCamera, isMotionReduced, systemPrefersReducedMotion } from './Motion.js';

const camera = () => ({ shake: jest.fn(), flash: jest.fn() });

describe('Motion', () => {
    afterEach(() => {
        DataManager.settings.reducedMotion = false;
        delete globalThis.matchMedia;
    });

    test('shakes and flashes normally', () => {
        const cam = camera();
        shakeCamera(cam, 200, 0.01);
        flashCamera(cam, 100);
        expect(cam.shake).toHaveBeenCalledWith(200, 0.01);
        expect(cam.flash).toHaveBeenCalledWith(100, 255, 255, 255);
    });

    test('LESS MOTION skips shakes and flashes', () => {
        DataManager.settings.reducedMotion = true;
        const cam = camera();
        shakeCamera(cam, 200, 0.01);
        flashCamera(cam, 100);
        expect(isMotionReduced()).toBe(true);
        expect(cam.shake).not.toHaveBeenCalled();
        expect(cam.flash).not.toHaveBeenCalled();
    });

    test('follows the system "reduce motion" preference', () => {
        expect(systemPrefersReducedMotion()).toBe(false); // no matchMedia
        globalThis.matchMedia = (query) => ({ matches: query.includes('reduce') });
        expect(systemPrefersReducedMotion()).toBe(true);
    });

    test('setReducedMotion stores the choice', async () => {
        await DataManager.setReducedMotion(true);
        expect(DataManager.isReducedMotion()).toBe(true);
        await DataManager.setReducedMotion(false);
        expect(DataManager.isReducedMotion()).toBe(false);
    });
});
