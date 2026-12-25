import { CampaignManager } from './CampaignManager.js';
import { DataManager } from './DataManager.js';
import { StatsManager } from './StatsManager.js';

/**
 * @typedef {object} MatchEndResult
 * @property {string | null} campaignStatus CONTINUE_LEVEL | LEVEL_UP | CAMPAIGN_COMPLETE | RETRY_LEVEL (Story only)
 * @property {number} streak Quick Play win streak after this match (0 outside Quick Play)
 * @property {boolean} isNewRecord The streak beat the best one
 */

/**
 * Saves everything a finished match changes: campaign progress (Story), win streak
 * (Quick Play), stats and achievements. GameScene then only decides where to go.
 * @param {{
 *   isPlayerWin: boolean,
 *   isOnline: boolean,
 *   isRealOnline: boolean,
 *   playerHealth: number,
 *   opponent?: string,
 *   achievementContext?: object,
 * }} match isOnline also covers online PRACTICE; isRealOnline only a match against a person.
 *   opponent: the CPU rival's name, for its record in RIVAL FILES
 * @param {{ campaign?: any, data?: any, stats?: any }} [deps] Injectable for tests
 * @returns {Promise<MatchEndResult>}
 */
export async function recordMatchEnd(
    { isPlayerWin, isOnline, isRealOnline, playerHealth, opponent, achievementContext = {} },
    { campaign = CampaignManager, data = DataManager, stats = StatsManager } = {}
) {
    const isStory = campaign.isActive();
    let campaignStatus = null;

    if (isStory) {
        // registerWin returns a promise when leveling up (advanceLevel is async):
        // without await, LEVEL_UP / CAMPAIGN_COMPLETE are lost and the epilogue is never reached.
        const result = isPlayerWin ? await campaign.registerWin() : campaign.registerLoss();
        campaignStatus = result ? result.status : null;
    }

    // The win streak only counts in Quick Play
    let streak = 0;
    let isNewRecord = false;
    if (!isStory && !isOnline) {
        if (isPlayerWin) {
            ({ streak, isNewRecord } = await data.registerQuickPlayWin());
        } else {
            await data.registerQuickPlayLoss();
        }
    }

    stats.recordMatch({
        mode: isRealOnline ? 'online' : isStory ? 'story' : 'quick',
        isWin: isPlayerWin,
        flawless: isPlayerWin && playerHealth >= 3,
        opponent,
    });
    stats.check(achievementContext); // the notice shows later, in GAME OVER / menu

    return { campaignStatus, streak, isNewRecord };
}
