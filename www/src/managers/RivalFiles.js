import { OPPONENTS } from '../data/Opponents.js';
import { REVEAL_WINS } from './StatsManager.js';

/** Every CPU rival, in the order of the files: the story boss first. */
export const ALL_RIVALS = [OPPONENTS.ZORG, ...OPPONENTS.QUICK_PLAY_POOL];

/**
 * What RIVAL FILES shows for each rival.
 * state: 'unknown' (never fought), 'met' (fought, personality hidden) or 'revealed'.
 * @param {Record<string, { wins: number, losses: number }>} [records] StatsManager.stats.rivals
 * @param {import('../data/Opponents.js').Opponent[]} [rivals]
 */
export function rivalEntries(records = {}, rivals = ALL_RIVALS) {
    return rivals.map((rival) => {
        const record = records?.[rival.name] || { wins: 0, losses: 0 };
        const fought = record.wins + record.losses > 0;
        let state = 'unknown';
        if (record.wins >= REVEAL_WINS) state = 'revealed';
        else if (fought) state = 'met';
        return {
            rival,
            wins: record.wins,
            losses: record.losses,
            state,
            winsToReveal: Math.max(0, REVEAL_WINS - record.wins),
        };
    });
}
