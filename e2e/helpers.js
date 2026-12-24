import { expect } from '@playwright/test';

/**
 * Prepares the page: tutorial marked as seen (otherwise it covers the match) and
 * collects JavaScript errors so each test can require there are none.
 */
export async function preparePage(page) {
    await page.addInitScript(() => {
        window.localStorage.setItem('tutorial_seen', 'true');
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    page.on('console', (msg) => {
        if (msg.type() !== 'error') return;
        const text = msg.text();
        // External network failures (fonts, Sentry CDN) are not game errors
        if (/Failed to load resource|net::ERR_|sentry/i.test(text)) return;
        errors.push(`console.error: ${text}`);
    });
    return errors;
}

/** Opens the game straight in the main menu (development parameter ?scene=menu). */
export async function openMenu(page) {
    await page.goto('/?scene=menu');
    await waitForScene(page, 'MainMenuScene');
}

export async function waitForScene(page, key) {
    await page.waitForFunction((sceneKey) => window.__RPS_GAME__?.scene?.isActive(sceneKey), key, {
        timeout: 30_000,
    });
}

/** Reads something from an active scene: fn receives the scene and returns serializable data. */
export async function readScene(page, key, fn) {
    return page.evaluate(
        ({ sceneKey, source }) => {
            const scene = window.__RPS_GAME__.scene.getScene(sceneKey);
            return new Function('scene', `return (${source})(scene);`)(scene);
        },
        { sceneKey: key, source: fn.toString() }
    );
}

export async function waitForGameState(page, states) {
    const list = Array.isArray(states) ? states : [states];
    await page.waitForFunction(
        (expected) => {
            const scene = window.__RPS_GAME__.scene.getScene('GameScene');
            return scene && expected.includes(scene.currentState);
        },
        list,
        { timeout: 20_000 }
    );
}

/** Current game size (the height adapts to the screen, see ScreenFit.js). */
export async function gameSize(page) {
    return page.evaluate(() => ({
        width: window.__RPS_GAME__.scale.width,
        height: window.__RPS_GAME__.scale.height,
    }));
}

/** Taps the canvas in game coordinates, just like a finger. */
export async function tapGame(page, x, y) {
    const canvas = page.locator('canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    const size = await gameSize(page);
    await page.mouse.click(
        box.x + (x * box.width) / size.width,
        box.y + (y * box.height) / size.height
    );
}

/** Taps a main menu button (waits for it to finish entering and uses its real position). */
export async function tapMenu(page, index) {
    await page.waitForFunction((i) => {
        const button =
            window.__RPS_GAME__.scene.getScene('MainMenuScene').menuButtons?.[i]?.instance;
        if (!button || button.alpha !== 1) return false;
        // Done when no tween is moving it any more (STORY keeps pulsing its scale forever)
        const tweens = window.__RPS_GAME__.scene.getScene('MainMenuScene').tweens;
        return tweens
            .getTweensOf(button)
            .every((tween) => !tween.data.some((d) => d.key === 'x' || d.key === 'y'));
    }, index);
    await page.waitForTimeout(300); // end of the entrance slide
    const { x, y } = await page.evaluate((i) => {
        const button = window.__RPS_GAME__.scene.getScene('MainMenuScene').menuButtons[i].instance;
        return { x: button.x, y: button.y };
    }, index);
    await tapGame(page, x, y);
}

/** Order of the buttons in MainMenuScene.menuButtons (OPTIONS is the gear). */
export const MENU = { STORY: 0, ONLINE: 1, QUICK_PLAY: 2, PROFILE: 3 };

/**
 * Taps the button or text that shows `text` in a scene (RetroButton labels included).
 * Waits until it exists, so it also works for buttons that appear with a delay.
 */
export async function tapText(page, sceneKey, text) {
    const find = ({ key, label }) => {
        const scene = window.__RPS_GAME__.scene.getScene(key);
        if (!scene?.sys.isActive()) return null;
        const matches = (o) => o.label?.text === label || (o.type === 'Text' && o.text === label);
        const walk = (list, parent) => {
            for (const o of list) {
                if (matches(o) && o.visible !== false) {
                    const target = o.label ? o : parent || o;
                    const m = target.getWorldTransformMatrix();
                    return { x: m.tx, y: m.ty };
                }
                if (o.list) {
                    const found = walk(o.list, o);
                    if (found) return found;
                }
            }
            return null;
        };
        return walk(scene.children.list, null);
    };
    const handle = await page.waitForFunction(find, { key: sceneKey, label: text });
    const { x, y } = await handle.jsonValue();
    await tapGame(page, x, y);
}

/** Taps the PLAY/NEXT button of the combat scene. */
export async function tapNextRoundButton(page) {
    await page.waitForFunction(() => window.__RPS_GAME__.scene.getScene('GameScene').nextRondaBtn);
    const btn = await readScene(page, 'GameScene', (s) => ({
        x: s.nextRondaBtn.x,
        y: s.nextRondaBtn.y,
    }));
    await tapGame(page, btn.x, btn.y);
}

/** Taps the player's rock (0), paper (1) or scissors (2). */
export async function tapChoice(page, index) {
    const pos = await readScene(page, 'GameScene', (s) =>
        s.p1Buttons.map((b) => ({ x: b.x, y: b.y }))
    );
    await tapGame(page, pos[index].x, pos[index].y);
}
