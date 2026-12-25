import {
    OpponentAI,
    STYLES,
    ROCK,
    PAPER,
    SCISSORS,
    beats,
    styleMove,
    predictPlayer,
    HABITS,
} from './OpponentAI.js';

// ------------------------------------------------------------------ helpers

/** Seeded random numbers (the same every run). */
function seededRandom(seed = 1) {
    let s = seed;
    return () => {
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Result from the player's point of view. */
const resultOf = (player, cpu) =>
    player === cpu ? 'DRAW' : beats(cpu) === player ? 'WIN' : 'LOSE';

/** Builds a history from [player, cpu] pairs. */
const roundsOf = (pairs) =>
    pairs.map(([player, cpu]) => ({ player, cpu, result: resultOf(player, cpu) }));

const lastOf = (list) => list[list.length - 1];
const anyMove = (rand) => Math.floor(rand() * 3);

/** Simulated players with typical human habits (with some noise). */
const HUMANS = {
    repeater: (h, rand) => (h.length && rand() < 0.7 ? lastOf(h).player : anyMove(rand)),
    cycler: (h, rand) => (h.length && rand() < 0.75 ? beats(lastOf(h).player) : anyMove(rand)),
    winStayLoseShift: (h, rand) => {
        const last = lastOf(h);
        if (!last || rand() < 0.25) return anyMove(rand);
        if (last.result === 'WIN') return last.player;
        if (last.result === 'LOSE') return beats(last.cpu);
        return beats(last.player);
    },
    rockLover: (h, rand) => (rand() < 0.5 ? ROCK : anyMove(rand)),
};
const randomPlayer = (h, rand) => anyMove(rand);

/** A player who has figured out each personality. */
const EXPLOITS = {
    [STYLES.BRUTE]: () => PAPER,
    [STYLES.SCISSORS_FAN]: () => ROCK,
    // It will copy my last move: beat my own last move
    [STYLES.MIRROR]: (h) => (h.length ? beats(lastOf(h).player) : ROCK),
    // It will beat my last move: beat that
    [STYLES.HUNTER]: (h) => (h.length ? beats(beats(lastOf(h).player)) : ROCK),
    // It will play the next one in the cycle: beat that
    [STYLES.CYCLE]: (h) => (h.length ? beats(beats(lastOf(h).cpu)) : PAPER),
    // It keeps its move unless it lost
    [STYLES.STUBBORN]: (h) => {
        const last = lastOf(h);
        if (!last) return ROCK;
        return last.result === 'WIN' ? beats(beats(last.cpu)) : beats(last.cpu);
    },
};

/** CPU share of the decided rounds over many short matches. */
function cpuRate({ difficulty, style, player, matches = 300, rounds = 6, seed = 7 }) {
    const rand = seededRandom(seed);
    let cpu = 0;
    let human = 0;
    for (let m = 0; m < matches; m++) {
        const history = [];
        for (let r = 0; r < rounds; r++) {
            const cpuMove = OpponentAI.getChoice(difficulty, history, style, rand);
            const playerMove = player(history, rand);
            const result = resultOf(playerMove, cpuMove);
            history.push({ player: playerMove, cpu: cpuMove, result });
            if (result === 'LOSE') cpu++;
            else if (result === 'WIN') human++;
        }
    }
    return cpu / Math.max(1, cpu + human);
}

const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'];
const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;

// ------------------------------------------------------------------ basics

describe('beats', () => {
    test('paper beats rock, scissors beat paper, rock beats scissors', () => {
        expect(beats(ROCK)).toBe(PAPER);
        expect(beats(PAPER)).toBe(SCISSORS);
        expect(beats(SCISSORS)).toBe(ROCK);
    });
});

describe('styleMove', () => {
    const history = roundsOf([[ROCK, SCISSORS]]); // player won with rock

    test('fans always play their favorite move', () => {
        expect(styleMove(STYLES.BRUTE, [])).toBe(ROCK);
        expect(styleMove(STYLES.SCISSORS_FAN, history)).toBe(SCISSORS);
    });

    test('MIRROR copies and HUNTER beats the last move', () => {
        expect(styleMove(STYLES.MIRROR, history)).toBe(ROCK);
        expect(styleMove(STYLES.HUNTER, history)).toBe(PAPER);
    });

    test('MIRROR and HUNTER skip rounds where the player ran out of time', () => {
        const withTimeout = [...history, { player: -1, cpu: PAPER, result: 'LOSE' }];
        expect(styleMove(STYLES.MIRROR, withTimeout)).toBe(ROCK);
        expect(styleMove(STYLES.HUNTER, withTimeout)).toBe(PAPER);
    });

    test('CYCLE starts with rock and goes to the next one', () => {
        expect(styleMove(STYLES.CYCLE, [])).toBe(ROCK);
        expect(styleMove(STYLES.CYCLE, history)).toBe(ROCK); // after scissors
    });

    test('STUBBORN keeps its move until it loses', () => {
        expect(styleMove(STYLES.STUBBORN, roundsOf([[ROCK, PAPER]]))).toBe(PAPER); // won
        expect(styleMove(STYLES.STUBBORN, roundsOf([[ROCK, ROCK]]))).toBe(ROCK); // draw
        expect(styleMove(STYLES.STUBBORN, history)).toBe(ROCK); // lost with scissors
    });

    test('styles without enough information have no opinion', () => {
        expect(styleMove(STYLES.MIRROR, [])).toBeNull();
        expect(styleMove(STYLES.STUBBORN, [])).toBeNull();
        expect(styleMove(STYLES.READER, [])).toBeNull();
        expect(styleMove(STYLES.RANDOM, history)).toBeNull();
    });
});

describe('predictPlayer (the habit reader)', () => {
    test('needs at least two rounds', () => {
        expect(predictPlayer([])).toBeNull();
        expect(predictPlayer(roundsOf([[ROCK, ROCK]]))).toBeNull();
    });

    test('spots a player who repeats', () => {
        const h = roundsOf([
            [PAPER, ROCK],
            [PAPER, SCISSORS],
            [PAPER, PAPER],
            [PAPER, ROCK],
        ]);
        expect(predictPlayer(h)).toBe(PAPER);
    });

    test('spots a player who cycles', () => {
        const h = roundsOf([
            [ROCK, ROCK],
            [PAPER, ROCK],
            [SCISSORS, ROCK],
            [ROCK, ROCK],
        ]);
        expect(predictPlayer(h)).toBe(PAPER);
    });

    test('every habit answers a move or null', () => {
        const h = roundsOf([
            [ROCK, PAPER],
            [SCISSORS, SCISSORS],
        ]);
        Object.values(HABITS).forEach((habit) => {
            const guess = habit(h);
            expect(guess === null || [ROCK, PAPER, SCISSORS].includes(guess)).toBe(true);
        });
    });
});

describe('OpponentAI.getChoice', () => {
    test('always returns a valid move, for any style and difficulty', () => {
        const rand = seededRandom(3);
        const history = roundsOf([
            [ROCK, PAPER],
            [-1, ROCK],
            [SCISSORS, SCISSORS],
        ]);
        for (const style of [...Object.values(STYLES), undefined, 'UNKNOWN']) {
            for (const difficulty of [...DIFFICULTIES, undefined]) {
                for (let i = 0; i < 20; i++) {
                    const move = OpponentAI.getChoice(difficulty, history, style, rand);
                    expect([ROCK, PAPER, SCISSORS]).toContain(move);
                }
            }
        }
    });

    test('follows its style more often on higher difficulties', () => {
        const share = (difficulty) => {
            const rand = seededRandom(11);
            let rocks = 0;
            for (let i = 0; i < 2000; i++) {
                if (OpponentAI.getChoice(difficulty, [], STYLES.BRUTE, rand) === ROCK) rocks++;
            }
            return rocks / 2000;
        };
        expect(share('EASY')).toBeGreaterThan(0.5);
        expect(share('MEDIUM')).toBeGreaterThan(share('EASY'));
    });
});

// ------------------------------------------------------------------ balance (simulated matches)

describe('balance', () => {
    test('nobody can beat a player who plays at random', () => {
        for (const style of Object.values(STYLES)) {
            for (const difficulty of DIFFICULTIES) {
                const rate = cpuRate({ difficulty, style, player: randomPlayer });
                expect(rate).toBeGreaterThan(0.4);
                expect(rate).toBeLessThan(0.6);
            }
        }
    });

    test('every personality can be beaten once you figure it out, even on HARD', () => {
        for (const [style, exploit] of Object.entries(EXPLOITS)) {
            expect(cpuRate({ difficulty: 'HARD', style, player: exploit })).toBeLessThan(0.4);
        }
    });

    test('higher difficulties win more against typical human habits', () => {
        const styles = Object.values(STYLES);
        const meanRate = (difficulty) =>
            average(
                styles.flatMap((style) =>
                    Object.values(HUMANS).map((player) => cpuRate({ difficulty, style, player }))
                )
            );
        const [easy, medium, hard] = DIFFICULTIES.map(meanRate);
        expect(easy).toBeLessThan(medium);
        expect(medium).toBeLessThan(hard);
    });

    test('the reader (ZORG, JOHN) catches human habits, more on HARD', () => {
        for (const player of Object.values(HUMANS)) {
            const easy = cpuRate({ difficulty: 'EASY', style: STYLES.READER, player });
            const hard = cpuRate({ difficulty: 'HARD', style: STYLES.READER, player });
            expect(hard).toBeGreaterThan(0.55);
            expect(hard).toBeGreaterThan(easy);
        }
    });

    test('HARD is tough but never crushing against human habits', () => {
        for (const style of Object.values(STYLES)) {
            for (const player of Object.values(HUMANS)) {
                expect(cpuRate({ difficulty: 'HARD', style, player })).toBeLessThan(0.85);
            }
        }
    });
});
