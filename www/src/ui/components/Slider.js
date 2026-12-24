import { CONFIG } from '../../data/config.js';
import { PIXEL_SKIN, addPixelFrame, addPixelImage, paintPiece } from './PixelFrame.js';

export class Slider extends Phaser.GameObjects.Container {
    /**
     * Horizontal slider component.
     * @param {Phaser.Scene} scene The scene this slider belongs to.
     * @param {number} x The slider's X position.
     * @param {number} y The slider's Y position.
     * @param {number} width The width of the slider track.
     * @param {number} initialValue The slider's initial value (between 0 and 1).
     * @param {function(number):void} onChangeCallback The function to call when the slider value changes.
     */
    constructor(scene, x, y, width, initialValue, onChangeCallback) {
        super(scene, x, y);

        this.scene = scene;
        this.sliderWidth = width;
        this.value = initialValue;
        this.onChangeCallback = onChangeCallback;

        this.colors = CONFIG.THEME;

        this.setupTrack();
        this.setupHandle();
        this.setupInput();

        this.updateHandlePosition();

        this.scene.add.existing(this);
    }

    setupTrack() {
        this.track =
            addPixelFrame(
                this.scene,
                PIXEL_SKIN.PANEL,
                0,
                0,
                this.sliderWidth + 16,
                16,
                CONFIG.PALETTE.OFF,
                2
            ) || this.scene.add.rectangle(0, 0, this.sliderWidth, 10, 0x444444).setOrigin(0.5);
        this.add(this.track);
    }

    setupHandle() {
        // 16-bit: 24 px round button (bigger touch area); without WebGL, flat circle
        const pixelHandle = addPixelImage(
            this.scene,
            PIXEL_SKIN.ROUND,
            0,
            0,
            1,
            this.colors.PRIMARY
        );
        this.handle = pixelHandle
            ? pixelHandle.setInteractive({
                  hitArea: new Phaser.Geom.Rectangle(-12, -12, 48, 48),
                  hitAreaCallback: Phaser.Geom.Rectangle.Contains,
                  draggable: true,
                  useHandCursor: true,
              })
            : this.scene.add
                  .circle(0, 0, 15, this.colors.PRIMARY)
                  .setInteractive({ draggable: true, useHandCursor: true });
        this.add(this.handle);
    }

    setupInput() {
        this.handle.on('drag', (pointer, dragX) => {
            const minX = -this.sliderWidth / 2;
            const maxX = this.sliderWidth / 2;
            const clampedX = Phaser.Math.Clamp(dragX, minX, maxX);

            this.handle.x = clampedX;
            this.value = (clampedX - minX) / this.sliderWidth;

            if (this.onChangeCallback) {
                this.onChangeCallback(this.value);
            }
        });
    }

    updateHandlePosition() {
        const minX = -this.sliderWidth / 2;
        this.handle.x = minX + this.value * this.sliderWidth;
    }

    // Method to refresh the colors if the theme changes
    refreshColors() {
        this.colors = CONFIG.THEME;
        paintPiece(this.handle, this.colors.PRIMARY);
    }
}
