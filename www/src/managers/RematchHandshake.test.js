const { RematchHandshake, RESEND_MS, LINGER_MS } = require('./RematchHandshake.js');
const { OnlineChannel } = require('./OnlineChannel.js');

/** Dos canales unidos con cola; `drop` permite perder mensajes de un lado. */
function createLinkedChannels() {
    const queue = [];
    class Linked extends OnlineChannel {
        send(type, data) {
            if (this.drop?.(type, data)) return;
            queue.push(() => this.peer.receive(type, data));
        }
    }
    const a = new Linked();
    const b = new Linked();
    a.peer = b;
    b.peer = a;
    return {
        a,
        b,
        flush: () => {
            while (queue.length) queue.shift()();
        },
    };
}

function setup() {
    const { a, b, flush } = createLinkedChannels();
    const events = { a: [], b: [] };
    const make = (channel, log) =>
        new RematchHandshake(channel, {
            onRivalWants: () => log.push('rival-wants'),
            onStart: () => log.push('start'),
            onRivalLeft: () => log.push('rival-left'),
            onRivalBack: () => log.push('rival-back'),
        });
    return { a, b, flush, events, ha: make(a, events.a), hb: make(b, events.b) };
}

describe('RematchHandshake', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('starts on both sides only when both players accept', () => {
        const { ha, hb, flush, events } = setup();

        ha.request();
        flush();
        expect(events.a).toEqual([]);
        expect(events.b).toEqual(['rival-wants']);

        hb.request();
        flush();
        expect(events.a).toEqual(['start']);
        expect(events.b).toEqual(['rival-wants', 'start']);
    });

    it('recovers when the acceptance message is lost', () => {
        const { a, b, ha, hb, flush, events } = setup();
        ha.request();
        flush();

        // La aceptación de B se pierde: B ya empezó, A sigue esperando
        b.drop = () => true;
        hb.request();
        flush();
        expect(events.b).toContain('start');
        expect(events.a).not.toContain('start');

        // Vuelve la red: el reintento de A recibe la respuesta de B (que sigue escuchando)
        b.drop = null;
        jest.advanceTimersByTime(RESEND_MS);
        flush();
        expect(events.a).toEqual(['start']);
        expect(a.closed).toBe(false);
    });

    it('replies never trigger another reply (no message ping-pong)', () => {
        const { a, b, ha, hb, flush } = setup();
        const sentA = jest.spyOn(a, 'send');
        const sentB = jest.spyOn(b, 'send');
        ha.request();
        hb.request();
        flush();
        flush();
        expect(sentA.mock.calls.length + sentB.mock.calls.length).toBeLessThanOrEqual(4);
    });

    it('reports when the rival leaves and comes back, and stops after starting', () => {
        const { a, ha, hb, flush, events } = setup();
        a.receive('rival-left');
        a.receive('rival-joined');
        expect(events.a).toEqual(['rival-left', 'rival-back']);

        ha.request();
        hb.request();
        flush();
        jest.advanceTimersByTime(LINGER_MS);
        a.receive('rematch', { reply: false });
        expect(events.a).toEqual(['rival-left', 'rival-back', 'start']);
        expect(ha.destroyed).toBe(true);
    });

    it('stops resending once destroyed', () => {
        const { a, ha } = setup();
        const sent = jest.spyOn(a, 'send');
        ha.request();
        ha.destroy();
        jest.advanceTimersByTime(RESEND_MS * 3);
        expect(sent).toHaveBeenCalledTimes(1);
    });
});
