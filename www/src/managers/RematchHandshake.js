/**
 * Rematch agreement between the two players of an online room (GAME OVER screen).
 *
 * Each side that wants a rematch sends 'rematch' { reply }. The rematch starts when
 * both want it. Since messages can be lost:
 *   - While waiting, we resend every RESEND_MS.
 *   - If the rival's request arrives and we want it too, we reply
 *     (reply: true, which never triggers another reply) so they know we accept.
 *   - After starting we keep replying for a while (LINGER_MS): if our last
 *     reply was lost, the rival recovers it with their retries.
 */
export const RESEND_MS = 2000;
export const LINGER_MS = 10000;

export class RematchHandshake {
    /**
     * @param {import('./OnlineChannel.js').OnlineChannel} channel
     * @param {{
     *   onRivalWants?: () => void,
     *   onStart?: () => void,
     *   onRivalLeft?: () => void,
     *   onRivalBack?: () => void,
     *   setInterval?: (fn: () => void, ms: number) => any,
     *   clearInterval?: (id: any) => void,
     *   setTimeout?: (fn: () => void, ms: number) => any,
     * }} [options]
     */
    constructor(
        channel,
        {
            onRivalWants = () => {},
            onStart = () => {},
            onRivalLeft = () => {},
            onRivalBack = () => {},
            setInterval: setIntervalFn = globalThis.setInterval.bind(globalThis),
            clearInterval: clearIntervalFn = globalThis.clearInterval.bind(globalThis),
            setTimeout: setTimeoutFn = globalThis.setTimeout.bind(globalThis),
        } = {}
    ) {
        this.channel = channel;
        this.callbacks = { onRivalWants, onStart, onRivalLeft, onRivalBack };
        this.timers = { setIntervalFn, clearIntervalFn, setTimeoutFn };
        this.meWants = false;
        this.rivalWants = false;
        this.rivalPresent = true;
        this.started = false;
        this.destroyed = false;
        this.pulse = null;

        this.unsubscribers = [
            channel.on('rematch', (data) => this.onRematch(data)),
            channel.on('rival-left', () => {
                this.rivalPresent = false;
                if (!this.started) this.callbacks.onRivalLeft();
            }),
            channel.on('rival-joined', () => {
                this.rivalPresent = true;
                if (!this.started) this.callbacks.onRivalBack();
            }),
        ];
    }

    /** The player pressed REMATCH. */
    request() {
        if (this.meWants || this.destroyed) return;
        this.meWants = true;
        this.channel.send('rematch', { reply: false });
        this.pulse = this.timers.setIntervalFn(() => {
            if (!this.started) this.channel.send('rematch', { reply: false });
        }, RESEND_MS);
        this.maybeStart();
    }

    onRematch(data) {
        if (this.destroyed) return;
        // The rival keeps asking: either our acceptance did not reach them or we haven't accepted yet
        if (this.meWants && !data?.reply) this.channel.send('rematch', { reply: true });
        if (this.rivalWants) return;
        this.rivalWants = true;
        // If we already accepted, the rematch starts now: no need to notify
        if (!this.meWants) this.callbacks.onRivalWants();
        this.maybeStart();
    }

    maybeStart() {
        if (this.started || !this.meWants || !this.rivalWants) return;
        this.started = true;
        this.stopPulse();
        this.callbacks.onStart();
        // Keep replying for a while in case our last reply was lost
        this.timers.setTimeoutFn(() => this.destroy(), LINGER_MS);
    }

    stopPulse() {
        if (this.pulse) this.timers.clearIntervalFn(this.pulse);
        this.pulse = null;
    }

    destroy() {
        if (this.destroyed) return;
        this.destroyed = true;
        this.stopPulse();
        this.unsubscribers.forEach((off) => off());
        this.unsubscribers = [];
    }
}
