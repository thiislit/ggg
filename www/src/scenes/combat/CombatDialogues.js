import { CONFIG } from '../../data/config.js';
import { LAYOUT } from '../../data/Layout.js';
import { DIALOGUES } from '../../managers/DialogueManager.js';
import { DialogueBox } from '../../ui/components/DialogueBox.js';
import { t, tList } from '../../managers/I18n.js';
import { fighterColumns } from './CombatLayout.js';

/** Distance below the avatar center where the speech bubble appears. */
const BUBBLE_OFFSET_Y = 160;

/**
 * Speech bubbles of the combat (CPU taunts on intro, win, lose and draw).
 * Generic lines are dealt from a shuffled deck so they don't repeat until
 * all of them were used; opponents with their own lines always use those.
 * The bubbles live in `scene.activeBubbles` (OnlineVersusController adds its notices there too).
 */
export class CombatDialogues {
    /** @param {any} scene GameScene */
    constructor(scene) {
        this.scene = scene;
        /** Remaining lines per speaker and type (kept between matches). */
        this.decks = { P1: {}, CPU: {} };
    }

    /**
     * Next line for a speaker.
     * @param {'P1' | 'CPU'} speaker
     * @param {string} type INTRO | WIN | LOSE | DRAW
     */
    phrase(speaker, type) {
        const enemy = this.scene.currentOpponent;
        if (speaker === 'CPU' && enemy?.dialogues?.[type.toLowerCase()]) {
            // The rival's own line, translated if it exists (OPP_ZORG_INTRO...)
            const key = `OPP_${enemy.name}_${type}`;
            const translated = t(key);
            return translated === key ? enemy.dialogues[type.toLowerCase()] : translated;
        }

        const deck = this.decks[speaker];
        if (!deck[type] || deck[type].length === 0) {
            const lines = tList(`${speaker}_${type}`);
            deck[type] = Phaser.Utils.Array.Shuffle([
                ...(lines.length ? lines : DIALOGUES[speaker][type]),
            ]);
        }
        return deck[type].pop();
    }

    /**
     * Shows a speech bubble under the speaker's avatar.
     * @param {boolean} isP1 true = the player, false = the CPU
     * @param {string} type INTRO | WIN | LOSE | DRAW
     */
    show(isP1, type) {
        const scene = this.scene;
        // In Online Versus the rival is a person: they communicate with emojis, not CPU lines
        if (scene.isOnline && !isP1) return;

        const { width, height } = scene.scale;
        const { p1X, p2X } = fighterColumns(width, scene.isPlayerRight);
        const bubble = new DialogueBox(
            scene,
            isP1 ? p1X : p2X,
            LAYOUT.getAvatarY(height) + BUBBLE_OFFSET_Y,
            this.phrase(isP1 ? 'P1' : 'CPU', type),
            isP1 ? CONFIG.COLORS.P1_BLUE : CONFIG.COLORS.CPU_RED
        );
        if (!scene.activeBubbles) scene.activeBubbles = [];
        scene.activeBubbles.push(bubble);
    }

    /** Removes every bubble on screen (before a new round). */
    clear() {
        (this.scene.activeBubbles || []).forEach((bubble) => bubble?.destroy?.());
        this.scene.activeBubbles = [];
    }
}
