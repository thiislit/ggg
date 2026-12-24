import { setupOfflineMatch, CAMPAIGN_BACKGROUNDS } from './MatchSetup.js';
import { OPPONENTS } from '../data/Opponents.js';

/** Random source that returns the given values in order. */
const sequence = (...values) => jest.fn(() => values.shift());

describe('setupOfflineMatch', () => {
    it('Story mode always fights Zorg with the level settings', () => {
        const level = { difficulty: 'HARD', name: 'ZORG BASE', bg: 'campaign_hard' };
        const setup = setupOfflineMatch({
            campaignLevel: level,
            difficulty: 'EASY',
            storyCompleted: false,
        });

        expect(setup).toEqual({
            enemy: OPPONENTS.ZORG,
            difficulty: 'HARD',
            cpuName: 'ZORG BASE',
            cpuHealth: 3,
            background: 'campaign_hard',
        });
    });

    it('Quick Play picks a random opponent and keeps the chosen difficulty', () => {
        const setup = setupOfflineMatch({
            difficulty: 'MEDIUM',
            storyCompleted: false,
            randomInt: sequence(1),
        });
        const enemy = OPPONENTS.QUICK_PLAY_POOL[1];

        expect(setup).toEqual({
            enemy,
            difficulty: 'MEDIUM',
            cpuName: enemy.name,
            cpuHealth: enemy.stats.health,
            background: null, // plain space until the story is completed
        });
    });

    it('Zorg and the campaign sceneries join Quick Play after the story', () => {
        const randomInt = sequence(OPPONENTS.QUICK_PLAY_POOL.length, 70, 2);
        const setup = setupOfflineMatch({ difficulty: 'EASY', storyCompleted: true, randomInt });

        expect(setup.enemy).toBe(OPPONENTS.ZORG); // the last slot of the pool
        expect(setup.background).toBe(CAMPAIGN_BACKGROUNDS[2]);
    });

    it('30% of the time Quick Play keeps the plain space after the story', () => {
        const setup = setupOfflineMatch({
            difficulty: 'EASY',
            storyCompleted: true,
            randomInt: sequence(0, 71),
        });
        expect(setup.background).toBeNull();
    });
});
