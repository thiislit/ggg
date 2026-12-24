import { OnlineChannel } from './OnlineChannel.js';
import { ONLINE_CONFIG, isOnlineConfigured } from '../data/onlineConfig.js';

const CHANNEL_PREFIX = 'rps-room-';
const SUBSCRIBE_TIMEOUT_MS = 10000;
const FIRST_SYNC_TIMEOUT_MS = 2500;
export const ROOM_CODE_LENGTH = 5;
export const MAX_PLAYERS = 2;

let cachedClient = null;

/** Supabase client (library loaded in index.html as the global `supabase`). */
export function getSupabaseClient() {
    if (cachedClient) return cachedClient;
    const lib = globalThis.supabase;
    if (!isOnlineConfigured() || !lib?.createClient) return null;
    cachedClient = lib.createClient(ONLINE_CONFIG.SUPABASE_URL, ONLINE_CONFIG.SUPABASE_ANON_KEY);
    return cachedClient;
}

/** Numeric room code, e.g. "48213". */
export function generateRoomCode(random = Math.random) {
    const min = 10 ** (ROOM_CODE_LENGTH - 1);
    return String(min + Math.floor(random() * 9 * min));
}

function generatePlayerId() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Public player data the rival sees. */
export function createPlayerProfile({ name, avatar, species, planet }) {
    return { id: generatePlayerId(), name, avatar, species, planet };
}

/**
 * Real channel between two players using Supabase Realtime:
 * - Presence: know who is in the room (2 players max).
 * - Broadcast: game messages (emojis and the moves).
 * No database tables needed.
 *
 * Local events it emits (via `on`): 'rival-joined', 'rival-left', 'room-full'
 * and 'connection' { connected } when the connection is lost or recovered.
 * A rival who comes back after a drop (same id) emits 'rival-joined' again.
 */
export class SupabaseOnlineChannel extends OnlineChannel {
    constructor({ client, roomCode, profile, now = Date.now }) {
        super();
        this.client = client;
        this.roomCode = roomCode;
        this.profile = profile;
        this.now = now;
        this.channel = null;
        this.entered = false;
        this.rival = null;
        this.pendingFirstSync = null;
        this.connected = true;
        this.trackedMeta = null;
        /** @type {(() => void) | null} */
        this.pendingOthers = null;
    }

    /**
     * Connects to the room WITHOUT announcing itself yet and returns who is inside.
     * That way the lobby can decide: room taken, empty or full.
     */
    connect() {
        return new Promise((resolve, reject) => {
            let subscribed = false;
            let firstSyncTimer = null;
            const subscribeTimer = setTimeout(() => {
                fail(new Error('TIMEOUT'));
            }, SUBSCRIBE_TIMEOUT_MS);

            const done = () => {
                clearTimeout(subscribeTimer);
                clearTimeout(firstSyncTimer);
                this.pendingFirstSync = null;
            };
            const succeed = () => {
                if (!this.pendingFirstSync) return;
                done();
                resolve(this.getOthers());
            };
            const fail = (error) => {
                if (!this.pendingFirstSync) return;
                done();
                reject(error);
            };
            this.pendingFirstSync = { succeed };

            this.channel = this.client.channel(`${CHANNEL_PREFIX}${this.roomCode}`, {
                config: {
                    broadcast: { self: false },
                    presence: { key: this.profile.id },
                },
            });

            this.channel.on('presence', { event: 'sync' }, () => this.handleSync());
            this.channel.on('broadcast', { event: 'msg' }, ({ payload }) => {
                if (payload?.type) this.receive(payload.type, payload.data);
            });

            this.channel.subscribe((status) => {
                if (this.closed) return;
                if (status === 'SUBSCRIBED') {
                    if (!subscribed) {
                        subscribed = true;
                        // If the room is empty no 'sync' may arrive: we don't wait forever.
                        firstSyncTimer = setTimeout(succeed, FIRST_SYNC_TIMEOUT_MS);
                    } else {
                        this.onReconnected();
                    }
                } else if (
                    status === 'CHANNEL_ERROR' ||
                    status === 'TIMED_OUT' ||
                    status === 'CLOSED'
                ) {
                    if (this.pendingFirstSync) fail(new Error(status));
                    else this.onDisconnected();
                }
            });
        });
    }

