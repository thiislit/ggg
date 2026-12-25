import { test, expect } from '@playwright/test';
import {
    preparePage,
    openMenu,
    waitForScene,
    readScene,
    waitForGameState,
    tapGame,
    tapMenu,
    tapNextRoundButton,
    tapChoice,
    MENU,
} from './helpers.js';

async function startQuickPlay(page) {
    await tapMenu(page, MENU.QUICK_PLAY);
    await waitForScene(page, 'GameScene');
    await waitForGameState(page, 'IDLE');
    await page.waitForFunction(() => window.__RPS_GAME__.scene.getScene('GameScene').nextRondaBtn);
}

test.describe('RPS Retro in the browser', () => {
    let errors;

    test.beforeEach(async ({ page }) => {
        errors = await preparePage(page);
    });

    test.afterEach(() => {
        expect(errors, 'The game must not throw JavaScript errors').toEqual([]);
    });

    test('starts and shows the menu with the version', async ({ page }) => {
        await openMenu(page);
        const version = await readScene(page, 'MainMenuScene', (s) => s.versionText.text);
        expect(version).toMatch(/^v\d+\.\d+\.\d+$/);
    });

    test('Quick Play: a full round is played against the CPU', async ({ page }) => {
        await openMenu(page);
        await startQuickPlay(page);

        const setup = await readScene(page, 'GameScene', (s) => ({
            isOnline: s.isOnline,
            hasOnline: Boolean(s.online),
            cpuButtons: s.p2Buttons.length,
        }));
        expect(setup).toEqual({ isOnline: false, hasOnline: false, cpuButtons: 3 });

        await tapNextRoundButton(page);
        await waitForGameState(page, 'COUNTDOWN');
        await tapChoice(page, 0); // rock
        await waitForGameState(page, ['RESULT', 'FATALITY']);

        const after = await readScene(page, 'GameScene', (s) => ({
            p1: s.p1Health,
            p2: s.p2Health,
            moves: s.roundHistory.map((round) => round.player),
            cpuMoves: s.roundHistory.map((round) => round.cpu),
        }));
        expect(after.moves).toEqual([0]); // the AI remembers the round
        // Tapping right away: the CPU still has a real move (it chooses at the latest when the round resolves)
        expect([0, 1, 2]).toContain(after.cpuMoves[0]);
        // Won, lost or drew: at most one life less in total
        expect(after.p1 + after.p2).toBeGreaterThanOrEqual(5);
    });

    test('Online PRACTICE shows the online panel and Quick Play afterwards does NOT inherit it', async ({
        page,
    }) => {
        await openMenu(page);
        await tapMenu(page, MENU.ONLINE);
        await waitForScene(page, 'OnlineLobbyScene');

        const practice = await readScene(page, 'OnlineLobbyScene', (s) => {
            const btn = s.viewObjects.find((o) => o.label?.text === 'PRACTICE');
            return { x: btn.x, y: btn.y };
        });
        await tapGame(page, practice.x, practice.y);
        await waitForScene(page, 'GameScene');
        await waitForGameState(page, 'IDLE');

        const online = await readScene(page, 'GameScene', (s) => ({
            isOnline: s.isOnline,
            hasEmojiPanel: Boolean(s.online?.emojiReactions),
            cpuButtons: s.p2Buttons.length,
            hasRivalDisplay: Boolean(s.choiceControls.onlineRivalDisplay),
        }));
        expect(online).toEqual({
            isOnline: true,
            hasEmojiPanel: true,
            cpuButtons: 0,
            hasRivalDisplay: true,
        });

        // Back to the menu and into Quick Play (regression: it used to inherit the online mode)
        await page.evaluate(() => {
            window.__RPS_GAME__.scene.getScene('GameScene').scene.start('MainMenuScene');
        });
        await waitForScene(page, 'MainMenuScene');
        await startQuickPlay(page);

        const quick = await readScene(page, 'GameScene', (s) => ({
            isOnline: s.isOnline,
            hasOnline: Boolean(s.online),
            cpuButtons: s.p2Buttons.length,
            hasRivalDisplay: Boolean(s.choiceControls.onlineRivalDisplay),
        }));
        expect(quick).toEqual({
            isOnline: false,
            hasOnline: false,
            cpuButtons: 3,
            hasRivalDisplay: false,
        });
    });
});
