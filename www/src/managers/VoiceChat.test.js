const { VoiceChat, VOICE_COOLDOWN_MS, VOICE_MIN_RECEIVE_GAP_MS } = require('./VoiceChat.js');
const {
    encodePcm16,
    decodePcm16,
    downsample,
    upsample,
    isValidClip,
    peakLevel,
    VOICE_SAMPLE_RATE,
    VOICE_MAX_BASE64,
} = require('./VoiceClip.js');

/** Canal falso: guarda lo enviado y permite simular mensajes del rival. */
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

const clip = (ms = 1000) => ({
    data: encodePcm16(new Float32Array((VOICE_SAMPLE_RATE * ms) / 1000).fill(0.25)),
    rate: VOICE_SAMPLE_RATE,
    ms,
});

function setup({ enabled = true, rivalEnabled = true } = {}) {
    let time = 10_000;
    const channel = fakeChannel();
    const played = [];
    const voice = new VoiceChat(channel, {
        enabled,
        now: () => time,
        onPlay: (c) => played.push(c),
    });
    if (rivalEnabled) channel.receive('voice-status', { enabled: true, reply: true });
    return { voice, channel, played, advance: (ms) => (time += ms) };
}

describe('VoiceClip format', () => {
    it('round-trips 16-bit PCM through base64', () => {
        const input = Float32Array.from([0, 0.5, -0.5, 0.999, -1]);
        const output = decodePcm16(encodePcm16(input));
        output.forEach((value, i) => expect(value).toBeCloseTo(input[i], 3));
    });

    it('a full 5 s clip fits easily in a Supabase Free message (256 KB)', () => {
        const full = clip(5000);
        expect(isValidClip(full)).toBe(true);
        expect(full.data.length).toBeLessThan(120_000);
        expect(VOICE_MAX_BASE64).toBeLessThan(256 * 1024);
    });

    it('resamples to 8 kHz for sending and back up for playing', () => {
        expect(downsample(new Float32Array(48000), 48000).length).toBe(8000);
        expect(upsample(new Float32Array(8000), 8000, 44100).length).toBe(44100);
    });

    it('measures the peak level for the TEST MIC meter (1 = saturated)', () => {
        expect(peakLevel(Float32Array.from([0, 0.2, -0.6, 0.1]))).toBeCloseTo(0.6);
        expect(peakLevel(Float32Array.from([1.8, -2]))).toBe(1);
        expect(peakLevel(new Float32Array(0))).toBe(0);
    });

    it('rejects clips that are too long, too big or malformed', () => {
        expect(isValidClip({ ...clip(), ms: 9000 })).toBe(false);
        expect(isValidClip({ ...clip(), rate: 44100 })).toBe(false);
        expect(isValidClip({ ...clip(), data: 'x'.repeat(VOICE_MAX_BASE64 + 1) })).toBe(false);
        expect(isValidClip({ data: 42 })).toBe(false);
        expect(isValidClip(null)).toBe(false);
    });
});

describe('VoiceChat protections', () => {
    it('announces its state when the match starts and answers the rival once', () => {
        const channel = fakeChannel();
        new VoiceChat(channel, { enabled: false });
        expect(channel.sent[0]).toEqual({
            type: 'voice-status',
            data: { enabled: false, reply: false },
        });

        channel.receive('voice-status', { enabled: true, reply: false });
        expect(channel.sent[1].data).toEqual({ enabled: false, reply: true });
        channel.receive('voice-status', { enabled: true, reply: true }); // una respuesta no se contesta
        expect(channel.count('voice-status')).toBe(2);
    });

    it('is off by default: you can only send when BOTH players turned it on', () => {
        expect(setup({ enabled: false }).voice.canSend()).toBe(false);
        expect(setup({ rivalEnabled: false }).voice.canSend()).toBe(false);
        expect(setup().voice.canSend()).toBe(true);
    });

    it('sends one clip and then forces a pause before the next one', () => {
        const { voice, channel, advance } = setup();
        expect(voice.beginRecording()).toBe(true);
        expect(voice.beginRecording()).toBe(false); // ya grabando
        expect(voice.finishRecording(clip())).toBe(true);
        expect(channel.count('voice')).toBe(1);

        expect(voice.canSend()).toBe(false);
        advance(VOICE_COOLDOWN_MS);
        expect(voice.canSend()).toBe(true);
    });

    it('does not send if the rival turned voice off while you were recording', () => {
        const { voice, channel } = setup();
        voice.beginRecording();
        channel.receive('voice-status', { enabled: false, reply: false });
        expect(voice.finishRecording(clip())).toBe(false);
        expect(channel.count('voice')).toBe(0);
    });

    it('plays the rival only if you have voice on and did not mute them', () => {
        const off = setup({ enabled: false });
        off.channel.receive('voice', clip());
        expect(off.played).toHaveLength(0);

        const on = setup();
        on.channel.receive('voice', clip());
        expect(on.played).toHaveLength(1);

        on.voice.toggleRivalMute();
        on.advance(VOICE_MIN_RECEIVE_GAP_MS);
        on.channel.receive('voice', clip());
        expect(on.played).toHaveLength(1); // silenciado
    });

    it('drops invalid clips and floods of clips', () => {
        const { channel, played, advance } = setup();
        channel.receive('voice', { ...clip(), ms: 60_000 });
        expect(played).toHaveLength(0);

        channel.receive('voice', clip());
        channel.receive('voice', clip()); // demasiado seguido
        expect(played).toHaveLength(1);
        advance(VOICE_MIN_RECEIVE_GAP_MS);
        channel.receive('voice', clip());
        expect(played).toHaveLength(2);
    });

    it('re-announces its state when the rival reconnects', () => {
        const { channel } = setup();
        const before = channel.count('voice-status');
        channel.receive('rival-joined', {});
        expect(channel.count('voice-status')).toBe(before + 1);
    });

    it('stops listening after destroy', () => {
        const { voice, channel, played } = setup();
        voice.destroy();
        channel.receive('voice', clip());
        expect(played).toHaveLength(0);
    });
});
