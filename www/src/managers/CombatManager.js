import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { CONFIG } from '../data/config.js';
import { t } from './I18n.js';

export const CombatManager = {
    /**
     * Determines the result of a Rock, Paper, Scissors round.
     * @param {number} playerChoice The player's choice (0: Rock, 1: Paper, 2: Scissors, -1: Timeout).
     * @param {number} cpuChoice The rival's choice (0: Rock, 1: Paper, 2: Scissors, -1: Timeout; online only).
     * @returns {{result: string, text: string, color: string, sound: string, playerHealthChange: number, cpuHealthChange: number}} The result object.
     */
    getRoundResult(playerChoice, cpuChoice) {
        // Online: if neither chose, nobody loses a life (same result on both devices)
        if (playerChoice === -1 && cpuChoice === -1) {
            return {
                result: 'DRAW',
                text: t('BOTH_TIMED_OUT'),
                color: CONFIG.THEME.primaryStr,
                sound: ASSET_KEYS.AUDIO.SFX_TIE,
                playerHealthChange: 0,
                cpuHealthChange: 0,
            };
        }

        if (playerChoice === -1) {
            return {
                result: 'LOSE',
                text: t('TIMES_UP'),
                color: CONFIG.PALETTE.LOSE_STR,
                sound: ASSET_KEYS.AUDIO.SFX_LOSE,
                playerHealthChange: -1,
                cpuHealthChange: 0,
            };
        }

        // Online: the rival did not choose in time
        if (cpuChoice === -1) {
            return {
                result: 'WIN',
                text: t('RIVAL_TIMED_OUT'),
                color: CONFIG.THEME.primaryStr,
                sound: ASSET_KEYS.AUDIO.SFX_WIN,
                playerHealthChange: 0,
                cpuHealthChange: -1,
            };
        }

        if (playerChoice === cpuChoice) {
            return {
                result: 'DRAW',
                text: t('RESULT_DRAW'),
                color: CONFIG.THEME.primaryStr,
                sound: ASSET_KEYS.AUDIO.SFX_TIE,
                playerHealthChange: 0,
                cpuHealthChange: 0,
            };
        }

        if (
            (playerChoice === 0 && cpuChoice === 2) ||
            (playerChoice === 1 && cpuChoice === 0) ||
            (playerChoice === 2 && cpuChoice === 1)
        ) {
            return {
                result: 'WIN',
                text: t('RESULT_WIN'),
                color: CONFIG.THEME.primaryStr,
                sound: ASSET_KEYS.AUDIO.SFX_WIN,
                playerHealthChange: 0,
                cpuHealthChange: -1,
            };
        }

        return {
            result: 'LOSE',
            text: t('RESULT_LOSE'),
            color: CONFIG.THEME.secondaryStr,
            sound: ASSET_KEYS.AUDIO.SFX_LOSE,
            playerHealthChange: -1,
            cpuHealthChange: 0,
        };
    },
};
