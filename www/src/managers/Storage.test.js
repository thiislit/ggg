// www/src/managers/Storage.test.js
import { jest } from '@jest/globals';
import { Storage } from './Storage.js';
const { localStorageMock } = require('./__mocks__/localStorageMock.js');

// Jest will automatically use this mock because we changed Storage.js to import it
// in the test environment.

describe('Storage Module', () => {
    beforeEach(() => {
        // Reset the mock and its history before each test
        localStorageMock.clear();
        jest.clearAllMocks();

        // Also clear the Capacitor mocks
        if (global.Capacitor && global.Capacitor.Plugins.Preferences) {
            jest.mocked(global.Capacitor.Plugins.Preferences.get).mockClear();
            jest.mocked(global.Capacitor.Plugins.Preferences.set).mockClear();
            jest.mocked(global.Capacitor.Plugins.Preferences.remove).mockClear();
            jest.mocked(global.Capacitor.Plugins.Preferences.clear).mockClear();
        }
    });

    describe('with LocalStorage Backend (Capacitor Unavailable)', () => {
        let originalCapacitor;

        beforeAll(() => {
            // Force Storage.js to use the localStorage fallback
            originalCapacitor = global.window.Capacitor;
            global.window.Capacitor = undefined;
        });

        afterAll(() => {
            // Restore the global Capacitor mock for other tests
            global.window.Capacitor = originalCapacitor;
        });

        it('should set item to localStorage', async () => {
            await Storage.set('testKey', 'testValue');
            expect(localStorageMock.setItem).toHaveBeenCalledWith('testKey', '"testValue"');
        });

        it('should get item from localStorage', async () => {
            localStorageMock.getItem.mockReturnValueOnce('"testValue"');
            const value = await Storage.get('testKey');
            expect(localStorageMock.getItem).toHaveBeenCalledWith('testKey');
            expect(value).toBe('testValue');
        });

        it('should remove item from localStorage', async () => {
            await Storage.remove('testKey');
            expect(localStorageMock.removeItem).toHaveBeenCalledWith('testKey');
        });

        it('should clear localStorage', async () => {
            await Storage.clear();
            expect(localStorageMock.clear).toHaveBeenCalled();
        });
    });

    describe('with Capacitor Preferences Backend', () => {
        // By default, our jest.setup.cjs setup makes Capacitor available,
        // so these tests use that path automatically.

        it('should call Preferences.set', async () => {
            await Storage.set('capKey', { a: 1 });
            expect(global.Capacitor.Plugins.Preferences.set).toHaveBeenCalledWith({
                key: 'capKey',
                value: '{"a":1}',
            });
            expect(localStorageMock.setItem).not.toHaveBeenCalled();
        });

        it('should call Preferences.get', async () => {
            jest.mocked(global.Capacitor.Plugins.Preferences.get).mockResolvedValue({
                value: '{"a":1}',
            });
            const result = await Storage.get('capKey');
            expect(global.Capacitor.Plugins.Preferences.get).toHaveBeenCalledWith({
                key: 'capKey',
            });
            expect(localStorageMock.getItem).not.toHaveBeenCalled();
            expect(result).toEqual({ a: 1 });
        });

        it('should call Preferences.remove', async () => {
            await Storage.remove('capKey');
            expect(global.Capacitor.Plugins.Preferences.remove).toHaveBeenCalledWith({
                key: 'capKey',
            });
        });

        it('should call Preferences.clear', async () => {
            await Storage.clear();
            expect(global.Capacitor.Plugins.Preferences.clear).toHaveBeenCalled();
        });
    });

    describe('Error Handling', () => {
        let consoleErrorSpy;
        let originalCapacitor;

        beforeAll(() => {
            // Force Storage.js to use the localStorage fallback for these error tests
            originalCapacitor = global.window.Capacitor;
            global.window.Capacitor = undefined;
        });

        afterAll(() => {
            // Restore the global Capacitor mock for other tests
            global.window.Capacitor = originalCapacitor;
        });

        beforeEach(() => {
            // Spy on console.error to check it is called, without cluttering the test output
            consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
        });

        afterEach(() => {
            // Restore the spy so other tests aren't affected
            consoleErrorSpy.mockRestore();
        });

        it('should handle errors during get', async () => {
            localStorageMock.getItem.mockImplementation(() => {
                throw new Error('Disk Read Error');
            });
            const result = await Storage.get('anyKey', 'defaultValue');
            expect(consoleErrorSpy).toHaveBeenCalledWith(
                '[Storage] Failed to read anyKey:',
                expect.any(Error)
            );
            expect(result).toBe('defaultValue');
        });

        it('should handle errors during set', async () => {
            const circularObj = {};
            circularObj.a = circularObj; // Circular object that will break JSON.stringify
            await Storage.set('circular', circularObj);
            expect(consoleErrorSpy).toHaveBeenCalledWith(
                '[Storage] Failed to save circular:',
                expect.any(TypeError)
            );
        });

        it('should handle errors during remove', async () => {
            localStorageMock.removeItem.mockImplementation(() => {
                throw new Error('Disk Write Error');
            });
            await Storage.remove('anyKey');
            expect(consoleErrorSpy).toHaveBeenCalledWith(
                '[Storage] Failed to remove anyKey:',
                expect.any(Error)
            );
        });

        it('should handle errors during clear', async () => {
            localStorageMock.clear.mockImplementation(() => {
                throw new Error('Disk Full Error');
            });
            await Storage.clear();
            expect(consoleErrorSpy).toHaveBeenCalledWith(
                '[Storage] Failed to clear storage:',
                expect.any(Error)
            );
        });
    });
});
