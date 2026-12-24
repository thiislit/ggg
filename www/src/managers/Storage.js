// Helper for data persistence using Capacitor Preferences
// When not on mobile, it automatically falls back to localStorage

// Utility function to get the active preferences
const getActivePreferences = () =>
    window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.Preferences : null;

// We use the mock in the test environment (loaded with require so it isn't included in the production bundle)
// and the real one in production/development.
const getActiveLocalStorage = () => {
    // This check ensures the code runs safely in both environments.
    // `process` only exists in the Node.js environment (and therefore in Jest).
    if (typeof process !== 'undefined' && process.env.NODE_ENV === 'test') {
        return require('./__mocks__/localStorageMock.js').localStorageMock;
    }
    return window.localStorage;
};

export const Storage = {
    /**
     * Gets a value and parses it automatically from JSON to preserve types.
     */
    async get(key, defaultValue) {
        const preferences = getActivePreferences();
        const localStorage = getActiveLocalStorage();
        try {
            let rawValue = null;
            if (preferences) {
                const timeoutPromise = new Promise((_, reject) =>
                    setTimeout(() => reject(new Error('Storage Timeout')), 1500)
                );
                const { value } = await Promise.race([preferences.get({ key }), timeoutPromise]);
                rawValue = value;
            } else if (localStorage) {
                rawValue = localStorage.getItem(key);
            }

            if (rawValue === null) return defaultValue;

            // Try to parse JSON to recover types (number, boolean, object)
            try {
                return JSON.parse(rawValue);
            } catch {
                return rawValue; // If it isn't JSON, return it as a string
            }
        } catch (e) {
            console.error(`[Storage] Failed to read ${key}:`, e);
            return defaultValue;
        }
    },

    /**
     * Saves a value converting it to JSON.
     */
    async set(key, value) {
        const preferences = getActivePreferences();
        const localStorage = getActiveLocalStorage();
        try {
            const stringValue = JSON.stringify(value);
            if (preferences) {
                await preferences.set({ key, value: stringValue });
            } else if (localStorage) {
                localStorage.setItem(key, stringValue);
            }
        } catch (e) {
            console.error(`[Storage] Failed to save ${key}:`, e);
        }
    },

    /**
     * Removes a specific key.
     */
    async remove(key) {
        const preferences = getActivePreferences();
        const localStorage = getActiveLocalStorage();
        try {
            if (preferences) {
                await preferences.remove({ key });
            } else if (localStorage) {
                localStorage.removeItem(key);
            }
        } catch (e) {
            console.error(`[Storage] Failed to remove ${key}:`, e);
        }
    },

    /**
     * Clears all the app's storage.
     */
    async clear() {
        const preferences = getActivePreferences();
        const localStorage = getActiveLocalStorage();
        try {
            if (preferences) {
                await preferences.clear();
            } else if (localStorage) {
                localStorage.clear();
            }
        } catch (e) {
            console.error('[Storage] Failed to clear storage:', e);
        }
    },
};
