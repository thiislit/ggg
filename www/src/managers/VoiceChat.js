import { isValidClip } from './VoiceClip.js';

/** Mandatory pause between two of your messages. */
export const VOICE_COOLDOWN_MS = 3000;
/** Minimum between two received messages (protects against a rival flooding the room). */
export const VOICE_MIN_RECEIVE_GAP_MS = 2000;

/**
 * Voice message rules in Online Versus (no drawing or microphone:
 * the caller injects those, so it can be fully tested).
 *
 * Protections:
 * - Each player turns it on separately (off by default).
 * - You can only send if the rival ALSO has it on.
 * - You only hear the rival if you have it on and did not mute them.
 * - Max 5 s per message, 3 s pause between messages, and invalid or
 *   too-frequent audio is discarded.
 * - Nothing is saved: the audio goes straight to the rival through the room and plays.
 *
 * Messages through the room:
 * - 'voice-status' { enabled, reply }  ← each player's status (with reply, like the rematch)
 * - 'voice'        { data, rate, ms }  ← the audio
 */
export class VoiceChat {
    /**
     * @param {any} channel OnlineChannel (send/on)
     * @param {{
     *   enabled?: boolean,
     *   now?: () => number,
     *   onPlay?: (clip: any) => void,
     *   onChange?: (state: any) => void,
     * }} [options]
     */
    constructor(
        channel,
        { enabled = false, now = Date.now, onPlay = () => {}, onChange = () => {} } = {}
    ) {
        this.channel = channel;
        this.enabled = enabled;
        this.now = now;
        this.onPlay = onPlay;
        this.onChange = onChange;
        this.rivalEnabled = false;
        this.rivalMuted = false;
        this.recording = false;
        this.cooldownUntil = 0;
        this.lastReceivedAt = -Infinity;
        this.unsubscribers = [
            channel.on('voice-status', (data) => this.onStatus(data)),
            channel.on('voice', (clip) => this.onClip(clip)),
            // The rival came back after a drop: tell them our status again
            channel.on('rival-joined', () => this.announce()),
        ];
        this.announce();
    }

    /** Status for drawing the buttons. */
    get state() {
        return {
            enabled: this.enabled,
            rivalEnabled: this.rivalEnabled,
            rivalMuted: this.rivalMuted,
            recording: this.recording,
            coolingDown: this.now() < this.cooldownUntil,
            canSend: this.canSend(),
        };
    }

    canSend() {
        return (
            this.enabled && this.rivalEnabled && !this.recording && this.now() >= this.cooldownUntil
        );
    }

    announce(reply = false) {
        this.channel.send('voice-status', { enabled: this.enabled, reply });
    }

    onStatus(data) {
        this.rivalEnabled = Boolean(data?.enabled);
        if (!data?.reply) this.announce(true); // reply so the other one knows ours
        this.changed();
    }

    setEnabled(enabled) {
        if (this.enabled === Boolean(enabled)) return;
        this.enabled = Boolean(enabled);
        this.announce();
        this.changed();
    }

    toggleRivalMute() {
        this.rivalMuted = !this.rivalMuted;
        this.changed();
        return this.rivalMuted;
    }

    /** Started recording (only if allowed). */
    beginRecording() {
        if (!this.canSend()) return false;
        this.recording = true;
        this.changed();
        return true;
    }

    /** Finished recording: sends the audio (or nothing if cancelled) and starts the pause. */
    finishRecording(clip) {
        if (!this.recording) return false;
        this.recording = false;
        this.cooldownUntil = this.now() + VOICE_COOLDOWN_MS;
        const sent = Boolean(clip && isValidClip(clip) && this.rivalEnabled && this.enabled);
        if (sent) this.channel.send('voice', { data: clip.data, rate: clip.rate, ms: clip.ms });
        this.changed();
        return sent;
    }

    /** Recording was cancelled (e.g. microphone denied): no pause. */
    cancelRecording() {
        if (!this.recording) return;
        this.recording = false;
        this.changed();
    }

    onClip(clip) {
        if (!this.enabled || this.rivalMuted || !isValidClip(clip)) return false;
        const now = this.now();
        if (now - this.lastReceivedAt < VOICE_MIN_RECEIVE_GAP_MS) return false;
        this.lastReceivedAt = now;
        this.onPlay(clip);
        return true;
    }

    changed() {
        this.onChange(this.state);
    }

    destroy() {
        this.unsubscribers.forEach((off) => off());
        this.unsubscribers = [];
        this.onPlay = () => {};
        this.onChange = () => {};
    }
}
