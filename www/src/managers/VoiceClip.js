/**
 * Short voice messages (walkie-talkie) for Online Versus.
 *
 * Format: uncompressed audio (16-bit PCM, mono) at 8 kHz, in base64.
 * - 5 s = 40,000 samples = 80 KB → ~107 KB in base64 (Supabase Free allows 256 KB).
 * - Plays the same on iPhone, Android and browser (without depending on codecs
 *   that each system records differently).
 * - 8 kHz sounds like a radio / walkie-talkie: fits the retro style.
 *
 * Recording and playback use Web Audio. Playback uses the
 * game's audio context (Phaser), which is already unlocked by the first
 * tap: that way iPhone does not block audio that arrives without the player tapping anything.
 */

export const VOICE_SAMPLE_RATE = 8000;
export const VOICE_MAX_MS = 5000;
/** Margin when validating what is received (recording rounding). */
const MAX_ACCEPTED_MS = VOICE_MAX_MS + 500;
/** Maximum accepted base64 size (5.5 s at 8 kHz in 16 bits). */
export const VOICE_MAX_BASE64 =
    Math.ceil((((VOICE_SAMPLE_RATE * MAX_ACCEPTED_MS) / 1000) * 2 * 4) / 3) + 8;

/**
 * Lowers the sample rate by averaging (works as a simple low-pass filter).
 * @param {Float32Array} input
 * @param {number} inputRate
 * @param {number} [outputRate]
 * @returns {Float32Array}
 */
export function downsample(input, inputRate, outputRate = VOICE_SAMPLE_RATE) {
    if (outputRate >= inputRate) return Float32Array.from(input);
    const ratio = inputRate / outputRate;
    const length = Math.floor(input.length / ratio);
    const output = new Float32Array(length);
    for (let i = 0; i < length; i++) {
        const start = Math.floor(i * ratio);
        const end = Math.min(input.length, Math.floor((i + 1) * ratio));
        let sum = 0;
        for (let j = start; j < end; j++) sum += input[j];
        output[i] = end > start ? sum / (end - start) : 0;
    }
    return output;
}

/**
 * Raises the sample rate (linear interpolation) to play in the game's
 * audio context (some browsers do not accept 8 kHz buffers).
 * @param {Float32Array} input
 * @param {number} inputRate
 * @param {number} outputRate
 * @returns {Float32Array}
 */
export function upsample(input, inputRate, outputRate) {
    if (outputRate <= inputRate || input.length === 0) return Float32Array.from(input);
    const ratio = outputRate / inputRate;
    const length = Math.floor(input.length * ratio);
    const output = new Float32Array(length);
    for (let i = 0; i < length; i++) {
        const pos = i / ratio;
        const a = Math.floor(pos);
        const b = Math.min(a + 1, input.length - 1);
        const t = pos - a;
        output[i] = input[a] * (1 - t) + input[b] * t;
    }
    return output;
}

const toBase64 = (bytes) => {
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64'); // tests
    let binary = '';
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
        binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + CHUNK)));
    }
    return btoa(binary);
};

const fromBase64 = (text) => {
    if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(text, 'base64'));
    const binary = atob(text);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
};

/**
 * Float [-1, 1] → 16-bit little-endian PCM → base64.
 * @param {Float32Array} samples
 */
export function encodePcm16(samples) {
    const view = new DataView(new ArrayBuffer(samples.length * 2));
    samples.forEach((value, i) => {
        const clamped = Math.max(-1, Math.min(1, value));
        view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    });
    return toBase64(new Uint8Array(view.buffer));
}

/**
 * base64 → 16-bit PCM → Float [-1, 1].
 * @param {string} data
 * @returns {Float32Array}
 */
export function decodePcm16(data) {
    const bytes = fromBase64(data);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const output = new Float32Array(Math.floor(bytes.byteLength / 2));
    for (let i = 0; i < output.length; i++) output[i] = view.getInt16(i * 2, true) / 0x8000;
    return output;
}

/**
 * Is it an acceptable voice message? (protects against huge or malformed audio)
 * @param {any} clip { data, rate, ms }
 */
export function isValidClip(clip) {
    return Boolean(
        clip &&
        typeof clip.data === 'string' &&
        clip.data.length > 0 &&
        clip.data.length <= VOICE_MAX_BASE64 &&
        clip.rate === VOICE_SAMPLE_RATE &&
        Number.isFinite(clip.ms) &&
        clip.ms > 0 &&
        clip.ms <= MAX_ACCEPTED_MS
    );
}

