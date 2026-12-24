import { CONFIG } from '../../data/config.js';
import { LAYOUT } from '../../data/Layout.js';
import { createEmojiDisplay, paintDisplayBorder } from './EmojiReactions.js';
import { PIXEL_SKIN, addPixelImage } from './PixelFrame.js';
import { t } from '../../managers/I18n.js';

/** 16-bit ring of the buttons: 24 px x 3 = 72; the inner hole is ~52. */
const RING_PIXEL = 3;
const RING_HOLE_RADIUS = 26;
const FLAT_RADIUS = 38;

/**
 * Rock, paper and scissors buttons belonging to the player and the CPU.
 *
 * In Online Versus the player's buttons form a horizontal row below their
 * avatar and the rival's bottom area shows a container with their move
 * (and their emojis, painted by `EmojiReactions`).
 */
export class ChoiceControls {
    constructor(scene, onPlayerChoice) {
        this.scene = scene;
        this.onPlayerChoice = onPlayerChoice;
        this.playerButtons = [];
        this.cpuButtons = [];
        this.onlineRivalDisplay = null;
        this.isOnline = false;
    }

    create(width, height, footerTop, isPlayerRight, isOnline = false) {
        const choices = ['ROCK', 'PAPER', 'SCISSORS'];
        const emojis = ['✊', '✋', '✌️'];
        const startY = footerTop || LAYOUT.getGridBottom(height);
        const playerX = LAYOUT.getColumnX(width, isPlayerRight);
        const cpuX = LAYOUT.getColumnX(width, !isPlayerRight);
        this.isOnline = isOnline;
        this.onlineRivalDisplay = null;

        if (isOnline) {
            const rowY = LAYOUT.getOnlineChoiceRowY(height);
            choices.forEach((name, index) => {
                this.playerButtons[index] = this.createButton(
                    this.getOnlineChoiceX(playerX, index),
                    rowY,
                    name,
                    emojis[index],
                    true,
                    index
                );
            });
            this.onlineRivalDisplay = createEmojiDisplay(
                this.scene,
                LAYOUT.getOnlinePanelX(width, !isPlayerRight),
                LAYOUT.getOnlineDisplayY(startY),
                {
                    placeholder: '?',
                    strokeColor: CONFIG.THEME.secondary,
                    textColor: CONFIG.THEME.secondaryStr,
                }
            );
        } else {
            choices.forEach((name, index) => {
                const y = startY + LAYOUT.BUTTONS.START_OFFSET + index * LAYOUT.BUTTONS.SPACING;
                this.playerButtons[index] = this.createButton(
                    playerX,
                    y,
                    name,
                    emojis[index],
                    true,
                    index
                );
                this.cpuButtons[index] = this.createButton(
                    cpuX,
                    y,
                    name,
                    emojis[index],
                    false,
                    index
                );
            });
        }

        return {
            playerButtons: this.playerButtons,
            cpuButtons: this.cpuButtons,
            onlineRivalDisplay: this.onlineRivalDisplay,
        };
    }

    /** X of each button in the online horizontal row (rock on the left, scissors on the right). */
    getOnlineChoiceX(columnX, index) {
        return columnX + (index - 1) * LAYOUT.ONLINE.CHOICE_SPACING;
    }

    showOnlineRivalChoice(choiceIndex) {
        if (!this.onlineRivalDisplay) return;
        const emojis = ['✊', '✋', '✌️'];
        const [background, icon] = this.onlineRivalDisplay.list || [];

        const hasValidChoice = choiceIndex >= 0 && choiceIndex < emojis.length;
        if (background) {
            background.setFillStyle(CONFIG.THEME.secondary, 0.35);
            paintDisplayBorder(this.onlineRivalDisplay, CONFIG.THEME.primary);
        }
        if (icon) {
            icon.setText(hasValidChoice ? emojis[choiceIndex] : '❌');
        }

        this.scene.tweens.add({
            targets: this.onlineRivalDisplay,
            scale: 1.12,
            duration: 150,
            yoyo: true,
            ease: 'Back.easeOut',
        });
    }

