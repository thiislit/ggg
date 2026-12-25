import { recordMatchEnd } from './MatchEnd.js';

/** Fake managers: Story active or not, and a spy for everything that gets saved. */
function deps({ story = false, winResult = null } = {}) {
    return {
        campaign: {
            isActive: () => story,
            registerWin: jest.fn(async () => winResult),
            registerLoss: jest.fn(() => ({ status: 'RETRY_LEVEL' })),
        },
        data: {
            registerQuickPlayWin: jest.fn(async () => ({ streak: 4, isNewRecord: true })),
            registerQuickPlayLoss: jest.fn(async () => {}),
        },
        stats: { recordMatch: jest.fn(), check: jest.fn() },
    };
}

const match = (extra) => ({
    isPlayerWin: true,
    isOnline: false,
    isRealOnline: false,
    playerHealth: 3,
    ...extra,
});

describe('recordMatchEnd', () => {
    it('passes the CPU rival on, for its record in RIVAL FILES', async () => {
        const d = deps();
        await recordMatchEnd(match({ opponent: 'MATEO' }), d);
        expect(d.stats.recordMatch).toHaveBeenCalledWith(
            expect.objectContaining({ mode: 'quick', opponent: 'MATEO' })
        );
    });

    it('Quick Play win: counts the streak and records a flawless quick match', async () => {
        const d = deps();
        const result = await recordMatchEnd(match(), d);

        expect(result).toEqual({ campaignStatus: null, streak: 4, isNewRecord: true });
        expect(d.stats.recordMatch).toHaveBeenCalledWith({
            mode: 'quick',
            isWin: true,
            flawless: true,
        });
        expect(d.stats.check).toHaveBeenCalled();
    });

    it('Quick Play loss resets the streak', async () => {
        const d = deps();
        const result = await recordMatchEnd(match({ isPlayerWin: false, playerHealth: 0 }), d);

        expect(d.data.registerQuickPlayLoss).toHaveBeenCalled();
        expect(result.streak).toBe(0);
        expect(d.stats.recordMatch).toHaveBeenCalledWith(
            expect.objectContaining({ isWin: false, flawless: false })
        );
    });

    it('Story waits for the level-up result (the epilogue depends on it)', async () => {
        const d = deps({ story: true, winResult: { status: 'CAMPAIGN_COMPLETE' } });
        const result = await recordMatchEnd(match({ playerHealth: 1 }), d);

        expect(result.campaignStatus).toBe('CAMPAIGN_COMPLETE');
        expect(d.data.registerQuickPlayWin).not.toHaveBeenCalled(); // no streak in Story
        expect(d.stats.recordMatch).toHaveBeenCalledWith({
            mode: 'story',
            isWin: true,
            flawless: false,
        });
    });

    it('Story loss asks to retry the level', async () => {
        const d = deps({ story: true });
        const result = await recordMatchEnd(match({ isPlayerWin: false }), d);
        expect(result.campaignStatus).toBe('RETRY_LEVEL');
    });

    it('online matches never touch the Quick Play streak', async () => {
        const d = deps();
        await recordMatchEnd(match({ isOnline: true, isRealOnline: true }), d);

        expect(d.data.registerQuickPlayWin).not.toHaveBeenCalled();
        expect(d.stats.recordMatch).toHaveBeenCalledWith(
            expect.objectContaining({ mode: 'online' })
        );
    });

    it('online PRACTICE counts as a quick match in the stats but keeps the streak', async () => {
        const d = deps();
        await recordMatchEnd(match({ isOnline: true, isRealOnline: false }), d);

        expect(d.data.registerQuickPlayWin).not.toHaveBeenCalled();
        expect(d.stats.recordMatch).toHaveBeenCalledWith(
            expect.objectContaining({ mode: 'quick' })
        );
    });
});
