import { ALL_RIVALS, rivalEntries } from './RivalFiles.js';
import { REVEAL_WINS } from './StatsManager.js';
import { EN } from '../data/i18n/en.js';
import { ES } from '../data/i18n/es.js';

describe('rivalEntries', () => {
    it('lists every CPU rival, the story boss first, all with a personality', () => {
        expect(ALL_RIVALS[0].name).toBe('ZORG');
        expect(ALL_RIVALS).toHaveLength(8);
        ALL_RIVALS.forEach((rival) => expect(rival.style).toBeTruthy());
    });

    it('hides a rival until you fight it and its personality until you beat it enough', () => {
        const entries = rivalEntries({
            ECHO: { wins: REVEAL_WINS, losses: 4 },
            RAPTOR: { wins: REVEAL_WINS - 1, losses: 0 },
            OSCAR: { wins: 0, losses: 2 },
        });
        const byName = Object.fromEntries(entries.map((e) => [e.rival.name, e]));
        expect(byName.ECHO).toMatchObject({ state: 'revealed', wins: REVEAL_WINS, losses: 4 });
        expect(byName.RAPTOR).toMatchObject({ state: 'met', winsToReveal: 1 });
        expect(byName.OSCAR).toMatchObject({ state: 'met', winsToReveal: REVEAL_WINS });
        expect(byName.ZORG).toMatchObject({ state: 'unknown', wins: 0, losses: 0 });
    });

    it('works without any record (new or old saves)', () => {
        expect(rivalEntries(undefined).every((e) => e.state === 'unknown')).toBe(true);
    });

    it('every personality has its texts in English and Spanish', () => {
        ALL_RIVALS.forEach(({ style }) => {
            ['NAME', 'HINT', 'TIP'].forEach((part) => {
                expect(EN[`STYLE_${style}_${part}`]).toBeTruthy();
                expect(ES[`STYLE_${style}_${part}`]).toBeTruthy();
            });
        });
    });
});
