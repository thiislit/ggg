import { CONFIG } from '../../data/config.js';
import { ASSET_KEYS } from '../../constants/AssetKeys.js';
import { AudioManager } from '../../managers/AudioManager.js';
import { Switch } from './Switch.js';

/** Row layout, relative to the screen center (the same for every row). */
export const OPTION_ROW = {
    LABEL_X: -140, // label start (left aligned)
    VALUE_X: 100, // center of a selector's value
    ARROW_GAP: 50, // distance from the value center to each arrow
    SWITCH_X: 30, // switch container offset (the switch draws itself further right)
};

const LABEL_SIZE = '14px';
const ARROW_SIZE = '20px';

/**
 * One row of a settings screen: a label on the left and a control on the right.
 * The rows share position, font and theme colors, so OPTIONS stays consistent
 * and recolors in one call when the theme changes.
 */
export class OptionRow {
    /**
     * @param {Phaser.Scene} scene
     * @param {number} y Row center
     * @param {string} label Already translated text
     */
    constructor(scene, y, label) {
        this.scene = scene;
        this.y = y;
        this.container = scene.add.container(scene.scale.width / 2, y);
        this.label = scene.add
            .text(OPTION_ROW.LABEL_X, 0, label, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: LABEL_SIZE,
                color: CONFIG.THEME.PRIMARY_STR,
            })
            .setOrigin(0, 0.5);
        this.container.add(this.label);
    }

    /** Repaints with the current theme colors. */
    refreshColors() {
        this.label.setFill(CONFIG.THEME.PRIMARY_STR);
    }
}

/** Row with an ON/OFF switch (mute, vibration, dark background...). */
export class SwitchRow extends OptionRow {
    /**
     * @param {Phaser.Scene} scene
     * @param {{ y: number, label: string, value: boolean, onChange: (value: boolean) => void }} options
     */
    constructor(scene, { y, label, value, onChange }) {
        super(scene, y, label);
        this.switch = new Switch(
            scene,
            scene.scale.width / 2 + OPTION_ROW.SWITCH_X,
            y,
            value,
            onChange
        );
    }

    refreshColors() {
        super.refreshColors();
        this.switch.refreshColors();
    }
}

/**
 * @typedef {object} SelectorOption
 * @property {string} text Already translated text shown as the value
 * @property {any} [value] Whatever the caller needs (theme id, difficulty...)
 * @property {string} [color] Fixed value color; without it the value follows the theme
 */

/** Row that cycles through options with arrows: ‹ VALUE › (theme, difficulty, language...). */
export class SelectorRow extends OptionRow {
    /**
     * @param {Phaser.Scene} scene
     * @param {{
     *   y: number,
     *   label: string,
     *   options: SelectorOption[],
     *   index?: number,
     *   valueSize?: string,
     *   onChange: (option: SelectorOption, index: number) => void,
     * }} options
     */
    constructor(scene, { y, label, options, index = 0, valueSize = LABEL_SIZE, onChange }) {
        super(scene, y, label);
        this.options = options;
        this.index = Math.min(Math.max(index, 0), options.length - 1);
        this.onChange = onChange;

        this.value = scene.add
            .text(OPTION_ROW.VALUE_X, 0, '', {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: valueSize,
            })
            .setOrigin(0.5);
        this.arrows = [
            this.addArrow(OPTION_ROW.VALUE_X - OPTION_ROW.ARROW_GAP, '<', -1),
            this.addArrow(OPTION_ROW.VALUE_X + OPTION_ROW.ARROW_GAP, '>', 1),
        ];
        this.container.add([this.arrows[0], this.value, this.arrows[1]]);
        this.showValue();
    }

    /** @returns {SelectorOption} */
    get selected() {
        return this.options[this.index];
    }

    addArrow(x, char, direction) {
        return this.scene.add
            .text(x, 0, char, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: ARROW_SIZE,
                color: CONFIG.THEME.ACCENT_STR,
            })
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', (pointer, localX, localY, event) => {
                event?.stopPropagation?.();
                AudioManager.playSFX(this.scene, ASSET_KEYS.AUDIO.SFX_BUTTON);
                this.step(direction);
            });
    }

    /**
     * Moves to the previous (-1) or next (1) option, wrapping around, and reports it.
     * @param {number} direction
     */
    step(direction) {
        this.index = (this.index + direction + this.options.length) % this.options.length;
        this.showValue();
        this.scene.tweens.add({ targets: this.value, scale: { from: 1.2, to: 1 }, duration: 200 });
        this.onChange(this.selected, this.index);
    }

    showValue() {
        const option = this.selected;
        this.value.setText(option.text).setFill(option.color || CONFIG.THEME.PRIMARY_STR);
    }

    refreshColors() {
        super.refreshColors();
        this.showValue();
        this.arrows.forEach((arrow) => arrow.setFill(CONFIG.THEME.ACCENT_STR));
    }
}
