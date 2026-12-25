import { ROUND_PULSES, DECISIVE_CRUISE, voyageAfterRound } from './VoyageReactions.js';

describe('voyageAfterRound', () => {
    test('speeds up after a won round and is pushed back after a lost one', () => {
        expect(voyageAfterRound('WIN', 3, 2).pulse).toBe(ROUND_PULSES.WIN);
        expect(voyageAfterRound('LOSE', 2, 3).pulse).toBe(ROUND_PULSES.LOSE);
        expect(ROUND_PULSES.WIN.peak).toBeGreaterThan(1);
        expect(ROUND_PULSES.LOSE.peak).toBeLessThan(0);
    });

    test('a draw does not change the speed', () => {
        expect(voyageAfterRound('DRAW', 3, 3)).toEqual({ pulse: null, cruise: 1 });
    });

    test('travels faster while the next round can decide the match', () => {
        expect(voyageAfterRound('WIN', 3, 1).cruise).toBe(DECISIVE_CRUISE);
        expect(voyageAfterRound('LOSE', 1, 2).cruise).toBe(DECISIVE_CRUISE);
        expect(voyageAfterRound('WIN', 3, 2).cruise).toBe(1);
    });

    test('back to normal speed once someone has no lives left', () => {
        expect(voyageAfterRound('WIN', 2, 0).cruise).toBe(1);
    });
});
