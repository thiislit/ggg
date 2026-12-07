const { PhotoShare, isValidPortrait, MAX_PORTRAIT_CHARS } = require('./PhotoShare.js');

const PORTRAIT = 'data:image/png;base64,' + 'iVBORw0KGgo'.repeat(20);

function fakeChannel() {
    const handlers = {};
    return {
        sent: [],
        send(type, data) {
            this.sent.push({ type, data });
        },
        on(type, handler) {
            (handlers[type] ||= []).push(handler);
            return () => {
                handlers[type] = handlers[type].filter((h) => h !== handler);
            };
        },
        receive(type, data) {
            (handlers[type] || []).forEach((h) => h(data));
        },
        count(type) {
            return this.sent.filter((m) => m.type === type).length;
        },
    };
}

function setup({ enabled = true, portrait = PORTRAIT } = {}) {
    const channel = fakeChannel();
    const shown = [];
    const share = new PhotoShare(channel, {
        enabled,
        getPortrait: () => portrait,
        onRivalPhoto: (data) => shown.push(data),
    });
    return { share, channel, shown };
}

describe('isValidPortrait', () => {
    it('accepts only reasonable PNG data URLs', () => {
        expect(isValidPortrait(PORTRAIT)).toBe(true);
        expect(isValidPortrait('data:image/jpeg;base64,AAAA')).toBe(false);
        expect(isValidPortrait('data:image/png;base64,<script>')).toBe(false);
        expect(isValidPortrait('data:image/png;base64,' + 'A'.repeat(MAX_PORTRAIT_CHARS))).toBe(
            false
        );
        expect(isValidPortrait(null)).toBe(false);
    });
});

describe('PhotoShare protections', () => {
    it('announces its state and answers the rival once', () => {
        const { channel } = setup({ enabled: false });
        expect(channel.sent[0]).toEqual({
            type: 'photo-status',
            data: { enabled: false, reply: false },
        });
        channel.receive('photo-status', { enabled: true, reply: false });
        expect(channel.sent[1].data).toEqual({ enabled: false, reply: true });
    });

    it('sends nothing unless BOTH players enabled photo sharing', () => {
        const off = setup({ enabled: false });
        off.channel.receive('photo-status', { enabled: true, reply: true });
        expect(off.channel.count('photo')).toBe(0);

        const rivalOff = setup();
        rivalOff.channel.receive('photo-status', { enabled: false, reply: true });
        expect(rivalOff.channel.count('photo')).toBe(0);

        const both = setup();
        both.channel.receive('photo-status', { enabled: true, reply: true });
        expect(both.channel.sent.find((m) => m.type === 'photo').data).toEqual({ data: PORTRAIT });
    });

    it('never sends when the player is not using a photo as avatar', () => {
        const { channel } = setup({ portrait: null });
        channel.receive('photo-status', { enabled: true, reply: true });
        expect(channel.count('photo')).toBe(0);
    });

    it('shows the rival photo only with mutual consent and valid data', () => {
        const noConsent = setup({ enabled: false });
        noConsent.channel.receive('photo-status', { enabled: true, reply: true });
        noConsent.channel.receive('photo', { data: PORTRAIT });
        expect(noConsent.shown).toEqual([]);

        const { channel, shown } = setup();
        channel.receive('photo-status', { enabled: true, reply: true });
        channel.receive('photo', { data: 'data:image/png;base64,bad!' });
        expect(shown).toEqual([]);
        channel.receive('photo', { data: PORTRAIT });
        channel.receive('photo', { data: PORTRAIT }); // reenvío: no se repite
        expect(shown).toEqual([PORTRAIT]);
    });

    it('removes the rival photo when they (or you) turn sharing off', () => {
        const { share, channel, shown } = setup();
        channel.receive('photo-status', { enabled: true, reply: true });
        channel.receive('photo', { data: PORTRAIT });
        channel.receive('photo-status', { enabled: false, reply: false });
        expect(shown).toEqual([PORTRAIT, null]);

        channel.receive('photo-status', { enabled: true, reply: true });
        channel.receive('photo', { data: PORTRAIT });
        share.setEnabled(false);
        expect(shown.at(-1)).toBe(null);
    });

    it('hiding the rival photo keeps it hidden (also when it is re-sent)', () => {
        const { share, channel, shown } = setup();
        channel.receive('photo-status', { enabled: true, reply: true });
        channel.receive('photo', { data: PORTRAIT });
        share.hideRivalPhoto();
        channel.receive('photo', { data: PORTRAIT });
        expect(shown).toEqual([PORTRAIT, null]);
    });

    it('a hidden photo can be shown again (🙈 / 👁️ toggle)', () => {
        const channel = fakeChannel();
        const calls = [];
        const share = new PhotoShare(channel, {
            enabled: true,
            getPortrait: () => PORTRAIT,
            onRivalPhoto: (data, info) => calls.push({ data, ...info }),
        });
        channel.receive('photo-status', { enabled: true, reply: true });
        channel.receive('photo', { data: PORTRAIT });
        expect(share.toggleHidden()).toBe(true);
        expect(calls.at(-1)).toEqual({ data: null, available: true, hidden: true });
        expect(share.toggleHidden()).toBe(false);
        expect(calls.at(-1)).toEqual({ data: PORTRAIT, available: true, hidden: false });
    });

    it('a photo that arrives while hidden stays hidden but available', () => {
        const channel = fakeChannel();
        const calls = [];
        const share = new PhotoShare(channel, {
            enabled: true,
            onRivalPhoto: (data, info) => calls.push({ data, ...info }),
        });
        share.hideRivalPhoto();
        channel.receive('photo-status', { enabled: true, reply: true });
        channel.receive('photo', { data: PORTRAIT });
        expect(calls.at(-1)).toEqual({ data: null, available: true, hidden: true });
    });

    it('re-sends the photo when the rival reconnects', () => {
        const { channel } = setup();
        channel.receive('photo-status', { enabled: true, reply: true });
        const before = channel.count('photo');
        channel.receive('rival-joined', {});
        expect(channel.count('photo')).toBe(before + 1);
    });
});
