jest.mock('../../data/config.js', () => ({
    CONFIG: {
        THEME: { PRIMARY_STR: '#00ff41', ACCENT_STR: '#ffffff' },
        FONTS: { MAIN: 'Press Start 2P' },
    },
}));
jest.mock('../../constants/AssetKeys.js', () => ({
    ASSET_KEYS: { AUDIO: { SFX_BUTTON: 'sfx_button' } },
}));
jest.mock('../../managers/AudioManager.js', () => ({ AudioManager: { playSFX: jest.fn() } }));
jest.mock('../../managers/SynthSound.js', () => ({ playSynth: jest.fn() }));
jest.mock('./Switch.js', () => ({
    Switch: jest.fn().mockImplementation((scene, x, y, value, onChange) => ({
        x,
        y,
        value,
        onChange,
        refreshColors: jest.fn(),
    })),
}));

const { SwitchRow, SelectorRow, OPTION_ROW } = require('./OptionRow.js');
const { CONFIG } = require('../../data/config.js');
const { playSynth } = require('../../managers/SynthSound.js');

/** Minimal text object: remembers its text, color and tap handler. */
class FakeText {
    constructor(x, y, text, style = {}) {
        this.x = x;
        this.text = text;
        this.fill = style.color;
    }
    setOrigin() {
        return this;
    }
    setInteractive() {
        return this;
    }
    setText(value) {
        this.text = value;
        return this;
    }
    setFill(color) {
        this.fill = color;
        return this;
    }
    on(event, handler) {
        this.tap = handler;
        return this;
    }
}

function createScene() {
    return {
        scale: { width: 720, height: 1280 },
        tweens: { add: jest.fn() },
        add: {
            container: jest.fn(() => ({ list: [], add: jest.fn() })),
            text: jest.fn((x, y, text, style) => new FakeText(x, y, text, style)),
        },
    };
}

const DIFFICULTIES = [
    { value: 'EASY', text: 'EASY', color: '#00ff00' },
    { value: 'MEDIUM', text: 'MEDIUM', color: '#ffff00' },
    { value: 'HARD', text: 'HARD', color: '#ff0000' },
];

describe('OptionRow', () => {
    beforeEach(() => {
        CONFIG.THEME.PRIMARY_STR = '#00ff41';
        jest.clearAllMocks();
    });

    it('SwitchRow puts the label on the left and the switch on the right', () => {
        const onChange = jest.fn();
        const row = new SwitchRow(createScene(), { y: 500, label: 'MUTE', value: true, onChange });

        expect(row.label.text).toBe('MUTE');
        expect(row.label.x).toBe(OPTION_ROW.LABEL_X);
        expect(row.switch).toMatchObject({ x: 360 + OPTION_ROW.SWITCH_X, y: 500, value: true });
        expect(row.switch.onChange).toBe(onChange);
    });

    it('SelectorRow shows the selected option and cycles with the arrows (wrapping)', () => {
        const scene = createScene();
        const onChange = jest.fn();
        const row = new SelectorRow(scene, {
            y: 0,
            label: 'DIFFICULTY',
            options: DIFFICULTIES,
            index: 1,
            onChange,
        });
        const [left, right] = row.arrows;
        expect(row.value.text).toBe('MEDIUM');

        right.tap(null, 0, 0, { stopPropagation: jest.fn() });
        right.tap(null, 0, 0, { stopPropagation: jest.fn() });
        expect(row.value.text).toBe('EASY'); // HARD → wraps to EASY
        expect(row.value.fill).toBe('#00ff00'); // fixed option color
        expect(onChange).toHaveBeenLastCalledWith(DIFFICULTIES[0], 0);

        left.tap(null, 0, 0, undefined);
        expect(row.selected.value).toBe('HARD');
        expect(playSynth).toHaveBeenCalledTimes(3);
        expect(playSynth).toHaveBeenCalledWith(scene, 'arrow');
        expect(scene.tweens.add).toHaveBeenCalledTimes(3); // value pulse
    });

    it('a value without its own color follows the theme when recolored', () => {
        const row = new SelectorRow(createScene(), {
            y: 0,
            label: 'THEME',
            options: [{ value: 'bg_green', text: 'GREEN' }],
            onChange: jest.fn(),
        });
        expect(row.value.fill).toBe('#00ff41');

        CONFIG.THEME.PRIMARY_STR = '#df00ff';
        row.refreshColors();
        expect(row.value.fill).toBe('#df00ff');
        expect(row.label.fill).toBe('#df00ff');
    });

    it('an out-of-range index falls back to a valid option', () => {
        const row = new SelectorRow(createScene(), {
            y: 0,
            label: 'LANGUAGE',
            options: DIFFICULTIES,
            index: -1,
            onChange: jest.fn(),
        });
        expect(row.selected).toBe(DIFFICULTIES[0]);
    });
});