/** Volume peak of an audio chunk (0 = silence, 1 = clipped). */
export function peakLevel(samples) {
    let peak = 0;
    for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
    return Math.min(1, peak);
}

/** Audio context: the game's (already unlocked) or a new one. */
export function getAudioContext(scene) {
    const shared = scene?.sound?.context;
    if (shared) return shared;
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    return AudioCtx ? new AudioCtx() : null;
}

/** Can this device record voice? */
export function canRecordVoice() {
    return Boolean(
        globalThis.navigator?.mediaDevices?.getUserMedia &&
        (globalThis.AudioContext || globalThis.webkitAudioContext)
    );
}

/**
 * Records a voice message of up to VOICE_MAX_MS.
 * Asks for the microphone only when called and releases it when done.
 */
export class VoiceRecorder {
    /**
     * @param {AudioContext} context
     * @param {{ gain?: number, onLevel?: (peak: number) => void }} [options]
     *   gain: microphone gain (1 = normal). onLevel: 0–1 peak of each recorded chunk
     *   (for the "TEST MIC" meter; 1 = clipped).
     */
    constructor(context, { gain = 1, onLevel = null } = {}) {
        this.context = context;
        this.gain = gain;
        this.onLevel = onLevel;
        this.stream = null;
        this.nodes = [];
        this.chunks = [];
        this.timer = null;
        this.finish = null;
        this.startedAt = 0;
    }

    /**
     * Starts recording. Resolves when finished (time limit or `stop()`).
     * Rejects if the player denies the microphone.
     * @returns {Promise<{ data: string, rate: number, ms: number }>}
     */
    async record(maxMs = VOICE_MAX_MS) {
        const context = this.context;
        // iPhone: the context may be suspended; resume inside the tap
        const resumed = context.state === 'suspended' ? context.resume() : null;
        this.stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        await resumed;

        const source = context.createMediaStreamSource(this.stream);
        const level = context.createGain();
        level.gain.value = this.gain; // MIC LEVEL setting
        const processor = context.createScriptProcessor(4096, 1, 1);
        const silent = context.createGain();
        silent.gain.value = 0; // it must be connected to the output to work, but without sound
        processor.onaudioprocess = (event) => {
            const chunk = new Float32Array(event.inputBuffer.getChannelData(0));
            this.chunks.push(chunk);
            this.onLevel?.(peakLevel(chunk));
        };
        source.connect(level);
        level.connect(processor);
        processor.connect(silent);
        silent.connect(context.destination);
        this.nodes = [source, level, processor, silent];
        this.startedAt = Date.now();

        return new Promise((resolve) => {
            this.finish = () => {
                const ms = Math.min(maxMs, Date.now() - this.startedAt);
                const merged = new Float32Array(this.chunks.reduce((n, c) => n + c.length, 0));
                let offset = 0;
                this.chunks.forEach((chunk) => {
                    merged.set(chunk, offset);
                    offset += chunk.length;
                });
                const limit = Math.floor((context.sampleRate * maxMs) / 1000);
                const samples = downsample(merged.subarray(0, limit), context.sampleRate);
                this.release();
                resolve({ data: encodePcm16(samples), rate: VOICE_SAMPLE_RATE, ms });
            };
            this.timer = setTimeout(() => this.stop(), maxMs);
        });
    }

    /** Stops before the limit. */
    stop() {
        const finish = this.finish;
        this.finish = null;
        finish?.();
    }

    /** Releases the microphone (the phone's recording indicator turns off). */
    release() {
        clearTimeout(this.timer);
        this.timer = null;
        this.nodes.forEach((node) => {
            try {
                node.disconnect();
            } catch {
                // already disconnected
            }
        });
        this.nodes = [];
        this.stream?.getTracks().forEach((track) => track.stop());
        this.stream = null;
        this.chunks = [];
    }
}

/**
 * Plays a received voice message.
 * @param {AudioContext} context
 * @param {{ data: string, rate: number }} clip
 * @param {number} [volume] 1 = normal
 * @returns {AudioBufferSourceNode | null}
 */
export function playVoiceClip(context, clip, volume = 1) {
    if (!context || !isValidClip(clip)) return null;
    const samples = upsample(decodePcm16(clip.data), clip.rate, context.sampleRate);
    if (samples.length === 0) return null;
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.getChannelData(0).set(samples);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = volume; // RIVAL VOLUME setting
    source.connect(gain);
    gain.connect(context.destination);
    if (context.state === 'suspended') context.resume();
    source.start();
    return source;
}
