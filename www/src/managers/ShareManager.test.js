const {
    shareRoomCode,
    buildInviteText,
    buildInviteLink,
    getGameUrl,
    readInviteCode,
} = require('./ShareManager.js');
const { ONLINE_CONFIG } = require('../data/onlineConfig.js');

const netlify = {
    protocol: 'https:',
    hostname: 'rps.example.app',
    origin: 'https://rps.example.app',
    pathname: '/',
};
const native = { isNativePlatform: () => true };

const realGameUrl = ONLINE_CONFIG.PUBLIC_GAME_URL;

describe('invite link', () => {
    beforeEach(() => {
        ONLINE_CONFIG.PUBLIC_GAME_URL = '';
    });
    afterAll(() => {
        ONLINE_CONFIG.PUBLIC_GAME_URL = realGameUrl;
    });

    it('the app ships with the public game URL configured', () => {
        expect(realGameUrl).toMatch(/^https:\/\/\S+$/);
    });

    it('uses the current page on the public web', () => {
        expect(getGameUrl({ location: netlify, capacitor: undefined })).toBe(
            'https://rps.example.app/'
        );
        expect(
            getGameUrl({
                location: { ...netlify, pathname: '/index.html' },
                capacitor: undefined,
            })
        ).toBe('https://rps.example.app/');
    });

    it('uses the configured public URL inside the native app', () => {
        ONLINE_CONFIG.PUBLIC_GAME_URL = 'https://rps.example.app';
        expect(buildInviteLink('48213', { location: netlify, capacitor: native })).toBe(
            'https://rps.example.app/?room=48213'
        );
    });

    it('leaves the link out when there is no public URL (app or localhost)', () => {
        const local = { ...netlify, hostname: 'localhost', origin: 'http://localhost' };
        expect(buildInviteLink('48213', { location: local, capacitor: undefined })).toBe('');
        const text = buildInviteText('48213', { location: local, capacitor: native });
        expect(text).toContain('Room code: 48213');
        expect(text).not.toContain('http');
    });

    it('builds an inviting message with the code and the link', () => {
        const text = buildInviteText('48213', { location: netlify, capacitor: undefined });
        expect(text).toContain('Room code: 48213');
        expect(text).toContain('https://rps.example.app/?room=48213');
    });

    it('reads only valid room codes from the link', () => {
        expect(readInviteCode('?room=48213')).toBe('48213');
        expect(readInviteCode('?room=12')).toBeNull();
        expect(readInviteCode('?room=<script>')).toBeNull();
        expect(readInviteCode('')).toBeNull();
    });
});

describe('shareRoomCode', () => {
    it('uses the native share sheet inside the app', async () => {
        const share = jest.fn().mockResolvedValue({});
        const capacitor = { isNativePlatform: () => true, Plugins: { Share: { share } } };

        await expect(shareRoomCode('48213', { capacitor, nav: {} })).resolves.toBe('shared');
        expect(share).toHaveBeenCalledWith(
            expect.objectContaining({ text: buildInviteText('48213', { capacitor }) })
        );
    });

    it('uses Web Share in a mobile browser, with the link', async () => {
        const nav = { share: jest.fn().mockResolvedValue(undefined) };
        await expect(
            shareRoomCode('48213', { capacitor: undefined, nav, location: netlify })
        ).resolves.toBe('shared');
        expect(nav.share).toHaveBeenCalledWith({
            title: expect.stringContaining('RPS Retro'),
            text: expect.stringContaining('https://rps.example.app/?room=48213'),
        });
    });

    it('copies the whole invite when sharing is not available', async () => {
        const nav = { clipboard: { writeText: jest.fn().mockResolvedValue(undefined) } };
        await expect(shareRoomCode('48213', { nav, location: netlify })).resolves.toBe('copied');
        expect(nav.clipboard.writeText).toHaveBeenCalledWith(
            expect.stringContaining('?room=48213')
        );
    });

    it('reports a cancelled share sheet without copying', async () => {
        const abort = Object.assign(new Error('Share canceled'), { name: 'AbortError' });
        const nav = {
            share: jest.fn().mockRejectedValue(abort),
            clipboard: { writeText: jest.fn() },
        };
        await expect(shareRoomCode('48213', { nav })).resolves.toBe('cancelled');
        expect(nav.clipboard.writeText).not.toHaveBeenCalled();
    });

    it('reports when nothing is available', async () => {
        await expect(shareRoomCode('48213', { nav: {} })).resolves.toBe('unavailable');
    });
});
