import { test, expect } from '@playwright/test';
import {
    preparePage,
    openMenu,
    waitForScene,
    readScene,
    waitForGameState,
    tapMenu,
    tapText,
    tapNextRoundButton,
    tapChoice,
    MENU,
} from './helpers.js';

/**
 * Stand-in for the Supabase library (www/assets/js/supabase.min.js) with just what
 * SupabaseOnlineChannel uses: channels with presence and broadcast. The pages of one
 * browser context talk through BroadcastChannel, so two tabs play a real online match
 * (lobby, room code, committed moves, rematch) with no network and no Supabase project.
 * It runs inside the page: it must not use anything from this file.
 */
function fakeSupabase() {
    function createChannel(name, options) {
        const myKey = options?.config?.presence?.key;
        const bus = new BroadcastChannel(`fake-supabase:${name}`);
        const handlers = { sync: [], msg: [] };
        const state = {};
        let myMeta = null;
        const emitSync = () => handlers.sync.forEach((cb) => cb());
        const channel = {
            state: 'closed',
            on(type, filter, cb) {
                if (type === 'presence' && filter.event === 'sync') handlers.sync.push(cb);
                if (type === 'broadcast') handlers.msg.push(cb);
                return channel;
            },
            subscribe(cb) {
                setTimeout(() => {
                    channel.state = 'joined';
                    cb('SUBSCRIBED');
                    bus.postMessage({ kind: 'hello' }); // the others answer with their presence
                }, 50);
                return channel;
            },
            async track(meta) {
                myMeta = meta;
                state[myKey] = [meta];
                bus.postMessage({ kind: 'presence', key: myKey, meta });
                emitSync();
            },
            untrack() {
                if (!myMeta) return;
                myMeta = null;
                delete state[myKey];
                bus.postMessage({ kind: 'leave', key: myKey });
            },
            presenceState: () => ({ ...state }),
            send({ payload }) {
                bus.postMessage({ kind: 'msg', payload });
            },
            close() {
                channel.untrack();
                channel.state = 'closed';
                bus.close();
            },
        };
        bus.onmessage = ({ data }) => {
            if (data.kind === 'hello' && myMeta) {
                bus.postMessage({ kind: 'presence', key: myKey, meta: myMeta });
            } else if (data.kind === 'presence') {
                state[data.key] = [data.meta];
                emitSync();
            } else if (data.kind === 'leave') {
                delete state[data.key];
                emitSync();
            } else if (data.kind === 'msg') {
                handlers.msg.forEach((cb) => cb({ payload: data.payload }));
            }
        };
        return channel;
    }
    window.supabase = {
        createClient: () => ({
            channel: createChannel,
            removeChannel: (channel) => channel.close(),
        }),
    };
}

/** Plays one round: both press NEXT, then each one picks its move. */
async function playRound(host, guest, hostMove, guestMove) {
    await tapNextRoundButton(host);
    await tapNextRoundButton(guest);
    await waitForGameState(host, 'COUNTDOWN');
    await waitForGameState(guest, 'COUNTDOWN');
    // Both at once, like two people: one after the other could eat the 5 s on a busy machine
    await Promise.all([tapChoice(host, hostMove), tapChoice(guest, guestMove)]);
    await waitForGameState(host, ['RESULT', 'IDLE', 'FATALITY', 'GAME_OVER']);
    await waitForGameState(guest, ['RESULT', 'IDLE', 'FATALITY', 'GAME_OVER']);
}

const lastRound = (page) =>
    readScene(page, 'GameScene', (s) => s.roundHistory[s.roundHistory.length - 1]);

test.describe('RPS Retro online', () => {
    test('two players: room code, a full match with the same result on both phones, and a rematch', async ({
        context,
    }) => {
        test.setTimeout(150_000);
        await context.route('**/assets/js/supabase.min.js', (route) =>
            route.fulfill({
                contentType: 'application/javascript',
                body: `(${fakeSupabase.toString()})();`,
            })
        );
        const host = await context.newPage();
        const guest = await context.newPage();
        const errors = [await preparePage(host), await preparePage(guest)];

        // Host: CREATE ROOM and read the code shown
        await openMenu(host);
        await tapMenu(host, MENU.ONLINE);
        await waitForScene(host, 'OnlineLobbyScene');
        await tapText(host, 'OnlineLobbyScene', 'CREATE ROOM');
        await host.waitForFunction(
            () => window.__RPS_GAME__.scene.getScene('OnlineLobbyScene').channel?.entered
        );
        const code = await readScene(host, 'OnlineLobbyScene', (s) => s.channel.roomCode);
        expect(code).toMatch(/^\d{5}$/);

        // Guest: JOIN ROOM and type the code on the keypad
        await openMenu(guest);
        await tapMenu(guest, MENU.ONLINE);
        await waitForScene(guest, 'OnlineLobbyScene');
        await tapText(guest, 'OnlineLobbyScene', 'JOIN ROOM');
        for (const digit of code) await tapText(guest, 'OnlineLobbyScene', digit);
        await tapText(guest, 'OnlineLobbyScene', 'OK');

        // Both enter the match against each other
        await waitForScene(host, 'GameScene');
        await waitForScene(guest, 'GameScene');
        await waitForGameState(host, 'IDLE');
        await waitForGameState(guest, 'IDLE');
        const setup = await Promise.all(
            [host, guest].map((page) =>
                readScene(page, 'GameScene', (s) => ({
                    real: Boolean(s.online?.isRealMatch),
                    controls: Boolean(s.online?.controlsRounds),
                }))
            )
        );
        expect(setup).toEqual([
            { real: true, controls: true },
            { real: true, controls: true },
        ]);

        // A draw, then the host's rock beats the guest's scissors until the match ends
        await playRound(host, guest, 1, 1);
        expect(await lastRound(host)).toEqual({ player: 1, cpu: 1, result: 'DRAW' });
        expect(await lastRound(guest)).toEqual({ player: 1, cpu: 1, result: 'DRAW' });

        for (let round = 0; round < 3; round++) {
            await waitForGameState(host, 'IDLE');
            await waitForGameState(guest, 'IDLE');
            await playRound(host, guest, 0, 2);
            expect(await lastRound(host)).toEqual({ player: 0, cpu: 2, result: 'WIN' });
            expect(await lastRound(guest)).toEqual({ player: 2, cpu: 0, result: 'LOSE' });
        }

        // GAME OVER on both phones, with opposite results
        await waitForScene(host, 'GameOverScene');
        await waitForScene(guest, 'GameOverScene');
        await tapText(host, 'GameOverScene', 'REMATCH');
        await tapText(guest, 'GameOverScene', 'REMATCH');

        // Rematch in the same room: the series score follows each player
        await waitForScene(host, 'GameScene');
        await waitForScene(guest, 'GameScene');
        await waitForGameState(host, 'IDLE');
        await waitForGameState(guest, 'IDLE');
        const series = await Promise.all(
            [host, guest].map((page) => readScene(page, 'GameScene', (s) => s.online.series))
        );
        expect(series).toEqual([
            { me: 1, rival: 0 },
            { me: 0, rival: 1 },
        ]);

        expect(errors[0], 'host: no JavaScript errors').toEqual([]);
        expect(errors[1], 'guest: no JavaScript errors').toEqual([]);
    });
});
