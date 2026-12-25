// www/src/managers/MobileManager.js

/**
 * Manager for mobile-device and Capacitor specific logic.
 * Centralizes handling of the Android back button, the app lifecycle and haptic vibration.
 */
export const MobileManager = {
    /**
     * Initializes the Capacitor listeners for the back button and the app lifecycle.
     * @param {Phaser.Game} game The Phaser game instance.
     */
    init: function (game) {
        if (!window.Capacitor) {
            return;
        }

        const App = window.Capacitor.Plugins.App;

        if (!App) {
            return;
        }

        // --- Back button logic (Android) ---
        App.addListener('backButton', () => {
            // Get the active scenes
            const activeScenes = game.scene.getScenes(true);
            if (!activeScenes || activeScenes.length === 0) {
                App.exitApp();
                return;
            }

            // Take the last active scene (the one "on top")
            const currentScene = activeScenes[activeScenes.length - 1];
            const key = currentScene.scene.key;

            if (key === 'MainMenuScene') {
                App.exitApp();
            } else if (key === 'ProfileScene') {
                currentScene.scene.start('MainMenuScene');
            } else if (key === 'FeedbackScene' || key === 'StatsScene' || key === 'RivalsScene') {
                // Overlays on top of another screen: close and go back to it
                currentScene.scene.stop();
            } else if (key === 'WhatsNewScene') {
                currentScene.scene.stop();
            } else if (key === 'VoiceSettingsScene') {
                currentScene.events.emit('voice-settings-closed');
                currentScene.scene.stop();
            } else if (key === 'PhotoScene') {
                /** @type {any} */ (currentScene).close(); // same as its CANCEL: back to the profile
            } else if (key === 'OnlineLobbyScene') {
                currentScene.scene.start('MainMenuScene'); // its shutdown closes the room
            } else if (key === 'SettingsScene') {
                currentScene.events.emit('settings-closed');
                currentScene.scene.stop();
            } else if (key === 'GameScene') {
                currentScene.scene.start('MainMenuScene');
            } else if (key === 'GameOverScene') {
                currentScene.scene.start('MainMenuScene');
            } else {
                // Splash or others: exit by default or ignore
                // App.exitApp();
            }
        });

        // --- Advanced audio handling (calls / minimize) ---
        App.addListener('pause', () => {
            game.sound.pauseAll();
        });

        App.addListener('resume', () => {
            game.sound.resumeAll();
        });
    },

    /**
     * Runs a haptic vibration based on intensity.
     * @param {string} style - The vibration style: 'LIGHT', 'MEDIUM', 'HEAVY'. Defaults to 'MEDIUM'.
     */
    vibrate: function (style = 'MEDIUM') {
        if (!window.Capacitor || !window.Capacitor.Plugins.Haptics) {
            // Fallback to standard vibration if Capacitor isn't there but the browser supports it
            if (navigator.vibrate) {
                navigator.vibrate(style === 'HEAVY' ? 200 : style === 'MEDIUM' ? 100 : 50);
            }
            return;
        }

        const Haptics = window.Capacitor.Plugins.Haptics;

        switch (style.toUpperCase()) {
            case 'LIGHT':
                Haptics.impact({ style: 'LIGHT' });
                break;
            case 'MEDIUM':
                Haptics.impact({ style: 'MEDIUM' });
                break;
            case 'HEAVY':
                Haptics.impact({ style: 'HEAVY' });
                break;
            case 'SUCCESS':
                Haptics.notification({ type: 'SUCCESS' });
                break;
            case 'ERROR':
                Haptics.notification({ type: 'ERROR' });
                break;
            default:
                Haptics.vibrate();
                break;
        }
    },
};
