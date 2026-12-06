const { shareRoomCode, buildInviteText } = require('./ShareManager.js');

describe('shareRoomCode', () => {
    it('uses the native share sheet inside the app', async () => {
        const share = jest.fn().mockResolvedValue({});
        const capacitor = { isNativePlatform: () => true, Plugins: { Share: { share } } };

        await expect(shareRoomCode('48213', { capacitor, nav: {} })).resolves.toBe('shared');
        expect(share).toHaveBeenCalledWith(
            expect.objectContaining({ text: buildInviteText('48213') })
        );
    });

    it('uses Web Share in a mobile browser', async () => {
        const nav = { share: jest.fn().mockResolvedValue(undefined) };
        await expect(shareRoomCode('48213', { capacitor: undefined, nav })).resolves.toBe('shared');
        expect(nav.share).toHaveBeenCalledWith({
            title: 'RPS Retro',
            text: buildInviteText('48213'),
        });
    });

    it('copies the code when sharing is not available', async () => {
        const nav = { clipboard: { writeText: jest.fn().mockResolvedValue(undefined) } };
        await expect(shareRoomCode('48213', { nav })).resolves.toBe('copied');
        expect(nav.clipboard.writeText).toHaveBeenCalledWith('48213');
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
