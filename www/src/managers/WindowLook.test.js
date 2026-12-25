import {
    TILT_RANGE_DEG,
    angleDelta,
    tiltToLook,
    followRest,
    pointerToLook,
    screenTurnDirection,
} from './WindowLook.js';

describe('angleDelta', () => {
    test('is the plain difference for small angles', () => {
        expect(angleDelta(30, 10)).toBe(20);
        expect(angleDelta(10, 30)).toBe(-20);
    });

    test('takes the short way around the circle', () => {
        expect(angleDelta(170, -170)).toBe(-20);
        expect(angleDelta(-170, 170)).toBe(20);
    });
});

describe('tiltToLook', () => {
    test('is centered at rest and reaches the edge at the full range', () => {
        expect(tiltToLook(40, 40)).toBe(0);
        expect(tiltToLook(40 + TILT_RANGE_DEG, 40)).toBe(1);
        expect(tiltToLook(40 - TILT_RANGE_DEG / 2, 40)).toBeCloseTo(-0.5);
    });

    test('never goes past the edge', () => {
        expect(tiltToLook(120, 0)).toBe(1);
        expect(tiltToLook(-120, 0)).toBe(-1);
    });
});

describe('followRest', () => {
    test('slowly moves the center toward the current angle', () => {
        const rest = followRest(0, 20, 100);
        expect(rest).toBeGreaterThan(0);
        expect(rest).toBeLessThan(2);
    });

    test('ends up centered after holding still for a while', () => {
        let rest = 0;
        for (let i = 0; i < 300; i++) rest = followRest(rest, 20, 50);
        expect(rest).toBeCloseTo(20, 1);
    });

    test('does not move without time passing', () => {
        expect(followRest(5, 30, 0)).toBe(5);
    });
});

describe('pointerToLook', () => {
    test('the center of the screen looks straight ahead', () => {
        expect(pointerToLook(200, 400, 400, 800)).toEqual({ x: 0, y: 0 });
    });

    test('the corners look to the sides, softer than a full tilt', () => {
        const look = pointerToLook(400, 0, 400, 800);
        expect(look.x).toBeGreaterThan(0.5);
        expect(look.x).toBeLessThan(1);
        expect(look.y).toBeLessThan(-0.5);
    });

    test('handles an unknown screen size', () => {
        expect(pointerToLook(10, 10, 0, 0)).toEqual({ x: 0, y: 0 });
    });
});

describe('screenTurnDirection', () => {
    test('turns right when opening a menu screen and left when going back', () => {
        expect(screenTurnDirection('MainMenuScene', 'ProfileScene')).toBe(1);
        expect(screenTurnDirection('SettingsScene', 'MainMenuScene')).toBe(-1);
    });

    test('does not turn on the first screen, on restarts or into the match', () => {
        expect(screenTurnDirection(null, 'MainMenuScene')).toBe(0);
        expect(screenTurnDirection('SettingsScene', 'SettingsScene')).toBe(0);
        expect(screenTurnDirection('MainMenuScene', 'GameScene')).toBe(0);
    });
});
