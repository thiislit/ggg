/**
 * Mensajes de voz cortos (walkie-talkie) para Online Versus.
 *
 * Formato: audio sin comprimir (PCM de 16 bits, mono) a 8 kHz, en base64.
 * - 5 s = 40.000 muestras = 80 KB → ~107 KB en base64 (Supabase Free admite 256 KB).
 * - Se reproduce igual en iPhone, Android y navegador (sin depender de códecs
 *   que cada sistema graba distinto).
 * - 8 kHz suena a radio / walkie-talkie: encaja con el estilo retro.
 *
 * La grabación y la reproducción usan Web Audio. Para reproducir se usa el
 * contexto de audio del juego (Phaser), que ya está desbloqueado por el primer
 * toque: así iPhone no bloquea el audio que llega sin que el jugador toque nada.
 */

export const VOICE_SAMPLE_RATE = 8000;
export const VOICE_MAX_MS = 5000;
/** Margen al validar lo recibido (redondeos de la grabación). */
const MAX_ACCEPTED_MS = VOICE_MAX_MS + 500;
/** Tamaño máximo en base64 que se acepta (5,5 s a 8 kHz en 16 bits). */
export const VOICE_MAX_BASE64 =
    Math.ceil((((VOICE_SAMPLE_RATE * MAX_ACCEPTED_MS) / 1000) * 2 * 4) / 3) + 8;

/**
 * Reduce la frecuencia de muestreo promediando (sirve de filtro paso bajo simple).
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
 * Sube la frecuencia de muestreo (interpolación lineal) para reproducir en el contexto
 * de audio del juego (algunos navegadores no aceptan buffers de 8 kHz).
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
 * Float [-1, 1] → PCM 16 bits little-endian → base64.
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
 * base64 → PCM 16 bits → Float [-1, 1].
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
 * ¿Es un mensaje de voz aceptable? (protege de audios gigantes o mal formados)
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

/** Pico de volumen de un trozo de audio (0 = silencio, 1 = saturado). */
export function peakLevel(samples) {
    let peak = 0;
    for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
    return Math.min(1, peak);
}

/** Contexto de audio: el del juego (ya desbloqueado) o uno nuevo. */
export function getAudioContext(scene) {
    const shared = scene?.sound?.context;
    if (shared) return shared;
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    return AudioCtx ? new AudioCtx() : null;
}

/** ¿Este dispositivo puede grabar voz? */
export function canRecordVoice() {
    return Boolean(
        globalThis.navigator?.mediaDevices?.getUserMedia &&
        (globalThis.AudioContext || globalThis.webkitAudioContext)
    );
}

/**
 * Graba un mensaje de voz de hasta VOICE_MAX_MS.
 * Pide el micrófono solo al llamarla y lo suelta al terminar.
 */
export class VoiceRecorder {
    /**
     * @param {AudioContext} context
     * @param {{ gain?: number, onLevel?: (peak: number) => void }} [options]
     *   gain: ganancia del micrófono (1 = normal). onLevel: pico 0–1 de cada trozo grabado
     *   (para el medidor de "TEST MIC"; 1 = saturado).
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
     * Empieza a grabar. Se resuelve al terminar (límite de tiempo o `stop()`).
     * Rechaza si el jugador niega el micrófono.
     * @returns {Promise<{ data: string, rate: number, ms: number }>}
     */
    async record(maxMs = VOICE_MAX_MS) {
        const context = this.context;
        // iPhone: el contexto puede estar pausado; reanudar dentro del toque
        const resumed = context.state === 'suspended' ? context.resume() : null;
        this.stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        await resumed;

        const source = context.createMediaStreamSource(this.stream);
        const level = context.createGain();
        level.gain.value = this.gain; // ajuste MIC LEVEL
        const processor = context.createScriptProcessor(4096, 1, 1);
        const silent = context.createGain();
        silent.gain.value = 0; // hay que conectarlo a la salida para que funcione, pero sin sonar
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

    /** Termina antes del límite. */
    stop() {
        const finish = this.finish;
        this.finish = null;
        finish?.();
    }

    /** Suelta el micrófono (el indicador de grabación del teléfono se apaga). */
    release() {
        clearTimeout(this.timer);
        this.timer = null;
        this.nodes.forEach((node) => {
            try {
                node.disconnect();
            } catch {
                // ya desconectado
            }
        });
        this.nodes = [];
        this.stream?.getTracks().forEach((track) => track.stop());
        this.stream = null;
        this.chunks = [];
    }
}

/**
 * Reproduce un mensaje de voz recibido.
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
    gain.gain.value = volume; // ajuste RIVAL VOLUME
    source.connect(gain);
    gain.connect(context.destination);
    if (context.state === 'suspended') context.resume();
    source.start();
    return source;
}
