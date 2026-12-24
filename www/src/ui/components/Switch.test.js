// www/src/ui/components/Switch.test.js

// Mocks of local dependencies before any import
jest.mock('../../data/config.js', () => ({
    CONFIG: {
        THEME: {
            primary: 0x00ff41,
            primaryStr: '#00ff41',
            secondary: 0x008f11,
            secondaryStr: '#008f11',
            accent: 0xffffff,
            accentStr: '#ffffff',
            BG: 0x1a1a1a,
            BG_STR: '#1a1a1a',
            TEXT_DARK: '#000000',
        },
        FONTS: { MAIN: 'Press Start 2P', SIZES: { NORMAL: '14px', SMALL: '10px' } },
        UI: { BUTTON_RADIUS: 15 },
        COLORS: { TEXT_DARK: '#000000' },
    },
}));

jest.mock('../../constants/AssetKeys.js', () => ({
    ASSET_KEYS: {
        AUDIO: { SFX_BUTTON: 'sfx_button' }, // Only the key needed
    },
}));

jest.mock('../../managers/AudioManager.js', () => ({
    AudioManager: {
        playSFX: jest.fn(),
        // other methods if used in Switch
    },
}));

// Now we do the normal component import (after the mocks)
const { Switch } = require('./Switch.js');
const { AudioManager } = require('../../managers/AudioManager.js');
const { ASSET_KEYS } = require('../../constants/AssetKeys.js'); // Add this import

describe('Switch Component', () => {
    let mockScene;

    beforeEach(() => {
        // Set up a "scene" mock that Phaser needs
        mockScene = new Phaser.Scene();
        jest.clearAllMocks();
    });

    test('should create a Switch instance', () => {
        const instance = new Switch(mockScene, 0, 0, false, jest.fn());
        expect(instance).toBeDefined();
    });

    test('should call AudioManager.playSFX when toggled', () => {
        const instance = new Switch(mockScene, 0, 0, false, jest.fn());

        // Simulate the user event
        instance.inputArea.emit('pointerup');

        // Check that AudioManager.playSFX was called
        expect(AudioManager.playSFX).toHaveBeenCalledWith(mockScene, ASSET_KEYS.AUDIO.SFX_BUTTON);
    });

    test('should redraw when refreshColors is called', () => {
        const instance = new Switch(mockScene, 0, 0, false, jest.fn());

        // Spy on the drawSwitch method *after* the constructor called it once
        const drawSwitchSpy = jest.spyOn(instance, 'drawSwitch');

        instance.refreshColors();

        expect(drawSwitchSpy).toHaveBeenCalled();
    });
});
