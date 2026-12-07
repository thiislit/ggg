import { Storage } from './Storage.js';

/**
 * Estadísticas y logros del jugador (solo en este teléfono, sin servidor).
 * GameScene registra rondas y partidas; los logros se comprueban con `check(context)`
 * y los recién desbloqueados quedan en cola para enseñar un aviso (`takePending`).
 */

const KEYS = { STATS: 'stats', ACHIEVEMENTS: 'achievements' };
/** Índices de jugada: 0 piedra, 1 papel, 2 tijera. */
export const CHOICE_NAMES = ['ROCK', 'PAPER', 'SCISSORS'];

export function emptyStats() {
    return {
        matches: 0,
        wins: 0,
        storyWins: 0,
        quickWins: 0,
        onlineMatches: 0,
        onlineWins: 0,
        rounds: 0,
        roundWins: 0,
        choices: [0, 0, 0],
        choiceWins: [0, 0, 0],
        flawless: 0,
        voiceSent: 0,
    };
}

/**
 * Logros. `progress` devuelve [actual, objetivo] (para la barra de la pantalla STATS).
 * El contexto trae datos que viven en DataManager: bestStreak, storyCompleted, hasPhoto.
 * Textos en la fuente pixel: sin emojis.
 */
export const ACHIEVEMENTS = [
    {
        id: 'first-win',
        title: 'FIRST VICTORY',
        desc: 'WIN YOUR FIRST MATCH',
        progress: (s) => [s.wins, 1],
    },
    { id: 'veteran', title: 'VETERAN', desc: 'WIN 25 MATCHES', progress: (s) => [s.wins, 25] },
    {
        id: 'dedicated',
        title: 'DEDICATED',
        desc: 'PLAY 50 MATCHES',
        progress: (s) => [s.matches, 50],
    },
    {
        id: 'flawless',
        title: 'FLAWLESS',
        desc: 'WIN WITHOUT LOSING A LIFE',
        progress: (s) => [s.flawless, 1],
    },
    {
        id: 'on-fire',
        title: 'ON FIRE',
        desc: 'WIN 5 QUICK PLAY MATCHES IN A ROW',
        progress: (s, c) => [c.bestStreak || 0, 5],
    },
    {
        id: 'online-win',
        title: 'ONLINE RIVAL',
        desc: 'WIN AN ONLINE MATCH',
        progress: (s) => [s.onlineWins, 1],
    },
    {
        id: 'online-champ',
        title: 'ONLINE CHAMPION',
        desc: 'WIN 10 ONLINE MATCHES',
        progress: (s) => [s.onlineWins, 10],
    },
    {
        id: 'all-rounder',
        title: 'ALL-ROUNDER',
        desc: 'WIN 5 ROUNDS WITH EACH MOVE',
        progress: (s) => [Math.min(...s.choiceWins), 5],
    },
    {
        id: 'hero',
        title: 'HERO OF THE GALAXY',
        desc: 'COMPLETE STORY MODE',
        progress: (s, c) => [c.storyCompleted ? 1 : 0, 1],
    },
    {
        id: 'selfie',
        title: 'SELFIE STAR',
        desc: 'USE YOUR OWN PIXEL PHOTO',
        progress: (s, c) => [c.hasPhoto ? 1 : 0, 1],
    },
    {
        id: 'walkie',
        title: 'WALKIE-TALKIE',
        desc: 'SEND A VOICE MESSAGE',
        progress: (s) => [s.voiceSent, 1],
    },
];

/** La jugada más usada (índice), o -1 si aún no hay jugadas. */
export function favoriteChoice(stats) {
    const max = Math.max(...stats.choices);
    return max > 0 ? stats.choices.indexOf(max) : -1;
}

export const StatsManager = {
    stats: emptyStats(),
    /** { [id]: fecha de desbloqueo (ms) } */
    unlocked: {},
    pending: [],

    async init() {
        const saved = await Storage.get(KEYS.STATS, null);
        this.stats = { ...emptyStats(), ...(saved && typeof saved === 'object' ? saved : {}) };
        const unlocked = await Storage.get(KEYS.ACHIEVEMENTS, {});
        this.unlocked = unlocked && typeof unlocked === 'object' ? unlocked : {};
        this.pending = [];
    },

    save() {
        return Storage.set(KEYS.STATS, this.stats);
    },

    /**
     * Una ronda terminó.
     * @param {number} choice 0 piedra, 1 papel, 2 tijera (-1 = no eligió)
     * @param {string} result WIN, LOSE o DRAW, desde el punto de vista del jugador
     */
    recordRound(choice, result) {
        const s = this.stats;
        s.rounds++;
        if (choice >= 0 && choice <= 2) s.choices[choice]++;
        if (result === 'WIN') {
            s.roundWins++;
            if (choice >= 0 && choice <= 2) s.choiceWins[choice]++;
        }
        this.save();
    },

    /**
     * Una partida terminó.
     * @param {{ mode: 'story' | 'quick' | 'online', isWin: boolean, flawless?: boolean }} match
     */
    recordMatch({ mode, isWin, flawless = false }) {
        const s = this.stats;
        s.matches++;
        if (mode === 'online') s.onlineMatches++;
        if (isWin) {
            s.wins++;
            if (mode === 'story') s.storyWins++;
            if (mode === 'quick') s.quickWins++;
            if (mode === 'online') s.onlineWins++;
            if (flawless) s.flawless++;
        }
        this.save();
    },

    recordVoiceSent() {
        this.stats.voiceSent++;
        this.save();
    },

    /**
     * Desbloquea los logros cumplidos. Devuelve los nuevos (y los deja en cola para el aviso).
     * @param {{ bestStreak?: number, storyCompleted?: boolean, hasPhoto?: boolean }} [context]
     */
    check(context = {}) {
        const fresh = ACHIEVEMENTS.filter((a) => {
            if (this.unlocked[a.id]) return false;
            const [current, target] = a.progress(this.stats, context);
            return current >= target;
        });
        if (fresh.length === 0) return [];
        const now = Date.now();
        fresh.forEach((a) => (this.unlocked[a.id] = now));
        Storage.set(KEYS.ACHIEVEMENTS, this.unlocked);
        this.pending.push(...fresh);
        return fresh;
    },

    /** Logros recién desbloqueados que aún no se avisaron (y vacía la cola). */
    takePending() {
        const list = this.pending;
        this.pending = [];
        return list;
    },

    isUnlocked(id) {
        return Boolean(this.unlocked[id]);
    },

    unlockedCount() {
        return ACHIEVEMENTS.filter((a) => this.unlocked[a.id]).length;
    },
};
