/**
 * Communication channel between the two players of Online Versus mode.
 *
 * The scene only knows this interface (`send`, `on`, `close`). Today it uses
 * `LocalOnlineChannel`, which simulates the rival; when a real backend exists
 * (WebSocket, Firebase, Supabase Realtime...) it is enough to create another class that
 * extends `OnlineChannel` and return it from `createOnlineChannel`.
 */
export class OnlineChannel {
    constructor() {
        this.handlers = {};
        this.closed = false;
    }

    /** Registers a listener for the rival's messages. Returns a function to remove it. */
    on(type, handler) {
        (this.handlers[type] ||= []).push(handler);
        return () => {
            this.handlers[type] = (this.handlers[type] || []).filter((h) => h !== handler);
        };
    }

    /** Sends a message to the rival. Subclasses implement the transport. */
    send(_type, _payload) {
        throw new Error('OnlineChannel.send() must be implemented in a subclass');
    }

    /** Delivers a message received from the rival to the registered listeners. */
    receive(type, payload) {
        if (this.closed) return;
        (this.handlers[type] || []).forEach((handler) => handler(payload));
    }

    close() {
        this.closed = true;
        this.handlers = {};
    }
}

/** Simulated rival: sometimes answers your emojis with one of its own. */
export class LocalOnlineChannel extends OnlineChannel {
    constructor({ emojis = [], replyChance = 0.6, random = Math.random } = {}) {
        super();
        this.emojis = emojis;
        this.replyChance = replyChance;
        this.random = random;
        this.timers = new Set();
    }

    send(type, _payload) {
        if (this.closed || type !== 'emoji' || this.emojis.length === 0) return;
        if (this.random() > this.replyChance) return;

        const emoji = this.emojis[Math.floor(this.random() * this.emojis.length)];
        const delay = 800 + Math.floor(this.random() * 1200);
        const timer = setTimeout(() => {
            this.timers.delete(timer);
            this.receive('emoji', { emoji });
        }, delay);
        this.timers.add(timer);
    }

    close() {
        this.timers.forEach((timer) => clearTimeout(timer));
        this.timers.clear();
        super.close();
    }
}

export function createOnlineChannel(options) {
    return new LocalOnlineChannel(options);
}
