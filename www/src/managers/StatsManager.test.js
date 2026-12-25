jest.mock('./Storage.js', () => {
    const data = {};
    return {
        Storage: {
            data,
            get: jest.fn(async (key, fallback) => (key in data ? data[key] : fallback)),
            set: jest.fn(async (key, value) => {
                data[key] = JSON.parse(JSON.stringify(value));
            }),
        },
    };
});

const { Storage } = require('./Storage.js');
const {
    StatsManager,
    ACHIEVEMENTS,
    favoriteChoice,
    REVEAL_WINS,
    RIVAL_NAMES,
} = require('./StatsManager.js');

beforeEach(async () => {
    Object.keys(Storage.data).forEach((key) => delete Storage.data[key]);
    await StatsManager.init();
});

describe('StatsManager', () => {
    it('keeps a record against each CPU rival, but not for online matches', () => {
        StatsManager.recordMatch({ mode: 'quick', isWin: true, opponent: 'ECHO' });
        StatsManager.recordMatch({ mode: 'quick', isWin: false, opponent: 'ECHO' });
        StatsManager.recordMatch({ mode: 'story', isWin: true, opponent: 'ZORG' });
        StatsManager.recordMatch({ mode: 'online', isWin: true, opponent: 'PLAYER 2' });
        expect(StatsManager.stats.rivals).toEqual({
            ECHO: { wins: 1, losses: 1 },
            ZORG: { wins: 1, losses: 0 },
        });
        expect(Storage.data.stats.rivals.ECHO).toEqual({ wins: 1, losses: 1 });
    });

    it('announces a rival once, on the win that reveals its personality', () => {
        for (let i = 0; i < REVEAL_WINS + 2; i++) {
            StatsManager.recordMatch({ mode: 'quick', isWin: true, opponent: 'RAPTOR' });
        }
        expect(StatsManager.takeReveals()).toEqual(['RAPTOR']);
        expect(StatsManager.takeReveals()).toEqual([]);
    });

    it('RIVAL FILES achievements: reveal 3, beat everyone, reveal everyone', () => {
        const unlocked = () =>
            ACHIEVEMENTS.filter((a) => StatsManager.isUnlocked(a.id)).map((a) => a.id);
        const beat = (name, times) => {
            for (let i = 0; i < times; i++) {
                StatsManager.recordMatch({ mode: 'quick', isWin: true, opponent: name });
            }
        };
        RIVAL_NAMES.slice(0, 3).forEach((name) => beat(name, REVEAL_WINS));
        StatsManager.check();
        expect(unlocked()).toContain('detective');
        expect(unlocked()).not.toContain('grand-tour');

        RIVAL_NAMES.slice(3).forEach((name) => beat(name, 1));
        StatsManager.check();
        expect(unlocked()).toContain('grand-tour');
        expect(unlocked()).not.toContain('case-closed');

        RIVAL_NAMES.slice(3).forEach((name) => beat(name, REVEAL_WINS - 1));
        StatsManager.check();
        expect(unlocked()).toContain('case-closed');
        expect(RIVAL_NAMES).toHaveLength(8);
    });

    it('old saves without rival records still work', async () => {
        Storage.data.stats = { matches: 5, wins: 2 };
        await StatsManager.init();
        StatsManager.recordMatch({ mode: 'quick', isWin: true, opponent: 'OSCAR' });
        expect(StatsManager.stats.matches).toBe(6);
        expect(StatsManager.stats.rivals.OSCAR).toEqual({ wins: 1, losses: 0 });
    });

    it('counts rounds, moves and wins per move', () => {
        StatsManager.recordRound(0, 'WIN');
        StatsManager.recordRound(0, 'LOSE');
        StatsManager.recordRound(2, 'WIN');
        StatsManager.recordRound(-1, 'LOSE'); // did not choose
        const s = StatsManager.stats;
        expect(s.rounds).toBe(4);
        expect(s.roundWins).toBe(2);
        expect(s.choices).toEqual([2, 0, 1]);
        expect(s.choiceWins).toEqual([1, 0, 1]);
        expect(favoriteChoice(s)).toBe(0);
    });

    it('counts matches by mode', () => {
        StatsManager.recordMatch({ mode: 'online', isWin: true });
        StatsManager.recordMatch({ mode: 'online', isWin: false });
        StatsManager.recordMatch({ mode: 'quick', isWin: true, flawless: true });
        const s = StatsManager.stats;
        expect(s).toMatchObject({
            matches: 3,
            wins: 2,
            onlineMatches: 2,
            onlineWins: 1,
            quickWins: 1,
            flawless: 1,
        });
    });

    it('keeps stats after reopening the game', async () => {
        StatsManager.recordMatch({ mode: 'story', isWin: true });
        await StatsManager.init();
        expect(StatsManager.stats.storyWins).toBe(1);
    });

    it('unlocks achievements once and queues a notice for each', () => {
        StatsManager.recordMatch({ mode: 'online', isWin: true, flawless: true });
        const fresh = StatsManager.check({});
        expect(fresh.map((a) => a.id)).toEqual(['first-win', 'flawless', 'online-win']);
        expect(StatsManager.check({})).toEqual([]); // already there
        expect(StatsManager.takePending()).toHaveLength(3);
        expect(StatsManager.takePending()).toHaveLength(0);
    });

    it('uses DataManager data for streak, story and photo achievements', () => {
        const fresh = StatsManager.check({ bestStreak: 5, storyCompleted: true, hasPhoto: true });
        expect(fresh.map((a) => a.id)).toEqual(['on-fire', 'hero', 'selfie']);
    });

    it('ALL-ROUNDER needs 5 round wins with every move', () => {
        for (let i = 0; i < 5; i++) {
            StatsManager.recordRound(0, 'WIN');
            StatsManager.recordRound(1, 'WIN');
        }
        expect(StatsManager.check({}).some((a) => a.id === 'all-rounder')).toBe(false);
        for (let i = 0; i < 5; i++) StatsManager.recordRound(2, 'WIN');
        expect(StatsManager.check({}).some((a) => a.id === 'all-rounder')).toBe(true);
    });

    it('every achievement has a title, a description and a reachable target', () => {
        ACHIEVEMENTS.forEach((a) => {
            expect(a.title).toMatch(/^[A-Z0-9 -]+$/);
            expect(a.desc.length).toBeGreaterThan(5);
            expect(a.progress(StatsManager.stats, {})[1]).toBeGreaterThan(0);
        });
    });
});
