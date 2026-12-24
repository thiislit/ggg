import { OPPONENTS } from '../data/Opponents.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';

/** Campaign sceneries that can also show up in Quick Play once the story is completed. */
export const CAMPAIGN_BACKGROUNDS = [
    ASSET_KEYS.IMAGES.BG_CAMPAIGN_EASY,
    ASSET_KEYS.IMAGES.BG_CAMPAIGN_MEDIUM,
    ASSET_KEYS.IMAGES.BG_CAMPAIGN_HARD,
];

/** Chance (%) of a campaign scenery in Quick Play after completing the story. */
export const CAMPAIGN_SCENERY_CHANCE = 70;

/** Inclusive random integer, like Phaser.Math.Between. */
const randomBetween = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

/**
 * @typedef {object} MatchSetup
 * @property {import('../data/Opponents.js').Opponent} enemy Opponent shown in the combat
 * @property {string} difficulty CPU difficulty (EASY | MEDIUM | HARD)
 * @property {string} cpuName Name used for the winner and the GAME OVER screen
 * @property {number} cpuHealth Opponent lives
 * @property {string | null} background Campaign scenery to show, or null for the plain space
 */

/**
 * Decides the opponent and the scenery of an offline match (Story or Quick Play).
 * Online Versus replaces the opponent afterwards with the other player.
 * @param {{
 *   campaignLevel?: { difficulty: string, name: string, bg: string } | null,
 *   difficulty: string,
 *   storyCompleted: boolean,
 *   randomInt?: (min: number, max: number) => number,
 * }} options campaignLevel: current level when the campaign is active
 * @returns {MatchSetup}
 */
export function setupOfflineMatch({
    campaignLevel = null,
    difficulty,
    storyCompleted,
    randomInt = randomBetween,
}) {
    if (campaignLevel) {
        // Story mode always fights Zorg, with 3 lives and the level's scenery
        return {
            enemy: OPPONENTS.ZORG,
            difficulty: campaignLevel.difficulty,
            cpuName: campaignLevel.name, // e.g. "OUTER RIM"
            cpuHealth: 3,
            background: campaignLevel.bg,
        };
    }

    // Quick Play: random opponent (Zorg joins the pool once the story is completed)
    const pool = storyCompleted
        ? [...OPPONENTS.QUICK_PLAY_POOL, OPPONENTS.ZORG]
        : OPPONENTS.QUICK_PLAY_POOL;
    const enemy = pool[randomInt(0, pool.length - 1)];

    const background =
        storyCompleted && randomInt(1, 100) <= CAMPAIGN_SCENERY_CHANCE
            ? CAMPAIGN_BACKGROUNDS[randomInt(0, CAMPAIGN_BACKGROUNDS.length - 1)]
            : null;

    return {
        enemy,
        difficulty,
        cpuName: enemy.name,
        cpuHealth: enemy.stats.health,
        background,
    };
}
