const {
    t,
    tList,
    tValue,
    setLanguage,
    detectDeviceLanguage,
    LANGUAGES,
    displayName,
    tCount,
    storableName,
    DEFAULT_PLAYER_NAME,
} = require('./I18n.js');
const { EN } = require('../data/i18n/en.js');
const { ES } = require('../data/i18n/es.js');

afterEach(() => setLanguage('EN'));

describe('I18n', () => {
    it('translates and fills {PARAMS}', () => {
        setLanguage('ES');
        expect(t('STORY_MODE')).toBe('MODO HISTORIA');
        expect(t('HELLO', { NAME: 'AXEL' })).toBe('HOLA, AXEL');
        setLanguage('EN');
        expect(t('HELLO', { NAME: 'AXEL' })).toBe('HELLO, AXEL');
    });

    it('falls back to English, then to the key itself', () => {
        setLanguage('ES');
        expect(t('__ONLY_KEY__')).toBe('__ONLY_KEY__');
        expect(setLanguage('FR')).toBe('EN'); // unknown language
    });

    it('translates internal values for display only', () => {
        setLanguage('ES');
        expect(tValue('SPECIES', 'HUMAN')).toBe('HUMANO');
        expect(tValue('PLANET', 'PLUTO')).toBe('PLUTO'); // no translation: unchanged
    });

    it('returns translated lists (story, taunts, news)', () => {
        setLanguage('ES');
        expect(tList('STORY_STEPS')[0]).toMatch(/TRANSMISION/);
        expect(tList('NOPE')).toEqual([]);
    });

    it('writes accented capitals without accent for the pixel font (keeps Ñ and lowercase)', () => {
        setLanguage('ES');
        expect(t('VIBRATION')).toBe('VIBRACION');
        expect(t('STATS_TITLE')).toBe('ESTADISTICAS');
        expect(t('LANG_TITLE')).toContain('IDIOMA');
        expect(t('ROOM_FULL')).toBe('LA SALA ESTA LLENA');
        expect(tList('STORY_STEPS')[0]).toBe(
            'TRANSMISION ENTRANTE...\n¿Hay alguien ahí? ¿Me copias?'
        );
    });

    it('suggests Spanish only when the phone is in Spanish', () => {
        expect(detectDeviceLanguage({ language: 'es-MX' })).toBe('ES');
        expect(detectDeviceLanguage({ languages: ['en-US', 'es'] })).toBe('ES');
        expect(detectDeviceLanguage({ language: 'pt-BR' })).toBe('EN');
    });

    it('every language has exactly the same keys and list lengths as English', () => {
        expect(LANGUAGES.map((l) => l.code)).toEqual(['EN', 'ES']);
        expect(Object.keys(ES).sort()).toEqual(Object.keys(EN).sort());
        Object.keys(EN).forEach((key) => {
            if (Array.isArray(EN[key]))
                expect([key, ES[key].length]).toEqual([key, EN[key].length]);
            else expect([key, typeof ES[key]]).toEqual([key, 'string']);
        });
    });

    it('keeps the same {PARAMS} in every translation', () => {
        const params = (text) => (String(text).match(/\{[A-Z_]+\}/g) || []).sort();
        Object.keys(EN).forEach((key) => {
            if (typeof EN[key] === 'string') {
                expect([key, params(ES[key])]).toEqual([key, params(EN[key])]);
            }
        });
    });

    it('shows the default player name in the current language', () => {
        setLanguage('ES');
        expect(displayName(DEFAULT_PLAYER_NAME)).toBe('JUGADOR 1');
        expect(displayName('AXEL')).toBe('AXEL');
        setLanguage('EN');
        expect(displayName(DEFAULT_PLAYER_NAME)).toBe('PLAYER 1');
        expect(displayName('')).toBe('PLAYER 1');
    });

    it('stores the default name language-independently', () => {
        expect(storableName('JUGADOR 1')).toBe(DEFAULT_PLAYER_NAME);
        expect(storableName('PLAYER 1')).toBe(DEFAULT_PLAYER_NAME);
        expect(storableName('')).toBe(DEFAULT_PLAYER_NAME);
        expect(storableName('AXEL')).toBe('AXEL');
    });

    it('uses the singular form for a count of 1', () => {
        setLanguage('ES');
        expect(tCount('WINS_IN_ROW', 1)).toBe('1 VICTORIA SEGUIDA');
        expect(tCount('WINS_IN_ROW', 3)).toBe('3 VICTORIAS SEGUIDAS');
        expect(tCount('RECORD', 0)).toBe('RECORD: 0 VICTORIAS');
        setLanguage('EN');
        expect(tCount('RECORD', 1)).toBe('RECORD: 1 WIN');
        expect(tCount('CURRENT_STREAK', 1)).toBe('CURRENT STREAK: 1'); // no _ONE key: same text
    });
});
