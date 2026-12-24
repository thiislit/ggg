import { APP_VERSION } from '../constants/version.js';

/**
 * Credits content (end of the game and Options → CREDITS).
 * To add or change something just edit this file.
 */
export const CREDITS = {
    TITLE: 'RPS RETRO',
    VERSION: `v${APP_VERSION}`,
    AUTHOR: 'AXEL',
    /** Contact methods shown (label + value). */
    CONTACT: [{ label: 'TIKTOK', value: '@thiislit_' }],
    /** Creator's message about the project (appears near the end). */
    MESSAGE: 'CREDITS_MESSAGE', // translation key (data/i18n)
    YEAR: 2026,

    /**
     * Sections in order. `names` are the lines under each heading.
     * Third-party resources: add author and license here if the license requires it,
     * e.g. { heading: 'ADDITIONAL ART', names: ['PACK NAME', 'BY AUTHOR'] }.
     */
    SECTIONS: [
        { heading: 'CR_A_GAME_BY', names: ['AXEL'] },
        { heading: 'CR_DESIGN', names: ['AXEL'] },
        { heading: 'CR_BUILT_WITH', names: ['PHASER 3', 'CAPACITOR', 'SUPABASE'] },
        { heading: 'CR_BACKGROUNDS', names: ['CR_BACKGROUNDS_BY', 'CR_BY_DEEP_FOLD'] },
        { heading: 'CR_FONT', names: ['PRESS START 2P', 'CR_BY_CODEMAN38'] },
        { heading: 'CR_THANKS', names: ['CR_THANKS_1', 'CR_THANKS_2'] },
    ],
};
