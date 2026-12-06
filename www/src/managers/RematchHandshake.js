/**
 * Acuerdo de revancha entre los dos jugadores de una sala online (pantalla GAME OVER).
 *
 * Cada lado que quiere revancha envía 'rematch' { reply }. La revancha empieza cuando
 * ambos la quieren. Como los mensajes pueden perderse:
 *   - Mientras esperamos, reenviamos cada RESEND_MS.
 *   - Si nos llega la petición del rival y nosotros también queremos, le respondemos
 *     (reply: true, que nunca genera otra respuesta) para que sepa que aceptamos.
 *   - Tras empezar seguimos respondiendo un rato (LINGER_MS): si nuestra última
 *     respuesta se perdió, el rival la recupera con sus reintentos.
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

    /** El jugador pulsó REMATCH. */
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
        // El rival sigue pidiendo: o no le llegó nuestra aceptación o aún no aceptamos
        if (this.meWants && !data?.reply) this.channel.send('rematch', { reply: true });
        if (this.rivalWants) return;
        this.rivalWants = true;
        // Si nosotros ya aceptamos, la revancha empieza ya: no hace falta avisar
        if (!this.meWants) this.callbacks.onRivalWants();
        this.maybeStart();
    }

    maybeStart() {
        if (this.started || !this.meWants || !this.rivalWants) return;
        this.started = true;
        this.stopPulse();
        this.callbacks.onStart();
        // Seguir respondiendo un rato por si nuestra última respuesta se perdió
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
