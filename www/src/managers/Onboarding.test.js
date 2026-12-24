jest.mock('./Storage.js', () => {
    const data = {};
    return {
        Storage: {
            data,
            get: jest.fn(async (key, fallback) => (key in data ? data[key] : fallback)),
            set: jest.fn(async (key, value) => {
                data[key] = value;
            }),
        },
    };
});

const { Storage } = require('./Storage.js');
const { Onboarding, TIPS, compareVersions, whatsNewSince } = require('./Onboarding.js');

const ENTRIES = [
    { version: '1.3.0', items: ['C'] },
    { version: '1.2.0', items: ['B'] },
    { version: '1.1.0', items: ['A'] },
];

beforeEach(() => {
    Object.keys(Storage.data).forEach((key) => delete Storage.data[key]);
});

describe('versions', () => {
    it('compares versions numerically', () => {
        expect(compareVersions('1.10.0', '1.2.0')).toBeGreaterThan(0);
        expect(compareVersions('1.2.0', '1.2.0')).toBe(0);
        expect(compareVersions('1.1.9', '1.2')).toBeLessThan(0);
    });

    it('lists only the news between the previous and the current version', () => {
        expect(whatsNewSince('1.1.0', '1.3.0', ENTRIES).map((e) => e.version)).toEqual([
            '1.3.0',
            '1.2.0',
        ]);
        expect(whatsNewSince('1.2.0', '1.2.0', ENTRIES)).toEqual([]);
        expect(whatsNewSince(null, '1.2.0', ENTRIES).map((e) => e.version)).toEqual([
            '1.2.0',
            '1.1.0',
        ]);
    });
});

describe('Onboarding', () => {
    it('shows each tip once and remembers it', async () => {
        await Onboarding.init();
        expect(Onboarding.shouldShowTip(TIPS.MATCH_VOICE)).toBe(true);
        await Onboarding.markTipSeen(TIPS.MATCH_VOICE);
        await Onboarding.init(); // like reopening the game
        expect(Onboarding.shouldShowTip(TIPS.MATCH_VOICE)).toBe(false);
        expect(Onboarding.shouldShowTip(TIPS.LOBBY_SHARE)).toBe(true);
    });

    it("does not show WHAT'S NEW to brand-new players", async () => {
        await Onboarding.init();
        expect(await Onboarding.takeWhatsNew('1.2.0', false)).toEqual([]);
    });

    it("shows WHAT'S NEW once to players who update", async () => {
        await Onboarding.init();
        const news = await Onboarding.takeWhatsNew('1.2.0', true);
        expect(news.length).toBeGreaterThan(0);
        await Onboarding.init();
        expect(await Onboarding.takeWhatsNew('1.2.0', true)).toEqual([]);
    });

    it('remembers at startup whether the player had played before', async () => {
        await Onboarding.init({ returningPlayer: true });
        expect(Onboarding.returningAtLaunch).toBe(true);
        await Onboarding.init(); // first launch: the intro has not been seen yet
        expect(Onboarding.returningAtLaunch).toBe(false);
    });
});
