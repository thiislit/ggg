/**
 * How the CPU picks its move.
 *
 * Every opponent has a personality (style) that a player can discover and exploit:
 * ECHO copies your last move, OCTAVIUS loves rock, RAPTOR hunts your last move...
 * The difficulty decides how often the opponent sticks to its style, and on HARD it also
 * reads your habits (the "reader": repeating, switching after losing, cycling, favorites).
 * Whatever is left is pure chance, so no opponent is 100% predictable.
 *
 * The CPU decides before the player chooses (GameScene asks at the start of the
 * countdown), so it never sees the player's current move.
 *
 * Moves: 0 = rock, 1 = paper, 2 = scissors.
 */

/**
 * One played round, from the player's point of view.
 * @typedef {{ player: number, cpu: number, result: string }} Round
 * player/cpu: 0–2 (-1 = ran out of time) · result: 'WIN' | 'LOSE' | 'DRAW'
 */

export const ROCK = 0;
export const PAPER = 1;
export const SCISSORS = 2;

/** The move that beats `move` (paper beats rock, scissors beat paper, rock beats scissors). */
export const beats = (move) => (move + 1) % 3;

/** Personalities. Each opponent in data/Opponents.js names one in `style`. */
export const STYLES = Object.freeze({
    RANDOM: 'RANDOM', // no plan at all
    BRUTE: 'BRUTE', // loves rock
    SCISSORS_FAN: 'SCISSORS_FAN', // loves scissors
    MIRROR: 'MIRROR', // copies your last move
    HUNTER: 'HUNTER', // plays what beats your last move
    CYCLE: 'CYCLE', // rock → paper → scissors → rock...
    STUBBORN: 'STUBBORN', // keeps its move until it loses, then moves on to the next one
    READER: 'READER', // reads your habits (the smartest)
});

/**
 * Share of rounds in which the opponent follows its style, uses the reader, or plays at
 * random (the rest). For READER opponents both shares go to the reader.
 */
export const DIFFICULTY_MIX = Object.freeze({
    EASY: Object.freeze({ style: 0.45, reader: 0 }),
    MEDIUM: Object.freeze({ style: 0.65, reader: 0.1 }),
    HARD: Object.freeze({ style: 0.6, reader: 0.3 }),
});

/** Last element of a list (undefined if empty). */
const lastOf = (list) => list[list.length - 1];

/** Rounds in which the player actually chose (timeouts tell nothing about habits). */
const playedRounds = (history) => history.filter((round) => round.player >= 0);

/** Most used move, or null if there is no single favorite. */
function favorite(moves) {
    const counts = [0, 0, 0];
    moves.forEach((move) => counts[move]++);
    const max = Math.max(...counts);
    if (max === 0 || counts.filter((c) => c === max).length > 1) return null;
    return counts.indexOf(max);
}

/**
 * Ways a person tends to play. Each one guesses the player's NEXT move from the rounds
 * played so far, or returns null when it has nothing to say.
 * @type {Record<string, (rounds: Round[]) => number | null>}
 */
export const HABITS = {
    /** Plays their favorite move. */
    favorite: (rounds) => favorite(rounds.map((r) => r.player)),
    /** Plays the same again. */
    repeat: (rounds) => lastOf(rounds)?.player ?? null,
    /** Keeps a winning move; after losing, switches to what would have beaten the CPU. */
    winStayLoseShift: (rounds) => {
        const last = lastOf(rounds);
        if (!last || last.result === 'DRAW') return null;
        return last.result === 'WIN' ? last.player : beats(last.cpu);
    },
    /** Goes rock → paper → scissors. */
    cycleUp: (rounds) => {
        const last = lastOf(rounds);
        return last ? beats(last.player) : null;
    },
    /** Goes rock → scissors → paper. */
    cycleDown: (rounds) => {
        const last = lastOf(rounds);
        return last ? (last.player + 2) % 3 : null;
    },
    /** After a given move, usually plays the same next one (learned in this match). */
    sequence: (rounds) => {
        const last = lastOf(rounds);
        if (!last) return null;
        const next = [];
        for (let i = 1; i < rounds.length; i++) {
            if (rounds[i - 1].player === last.player) next.push(rounds[i].player);
        }
        return favorite(next);
    },
};

/** How much older rounds count when scoring a habit (recent ones matter more). */
const HABIT_MEMORY = 0.8;

/**
 * Guesses the player's next move: replays the match and keeps the habit that would have
 * guessed best so far. Null if no habit has been right more than wrong.
 * @param {Round[]} history
 * @returns {number | null}
 */
export function predictPlayer(history) {
    const rounds = playedRounds(history);
    if (rounds.length < 2) return null;
    let best = null;
    let bestScore = 0;
    for (const guess of Object.values(HABITS)) {
        let score = 0;
        for (let i = 1; i < rounds.length; i++) {
            const predicted = guess(rounds.slice(0, i));
            if (predicted === null) continue;
            score = score * HABIT_MEMORY + (predicted === rounds[i].player ? 1 : -0.5);
        }
        if (score > bestScore) {
            const prediction = guess(rounds);
            if (prediction !== null) {
                best = prediction;
                bestScore = score;
            }
        }
    }
    return best;
}

/**
 * The move each style wants to play now, or null if it has no opinion yet.
 * @param {string} style
 * @param {Round[]} history
 * @returns {number | null}
 */
export function styleMove(style, history) {
    const last = lastOf(history);
    const lastPlayed = lastOf(playedRounds(history));
    switch (style) {
        case STYLES.BRUTE:
            return ROCK;
        case STYLES.SCISSORS_FAN:
            return SCISSORS;
        case STYLES.MIRROR:
            return lastPlayed ? lastPlayed.player : null;
        case STYLES.HUNTER:
            return lastPlayed ? beats(lastPlayed.player) : null;
        case STYLES.CYCLE:
            return last ? beats(last.cpu) : ROCK;
        case STYLES.STUBBORN:
            // Keeps its move after winning or drawing; after losing, the next one in the cycle
            if (!last) return null;
            return last.result === 'WIN' ? beats(last.cpu) : last.cpu;
        case STYLES.READER: {
            const guess = predictPlayer(history);
            return guess === null ? null : beats(guess);
        }
        default:
            return null;
    }
}

export class OpponentAI {
    /**
     * The CPU move for the next round.
     * @param {string} difficulty 'EASY' | 'MEDIUM' | 'HARD'
     * @param {Round[]} history rounds already played in this match
     * @param {string} [style] the opponent's personality (STYLES)
     * @param {() => number} [rand] random source (tests)
     * @returns {number} 0, 1 or 2
     */
    static getChoice(difficulty, history = [], style = STYLES.RANDOM, rand = Math.random) {
        const mix = DIFFICULTY_MIX[difficulty] || DIFFICULTY_MIX.MEDIUM;
        const randomMove = () => Math.floor(rand() * 3) % 3;
        const roll = rand();

        const styleShare = style === STYLES.READER ? mix.style + mix.reader : mix.style;
        if (roll < styleShare) return styleMove(style, history) ?? randomMove();

        if (style !== STYLES.READER && roll < styleShare + mix.reader) {
            return styleMove(STYLES.READER, history) ?? randomMove();
        }
        return randomMove();
    }
}