    resetOnlineRivalDisplay() {
        if (!this.onlineRivalDisplay) return;
        const [background, icon] = this.onlineRivalDisplay.list || [];
        if (background) {
            background.setFillStyle(0x000000, 0.45);
            paintDisplayBorder(this.onlineRivalDisplay, CONFIG.THEME.secondary);
        }
        if (icon) {
            icon.setText('?');
            icon.setFill(CONFIG.THEME.secondaryStr);
        }
    }

    createButton(x, y, name, emoji, isPlayer, index) {
        const container = this.scene.add.container(x, y).setDepth(500);
        // 16-bit ring; without WebGL, the flat circle with a border
        const ring = addPixelImage(
            this.scene,
            PIXEL_SKIN.RING,
            0,
            0,
            RING_PIXEL,
            CONFIG.THEME.primary
        );
        const radius = ring ? RING_HOLE_RADIUS : FLAT_RADIUS;
        const background = this.scene.add.circle(0, 0, radius, 0x000000, 0.1);
        if (!ring) background.setStrokeStyle(CONFIG.UI.BORDER_WIDTH, CONFIG.THEME.primary);
        const emojiText = this.scene.add
            .text(0, 0, emoji, { fontSize: CONFIG.FONTS.SIZES.EMOJI, padding: { x: 10, y: 10 } })
            .setOrigin(0.5);
        const label = this.scene.add
            .text(0, 50, t(`CHOICE_${name}`), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: CONFIG.FONTS.SIZES.SMALL,
                fill: CONFIG.THEME.primaryStr,
            })
            .setOrigin(0.5);
        container.add([ring, background, emojiText, label].filter(Boolean));
        // Access by name (the list order changes if there is a ring)
        Object.assign(container, { ring, bg: background, label });
        if (isPlayer) {
            // With a ring, the fill is only the hole: the touch area covers the whole button
            background.setInteractive(
                ring
                    ? {
                          hitArea: new Phaser.Geom.Circle(radius, radius, FLAT_RADIUS),
                          hitAreaCallback: Phaser.Geom.Circle.Contains,
                          useHandCursor: true,
                      }
                    : { useHandCursor: true }
            );
            background.on('pointerdown', () => this.onPlayerChoice(index));
        }
        return container;
    }

    move(isPlayerRight, width) {
        const playerX = LAYOUT.getColumnX(width, isPlayerRight);
        const cpuX = LAYOUT.getColumnX(width, !isPlayerRight);
        this.playerButtons.forEach((button, index) => {
            if (button)
                this.scene.tweens.add({
                    targets: button,
                    x: this.isOnline ? this.getOnlineChoiceX(playerX, index) : playerX,
                    duration: 400,
                    ease: 'Back.easeOut',
                });
        });
        this.cpuButtons.forEach((button) => {
            if (button)
                this.scene.tweens.add({
                    targets: button,
                    x: cpuX,
                    duration: 400,
                    ease: 'Back.easeOut',
                });
        });
        if (this.onlineRivalDisplay) {
            this.scene.tweens.add({
                targets: this.onlineRivalDisplay,
                x: LAYOUT.getOnlinePanelX(width, !isPlayerRight),
                duration: 400,
                ease: 'Back.easeOut',
            });
        }
    }

    resetColors() {
        [this.playerButtons, this.cpuButtons].forEach((buttons) => {
            buttons.forEach((button) => {
                if (!button) return;
                const background = button.bg;
                const label = button.label;
                if (background) background.setFillStyle(0x000000, 0.1);
                if (label) label.setFill(CONFIG.THEME.primaryStr);
            });
        });
        this.resetOnlineRivalDisplay();
    }

    applyTheme() {
        const paint = (button, color) => {
            if (button?.ring) button.ring.setTint(color);
            else button?.bg?.setStrokeStyle(CONFIG.UI.BORDER_WIDTH, color);
        };
        this.playerButtons.forEach((button) => paint(button, CONFIG.THEME.primary));
        this.cpuButtons.forEach((button) => paint(button, CONFIG.THEME.secondary));
        if (this.onlineRivalDisplay) {
            const [, icon] = this.onlineRivalDisplay.list || [];
            paintDisplayBorder(this.onlineRivalDisplay, CONFIG.THEME.secondary);
            icon?.setFill?.(CONFIG.THEME.secondaryStr);
        }
    }
}