    /** Announces itself in the room: from here on the rival sees us. */
    async enter() {
        if (!this.channel || this.closed) return;
        // Kept so we can announce ourselves the same way (same joinedAt) after a reconnection
        this.trackedMeta = { ...this.profile, joinedAt: this.now() };
        await this.channel.track(this.trackedMeta);
        this.entered = true;
        this.handleSync();
    }

    /**
     * Supabase reconnects on its own and re-enters the channel, but does NOT announce
     * presence again: we must track again or the rival would consider us disconnected.
     */
    onReconnected() {
        if (!this.connected) {
            this.connected = true;
            this.receive('connection', { connected: true });
        }
        if (this.entered && this.trackedMeta) {
            Promise.resolve(this.channel?.track(this.trackedMeta)).catch(() => {});
        }
    }

    onDisconnected() {
        if (!this.connected) return;
        this.connected = false;
        this.receive('connection', { connected: false });
    }

    /** Room members sorted by arrival (the first one is the host). */
    getMembers() {
        const state = this.channel?.presenceState?.() || {};
        return Object.values(state)
            .map((metas) => metas?.[0])
            .filter((member) => member?.id)
            .sort((a, b) => a.joinedAt - b.joinedAt || String(a.id).localeCompare(String(b.id)));
    }

    getOthers() {
        return this.getMembers().filter((member) => member.id !== this.profile.id);
    }

    /**
     * Waits up to `timeoutMs` for someone to appear in the room (without announcing).
     * Useful when joining right after the host created the room: their presence
     * may take a moment to propagate and the first list may arrive empty.
     * @returns {Promise<any[]>} the members present (empty if nobody appeared in time)
     */
    waitForOthers(timeoutMs) {
        const others = this.getOthers();
        if (others.length > 0 || this.closed) return Promise.resolve(others);
        return new Promise((resolve) => {
            const finish = () => {
                clearTimeout(timer);
                this.pendingOthers = null;
                resolve(this.closed ? [] : this.getOthers());
            };
            const timer = setTimeout(finish, timeoutMs);
            this.pendingOthers = () => {
                if (this.getOthers().length > 0) finish();
            };
        });
    }

    handleSync() {
        if (this.pendingFirstSync) {
            this.pendingFirstSync.succeed();
            return;
        }
        this.pendingOthers?.();
        if (!this.entered || this.closed) return;

        const members = this.getMembers();
        const players = members.slice(0, MAX_PLAYERS);
        const iAmPlaying = players.some((m) => m.id === this.profile.id);
        if (!iAmPlaying && members.some((m) => m.id === this.profile.id)) {
            this.receive('room-full');
            return;
        }

        const rival = players.find((m) => m.id !== this.profile.id) || null;
        if (rival && rival.id !== this.rival?.id) {
            this.rival = rival;
            this.receive('rival-joined', rival);
        } else if (!rival && this.rival) {
            const previous = this.rival;
            this.rival = null;
            this.receive('rival-left', previous);
        }
    }

    send(type, data) {
        if (this.closed || !this.channel) return;
        // Nothing is sent while offline: Supabase would fall back to its REST API (being retired and
        // it uses quota). OnlineMatch resends what is pending as soon as the connection is back.
        if (typeof this.channel.state === 'string' && this.channel.state !== 'joined') return;
        this.channel.send({ type: 'broadcast', event: 'msg', payload: { type, data } });
    }

    close() {
        if (this.closed) return;
        const channel = this.channel;
        this.channel = null;
        this.pendingFirstSync = null;
        super.close();
        if (channel) {
            channel.untrack?.();
            this.client.removeChannel?.(channel);
        }
    }
}
