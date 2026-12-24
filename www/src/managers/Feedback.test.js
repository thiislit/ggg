import { buildFeedback, sendFeedback, currentPlatform, FEEDBACK_MAX_LENGTH } from './Feedback.js';

const context = { version: '1.3.0', language: 'ES', platform: 'android' };

describe('buildFeedback', () => {
    test('trims, caps the length and adds version, language and platform', () => {
        const feedback = buildFeedback(`  ${'x'.repeat(FEEDBACK_MAX_LENGTH + 50)}  `, context);
        expect(feedback.message).toHaveLength(FEEDBACK_MAX_LENGTH);
        expect(feedback.tags).toEqual({
            app_version: '1.3.0',
            language: 'ES',
            platform: 'android',
            source: 'in-game',
        });
    });

    test('empty comments are not sent', () => {
        expect(buildFeedback('   ', context)).toBeNull();
        expect(buildFeedback(undefined, context)).toBeNull();
    });
});

describe('currentPlatform', () => {
    test('web, or the native platform', () => {
        expect(currentPlatform(undefined)).toBe('web');
        expect(currentPlatform({ isNativePlatform: () => true, getPlatform: () => 'ios' })).toBe(
            'ios'
        );
    });
});

describe('sendFeedback', () => {
    afterEach(() => {
        delete globalThis.Sentry;
    });

    test('uses Sentry user feedback when available', () => {
        const sentry = { captureFeedback: jest.fn() };
        globalThis.Sentry = sentry;
        expect(sendFeedback('the timer froze', { sentry, ...context })).toBe(true);
        expect(sentry.captureFeedback).toHaveBeenCalledWith(
            expect.objectContaining({ message: 'the timer froze' }),
            expect.anything()
        );
    });

    test('loads the full SDK first through the loader script', () => {
        const full = { captureFeedback: jest.fn() };
        const loader = {
            onLoad: jest.fn((cb) => {
                globalThis.Sentry = full; // the loader swaps in the full SDK
                cb();
            }),
            forceLoad: jest.fn(),
        };
        expect(sendFeedback('idea', { sentry: loader, ...context })).toBe(true);
        expect(loader.forceLoad).toHaveBeenCalled();
        expect(full.captureFeedback).toHaveBeenCalled();
    });

    test('falls back to a message on older SDKs', () => {
        const sentry = { captureMessage: jest.fn() };
        globalThis.Sentry = sentry;
        sendFeedback('hello', { sentry, ...context });
        expect(sentry.captureMessage).toHaveBeenCalledWith(
            'Player feedback: hello',
            expect.objectContaining({ level: 'info' })
        );
    });

    test('false when empty or Sentry is blocked', () => {
        expect(sendFeedback('', { sentry: { captureFeedback: jest.fn() }, ...context })).toBe(
            false
        );
        expect(sendFeedback('hi', { sentry: undefined, ...context })).toBe(false);
    });
});
