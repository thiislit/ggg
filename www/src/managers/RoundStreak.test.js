const { RoundStreak, streakTier } = require('./RoundStreak.js');

beforeEach(() => RoundStreak.reset());

describe('RoundStreak', () => {
    it('counts wins, ignores draws and breaks on a loss', () => {
        expect(RoundStreak.record('WIN')).toEqual({ value: 1, broken: 0 });
        expect(RoundStreak.record('DRAW')).toEqual({ value: 1, broken: 0 });
        expect(RoundStreak.record('WIN')).toEqual({ value: 2, broken: 0 });
        expect(RoundStreak.record('LOSE')).toEqual({ value: 0, broken: 2 });
        expect(RoundStreak.record('LOSE')).toEqual({ value: 0, broken: 0 });
    });

    it('shows from 2 wins, hotter at 3 and 5', () => {
        expect([0, 1, 2, 3, 4, 5, 9].map(streakTier)).toEqual([0, 0, 1, 2, 2, 3, 3]);
    });
});
