/**
 * Syncs the rounds of an Online Versus match between both players.
 *
 * Per-round protocol (messages over the OnlineChannel):
 *   1. 'ready'  { round }        → the round starts when both are ready.
 *   2. 'commit' { round, hash }  → when choosing, only the move's fingerprint is sent.
 *   3. 'reveal' { round, choice, salt } → once both have committed, it is revealed.
 * Each side checks that the revealed move matches the received fingerprint,
 * so nobody can change their move after seeing the rival's.
 *
 * Network fault tolerance (broadcast messages can be lost during a drop):
 *   - While something of ours is pending it is resent every RESEND_MS (ready, or commit+reveal).
 *   - If a repeated message arrives from the rival, they did not get ours: it is resent.
 *   - All messages are idempotent (duplicates are ignored).
 *   - Own time limit (setTimeout): if the visual timer freezes (app in the
 *     background), the round still closes as "did not choose in time".
 *
 * Choice -1 = did not choose in time.
 */

/** Deterministic hash (cyrb53). Same on every device and without depending on HTTPS. */
export function hashChoice(text) {
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) {
        const ch = text.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

function randomSalt() {
    const bytes = new Uint32Array(2);
    if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
    else bytes.forEach((_, i) => (bytes[i] = Math.floor(Math.random() * 2 ** 32)));
    return `${bytes[0].toString(36)}${bytes[1].toString(36)}`;
}

const VALID_CHOICES = [-1, 0, 1, 2];
export const RESEND_MS = 2000;
/** Margin over the round duration before closing on time (the visual one usually arrives first). */
export const TIMEOUT_GRACE_MS = 750;

/**
 * @typedef {Object} OnlineMatchOptions
 * @property {() => void} [onRivalReady] The rival pressed PLAY/NEXT
 * @property {(round: number) => void} [onRoundStart] Both ready: the round starts
 * @property {() => void} [onRivalLocked] The rival already chose (without knowing what)
 * @property {(myChoice: number, rivalChoice: number, round: number) => void} [onRoundResolved]
 * @property {(round: number) => void} [onLocalTimeout] Our time ran out without choosing
 * @property {number} [roundDurationMs] Round duration (enables the own time limit)
 * @property {() => string} [salt] Salt generator (injectable for tests)
 * @property {(fn: () => void, ms: number) => any} [setInterval]
 * @property {(id: any) => void} [clearInterval]
 * @property {(fn: () => void, ms: number) => any} [setTimeout]
 * @property {(id: any) => void} [clearTimeout]
 */

export class OnlineMatch {
    /**
     * @param {import('./OnlineChannel.js').OnlineChannel} channel
     * @param {OnlineMatchOptions} [options]
     */
    constructor(
        channel,
        {
            onRivalReady = () => {},
            onRoundStart = () => {},
            onRivalLocked = () => {},
            onRoundResolved = () => {},
            onLocalTimeout = () => {},
            roundDurationMs = null,
            salt = randomSalt,
            setInterval: setIntervalFn = globalThis.setInterval.bind(globalThis),
            clearInterval: clearIntervalFn = globalThis.clearInterval.bind(globalThis),
            setTimeout: setTimeoutFn = globalThis.setTimeout.bind(globalThis),
            clearTimeout: clearTimeoutFn = globalThis.clearTimeout.bind(globalThis),
        } = {}
    ) {
        this.channel = channel;
        this.callbacks = {
            onRivalReady,
            onRoundStart,
            onRivalLocked,
            onRoundResolved,
            onLocalTimeout,
        };
        this.roundDurationMs = roundDurationMs;
        this.makeSalt = salt;
        this.timers = { setIntervalFn, clearIntervalFn, setTimeoutFn, clearTimeoutFn };

        this.round = 0;
        this.meReady = false;
        this.rivalReady = false;
        this.roundTimer = null;
        this.destroyed = false;
        this.resetRoundState();

        this.unsubscribers = [
            channel.on('ready', (data) => this.onReady(data)),
            channel.on('commit', (data) => this.onCommit(data)),
            channel.on('reveal', (data) => this.onReveal(data)),
        ];
        // A single "heartbeat" that resends whatever is pending (sends nothing if nothing is)
        this.pulse = setIntervalFn(() => this.resendPending(), RESEND_MS);
    }

    resetRoundState() {
        this.myChoice = undefined;
        this.mySalt = null;
        this.myHash = null;
        this.rivalHash = null;
        this.rivalChoice = undefined;
        this.revealed = false;
        this.resolved = false;
    }

    // --- SENDING ---

    // `reply: true` marks a reply to a duplicate: replies never trigger
    // another reply, so two clients can never keep bouncing messages back and forth.

    sendReady(round, reply = false) {
        this.channel.send('ready', { round, reply });
    }

    sendCommit(reply = false) {
        this.channel.send('commit', { round: this.round, hash: this.myHash, reply });
    }

    sendReveal() {
        this.channel.send('reveal', {
            round: this.round,
            choice: this.myChoice,
            salt: this.mySalt,
        });
    }

    /** Resends what the rival may not have received. */
    resendPending() {
        if (this.destroyed) return;
        if (this.meReady) {
            this.sendReady(this.round + 1);
        } else if (this.myHash && !this.resolved) {
            this.sendCommit();
            if (this.revealed) this.sendReveal();
        }
    }

    // --- READY FOR THE NEXT ROUND ---

    markReady() {
        if (this.meReady || this.destroyed) return;
        this.meReady = true;
        this.sendReady(this.round + 1);
        this.maybeStartRound();
    }

    onReady(data) {
        const round = data?.round;
        // The rival is still waiting for a round to start that we already started:
        // our 'ready' did not reach them. We repeat it.
        if (round === this.round && this.round > 0) {
            if (!data.reply) this.sendReady(this.round, true);
            return;
        }
        if (round !== this.round + 1 || this.rivalReady) return;
        this.rivalReady = true;
        this.callbacks.onRivalReady();
        this.maybeStartRound();
    }

    maybeStartRound() {
        if (!this.meReady || !this.rivalReady) return;
        this.round += 1;
        this.meReady = false;
        this.rivalReady = false;
        this.resetRoundState();
        this.armRoundTimer();
        this.callbacks.onRoundStart(this.round);
    }

    armRoundTimer() {
        this.clearRoundTimer();
        if (!this.roundDurationMs) return;
        const round = this.round;
        this.roundTimer = this.timers.setTimeoutFn(() => {
            this.roundTimer = null;
            if (this.destroyed || this.round !== round || this.myChoice !== undefined) return;
            this.callbacks.onLocalTimeout(round);
        }, this.roundDurationMs + TIMEOUT_GRACE_MS);
    }

    clearRoundTimer() {
        if (this.roundTimer) this.timers.clearTimeoutFn(this.roundTimer);
        this.roundTimer = null;
    }

    // --- CHOOSE (COMMITMENT) ---

    lock(choice) {
        if (this.destroyed || this.round === 0 || this.myChoice !== undefined) return;
        this.clearRoundTimer();
        this.myChoice = VALID_CHOICES.includes(choice) ? choice : -1;
        this.mySalt = this.makeSalt();
        this.myHash = hashChoice(`${this.round}:${this.myChoice}:${this.mySalt}`);
        this.sendCommit();
        this.maybeReveal();
    }

    onCommit(data) {
        if (data?.round !== this.round) return;
        if (this.rivalHash) {
            // Duplicate: the rival keeps resending because they are missing something of ours
            if (data.reply) return;
            if (this.myHash) this.sendCommit(true);
            if (this.revealed) this.sendReveal();
            return;
        }
        this.rivalHash = String(data.hash);
        this.callbacks.onRivalLocked();
        this.maybeReveal();
    }

    // --- REVEAL ---

    maybeReveal() {
        if (this.revealed || !this.myHash || !this.rivalHash) return;
        this.revealed = true;
        this.sendReveal();
        this.maybeResolve();
    }

    onReveal(data) {
        if (data?.round !== this.round || this.rivalChoice !== undefined || !this.rivalHash) return;
        const choice = Number(data.choice);
        const matches =
            VALID_CHOICES.includes(choice) &&
            hashChoice(`${this.round}:${choice}:${data.salt}`) === this.rivalHash;
        // If it does not match their commitment, the move is invalid (counts as not chosen)
        this.rivalChoice = matches ? choice : -1;
        this.maybeResolve();
    }

    maybeResolve() {
        if (this.resolved || !this.revealed || this.rivalChoice === undefined) return;
        this.resolved = true;
        this.callbacks.onRoundResolved(this.myChoice, this.rivalChoice, this.round);
    }

    /**
     * Stops notifying the scene (already closed) but keeps answering the rival:
     * resends our move if their retries show it did not reach them.
     */
    silence() {
        this.clearRoundTimer();
        Object.keys(this.callbacks).forEach((key) => (this.callbacks[key] = () => {}));
    }

    destroy() {
        if (this.destroyed) return;
        this.destroyed = true;
        this.clearRoundTimer();
        this.timers.clearIntervalFn(this.pulse);
        this.unsubscribers.forEach((off) => off());
        this.unsubscribers = [];
    }
}
