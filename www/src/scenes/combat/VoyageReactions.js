import { pulseVoyage, setCruise } from '../../ui/components/SpaceParallax.js';
import { playSynth } from '../../managers/SynthSound.js';

/**
 * The space outside the window reacts to the match: the ship speeds up when you win a
 * round, is pushed back by the hit when you lose one (space runs backward for a moment), travels faster while a round can decide the match,
 * and makes a small jump when you win. All of it is skipped with LESS MOTION.
 */

/** Short speed changes per round result (peak = speed multiplier at the middle). */
export const ROUND_PULSES = Object.freeze({
    WIN: Object.freeze({ peak: 6, ms: 2000 }),
    LOSE: Object.freeze({ peak: -2.5, ms: 1800 }),
});
/** Speed while the next round can end the match. */
export const DECISIVE_CRUISE = 2.5;
/** The engine sound starts this long after the clash (ms). */
export const SOUND_DELAY_MS = 140;
/** Small jump when the player wins the match. */
export const VICTORY_PULSE = Object.freeze({ peak: 14, ms: 2600 });

/**
 * What the voyage does after a round.
 * @param {string} result 'WIN' | 'LOSE' | 'DRAW' (from the player's side)
 * @param {number} playerHealth lives left after the round
 * @param {number} rivalHealth lives left after the round
 * @returns {{ pulse: { peak: number, ms: number } | null, cruise: number }}
 */
export function voyageAfterRound(result, playerHealth, rivalHealth) {
    const bothAlive = playerHealth > 0 && rivalHealth > 0;
    const decisive = bothAlive && (playerHealth === 1 || rivalHealth === 1);
    return { pulse: ROUND_PULSES[result] ?? null, cruise: decisive ? DECISIVE_CRUISE : 1 };
}

/**
 * Applies the round reaction to the shared voyage, with its sound (engine boost or thud).
 * @param {string} result
 * @param {number} playerHealth
 * @param {number} rivalHealth
 * @param {Phaser.Scene} [scene] to play the sound
 */
export function reactToRound(result, playerHealth, rivalHealth, scene) {
    const { pulse, cruise } = voyageAfterRound(result, playerHealth, rivalHealth);
    setCruise(cruise);
    if (pulse && pulseVoyage(pulse.peak, pulse.ms) && scene) {
        // A moment after the clash, so it does not land on top of the heart sound
        const sound = result === 'WIN' ? 'boost' : 'pushBack';
        scene.time.delayedCall(SOUND_DELAY_MS, () => playSynth(scene, sound));
    }
}

/** End of the match: back to normal speed, with a small jump if the player won. */
export function reactToMatchEnd(isPlayerWin) {
    setCruise(1);
    if (isPlayerWin) pulseVoyage(VICTORY_PULSE.peak, VICTORY_PULSE.ms);
}
