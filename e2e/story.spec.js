import { test, expect } from '@playwright/test';
import {
    preparePage,
    openMenu,
    waitForScene,
    readScene,
    waitForGameState,
    tapGame,
    tapMenu,
    tapText,
    tapNextRoundButton,
    tapChoice,
    MENU,
} from './helpers.js';

/** Taps the middle of the screen (advances story texts). */
async function tapScreen(page) {
    const { width, height } = await page.evaluate(() => ({
        width: window.__RPS_GAME__.scale.width,
        height: window.__RPS_GAME__.scale.height,
    }));
    await tapGame(page, width / 2, height / 2);
}

/** Taps through the story until another scene takes over. */
async function tapThroughStory(page, untilScene) {
    for (let i = 0; i < 40; i++) {
        const done = await page.evaluate(
            (key) => window.__RPS_GAME__.scene.isActive(key),
            untilScene
        );
        if (done) return;
        await tapScreen(page);
        await page.waitForTimeout(400);
    }
    await waitForScene(page, untilScene);
}

/**
 * Wins the current match: the CPU always plays rock and the player taps paper until
 * the rival runs out of lives. Test hooks: the CPU's move, and the rival starting
 * with 1 life so each sector takes one round (the full match is covered by Quick Play).
 */
async function winMatch(page) {
    await waitForScene(page, 'GameScene');
    await waitForGameState(page, 'IDLE');
    await page.evaluate(() => {
        const scene = window.__RPS_GAME__.scene.getScene('GameScene');
        scene.getCpuChoice = () => 0;
        scene.p2Health = 1;
    });
    for (let round = 0; round < 6; round++) {
        await waitForGameState(page, ['IDLE', 'FATALITY', 'GAME_OVER']);
        const state = await readScene(page, 'GameScene', (s) => s.currentState);
        if (state !== 'IDLE') break;
        await tapNextRoundButton(page);
        await waitForGameState(page, 'COUNTDOWN');
        // The CPU decides within its first 3 seconds; waiting keeps the round realistic
        await page.waitForFunction(
            () => window.__RPS_GAME__.scene.getScene('GameScene').cpuChoiceThisRound === 0,
            null,
            { timeout: 5_000 }
        );
        await tapChoice(page, 1); // paper beats rock
        await waitForGameState(page, ['RESULT', 'FATALITY', 'GAME_OVER']);
    }
}

test.describe('RPS Retro story', () => {
    let errors;

    test.beforeEach(async ({ page }) => {
        errors = await preparePage(page);
    });

    test.afterEach(() => {
        expect(errors, 'The game must not throw JavaScript errors').toEqual([]);
    });

    test('first launch: language, title, story intro, profile and menu', async ({ page }) => {
        test.setTimeout(120_000);
        await page.goto('/');

        // 1. Language (first launch only)
        await waitForScene(page, 'LanguageScene');
        await tapText(page, 'LanguageScene', 'ESPAÑOL');
        await page.waitForFunction(() => !window.__RPS_GAME__.scene.isActive('LanguageScene'));

        // 2. Title screen, already in Spanish
        await tapText(page, 'SplashScene', 'TOCA PARA JUGAR');

        // 3. Captain Robert's transmission, then the profile is created
        await waitForScene(page, 'StoryScene');
        await tapThroughStory(page, 'ProfileScene');
        const isNewProfile = await readScene(page, 'ProfileScene', (s) => s.fromStory);
        expect(isNewProfile).toBe(true);

        // 4. Type a name with the keyboard (hidden input, like on a phone)
        const field = await readScene(page, 'ProfileScene', (s) => {
            const m = s.nameTxt.parentContainer.getWorldTransformMatrix();
            return { x: m.tx, y: m.ty };
        });
        await tapGame(page, field.x, field.y);
        await page.keyboard.press('Control+A');
        await page.keyboard.type('tester');
        await page.keyboard.press('Enter');
        await tapText(page, 'ProfileScene', 'CONFIRMAR');

        // 5. The story resumes and ends in the main menu
        await waitForScene(page, 'StoryScene');
        await tapThroughStory(page, 'MainMenuScene');
        const menu = await readScene(page, 'MainMenuScene', (s) =>
            s.children.list.filter((o) => o.type === 'Text').map((o) => o.text)
        );
        expect(menu).toContain('HOLA, TESTER');
        expect(await page.evaluate(() => localStorage.getItem('intro_seen'))).toBe('true');
    });

    test('Story mode: three sectors, the epilogue and back to the menu', async ({ page }) => {
        test.setTimeout(300_000);
        await openMenu(page);
        await tapMenu(page, MENU.STORY);

        for (let level = 1; level <= 3; level++) {
            await waitForScene(page, 'GameScene');
            const rival = await readScene(page, 'GameScene', (s) => s.currentOpponent.name);
            expect(rival, `sector ${level}`).toBe('ZORG');

            await winMatch(page);

            if (level < 3) {
                await waitForScene(page, 'GameOverScene');
                await tapText(page, 'GameOverScene', 'NEXT SECTOR');
            }
        }

        // Zorg is defeated: epilogue, then the credits (holding the screen speeds them up)
        await waitForScene(page, 'EpilogueScene');
        for (let i = 0; i < 30; i++) {
            const inCredits = await readScene(page, 'EpilogueScene', (s) => s.inCredits);
            if (inCredits) break;
            await tapScreen(page);
            await page.waitForTimeout(500);
        }
        const box = await page.locator('canvas').boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.waitForFunction(
            () => window.__RPS_GAME__.scene.getScene('EpilogueScene').endButton,
            null,
            { timeout: 120_000 }
        );
        await page.mouse.up();

        await tapText(page, 'EpilogueScene', 'MAIN MENU');
        await waitForScene(page, 'MainMenuScene');
        expect(await page.evaluate(() => localStorage.getItem('storyCompleted'))).toBe('true');
    });
});
