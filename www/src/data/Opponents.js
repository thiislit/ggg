import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { STYLES } from '../managers/OpponentAI.js';

/**
 * Opponent shown by the combat scene (CPU or, in Online Versus, the other player).
 * @typedef {Object} Opponent
 * @property {string} name
 * @property {string} species
 * @property {string} avatar Avatar texture key
 * @property {{ name: string, texture: string, anim: string }} planet
 * @property {{ health: number, difficulty?: string }} stats
 * @property {string} [style] How the CPU plays (STYLES in managers/OpponentAI.js)
 * @property {{ intro?: string, win?: string, lose?: string }} dialogues
 */

export const OPPONENTS = {
    ZORG: {
        name: 'ZORG',
        style: STYLES.READER,
        species: 'ALIEN',
        avatar: ASSET_KEYS.IMAGES.AVATAR_ZORG, // Uses the new ASSET_KEYS key
        planet: {
            name: 'ZORGTROPOLIS',
            texture: 'planet_zorg',
            anim: 'anim_zorg_planet',
        },
        stats: {
            health: 3,
            difficulty: 'MEDIUM',
        },
        dialogues: {
            intro: 'PREPARE TO BE COLONIZED!',
            win: 'CONQUEST IS INEVITABLE!',
            lose: 'THIS IS NOT THE END, HUMAN...',
        },
    },
    QUICK_PLAY_POOL: [
        {
            name: 'OCTAVIUS', // New name
            style: STYLES.BRUTE,
            species: 'ALIEN',
            avatar: ASSET_KEYS.IMAGES.AVATAR_OCTAVIUS, // New ASSET_KEYS key
            planet: {
                name: 'MARS',
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_MARS,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_MARS,
            },
            stats: { health: 3 },
            dialogues: {
                intro: 'MY FISTS ARE MADE OF STONE!',
                win: 'ANOTHER VICTORY FOR THE HIVE!',
                lose: 'RETREAT! FOR NOW...',
            },
        },
        {
            name: 'RAPTOR', // New name
            style: STYLES.HUNTER,
            species: 'ALIEN',
            avatar: ASSET_KEYS.IMAGES.AVATAR_RAPTOR, // New ASSET_KEYS key
            planet: {
                name: 'KEPLER',
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_KEPLER,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_KEPLER,
            },
            stats: { health: 3 },
            dialogues: {
                intro: 'I STRIKE WHERE YOU JUST WERE!',
                win: 'PREY CAPTURED!',
                lose: "I'LL BE BACK FOR YOU!",
            },
        },
        {
            name: 'ECHO', // New name
            style: STYLES.MIRROR,
            species: 'ALIEN',
            avatar: ASSET_KEYS.IMAGES.AVATAR_ECHO, // New ASSET_KEYS key
            planet: {
                name: 'KEPLER',
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_KEPLER,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_KEPLER,
            },
            stats: { health: 3 },
            dialogues: {
                intro: 'WHAT YOU DO... I DO.',
                win: "CAN'T CATCH ME.",
                lose: 'A TEMPORARY DISRUPTION.',
            },
        },
        {
            name: 'OSCAR', // New name
            style: STYLES.CYCLE,
            species: 'ROBOT',
            avatar: ASSET_KEYS.IMAGES.AVATAR_OSCAR, // New ASSET_KEYS key
            planet: {
                name: 'NEBULA',
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_NEBULA,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_NEBULA,
            },
            stats: { health: 3 },
            dialogues: {
                intro: 'RUNNING MY SEQUENCE. 1, 2, 3...',
                win: 'PERFECT EXECUTION.',
                lose: 'SYSTEM FAILURE. REBOOTING...',
            },
        },
        {
            name: 'MICHAEL', // New name
            style: STYLES.STUBBORN,
            species: 'HUMAN',
            avatar: ASSET_KEYS.IMAGES.AVATAR_MICHAEL, // New ASSET_KEYS key
            planet: {
                name: 'MARS',
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_MARS,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_MARS,
            },
            stats: { health: 3 },
            dialogues: {
                intro: 'NEVER CHANGE A WINNING MOVE!',
                win: 'TOO SLOW, FRIEND.',
                lose: 'NEXT TIME, I WIN.',
            },
        },
        {
            name: 'MATEO', // New name
            style: STYLES.SCISSORS_FAN,
            species: 'HUMAN',
            avatar: ASSET_KEYS.IMAGES.AVATAR_MATEO, // New ASSET_KEYS key
            planet: {
                name: 'EARTH',
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_TIERRA,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_EARTH,
            },
            stats: { health: 3 },
            dialogues: {
                intro: 'SNIP, SNIP! CHALLENGE ACCEPTED!',
                win: 'UNSTOPPABLE!',
                lose: 'A MERE SETBACK.',
            },
        },
        {
            name: 'JOHN', // New name
            style: STYLES.READER,
            species: 'HUMAN',
            avatar: ASSET_KEYS.IMAGES.AVATAR_JOHN, // New ASSET_KEYS key
            planet: {
                name: 'EARTH',
                texture: ASSET_KEYS.SPRITESHEETS.PLANET_TIERRA,
                anim: ASSET_KEYS.ANIMATIONS.ANIM_EARTH,
            },
            stats: { health: 3 },
            dialogues: {
                intro: "I'M WATCHING YOUR EVERY MOVE.",
                win: 'GAME OVER!',
                lose: "I'LL BE BACK.",
            },
        },
    ],
};
