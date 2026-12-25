import { Storage } from './Storage.js';
import { OPPONENTS } from '../data/Opponents.js';

/**
 * Player stats and achievements (only on this phone, no server).
 * GameScene records rounds and matches; achievements are checked with `check(context)`
 * and the newly unlocked ones are queued to show a notice (`takePending`).
 */

const KEYS = { STATS: 'stats', ACHIEVEMENTS: 'achievements' };
/** Wins against a CPU rival needed to reveal its personality (RIVAL FILES). */
export const REVEAL_WINS = 2;

/** Every CPU rival's name (story boss + Quick Play), for the RIVAL FILES achievements. */
export const RIVAL_NAMES = [OPPONENTS.ZORG, ...OPPONENTS.QUICK_PLAY_POOL].map((o) => o.name);

/** How many rivals you have beaten at least `minWins` times. */
export function rivalsBeaten(stats, minWins = 1) {
    const rivals = stats.rivals || {};
    return RIVAL_NAMES.filter((name) => (rivals[name]?.wins || 0) >= minWins).length;
}

/** Move indexes: 0 rock, 1 paper, 2 scissors. */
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
        /** Record against each CPU rival: { [name]: { wins, losses } } */
        rivals: {},
    };
}

/**
 * Achievements. `progress` returns [current, goal] (for the bar on the STATS screen).
 * The context brings data that lives in DataManager: bestStreak, storyCompleted, hasPhoto.
 * Texts in the pixel font: no emojis.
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
    {
        id: 'detective',
        title: 'DETECTIVE',
        desc: 'REVEAL 3 RIVAL PERSONALITIES',
        progress: (s) => [rivalsBeaten(s, REVEAL_WINS), 3],
    },
    {
        id: 'grand-tour',
        title: 'GALACTIC TOUR',
        desc: 'BEAT EVERY RIVAL AT LEAST ONCE',
        progress: (s) => [rivalsBeaten(s), RIVAL_NAMES.length],
    },
    {
        id: 'case-closed',
        title: 'CASE CLOSED',
        desc: 'REVEAL EVERY RIVAL PERSONALITY',
        progress: (s) => [rivalsBeaten(s, REVEAL_WINS), RIVAL_NAMES.length],
    },
];

/** The most used move (index), or -1 if there are no moves yet. */
export function favoriteChoice(stats) {
    const max = Math.max(...stats.choices);
    return max > 0 ? stats.choices.indexOf(max) : -1;
}

export const StatsManager = {
    stats: emptyStats(),
    /** { [id]: unlock date (ms) } */
    unlocked: {},
    pending: [],
    /** Rivals whose personality was just revealed, not yet announced. */
    pendingReveals: [],

    async init() {
        const saved = await Storage.get(KEYS.STATS, null);
        this.stats = { ...emptyStats(), ...(saved && typeof saved === 'object' ? saved : {}) };
        const unlocked = await Storage.get(KEYS.ACHIEVEMENTS, {});
        this.unlocked = unlocked && typeof unlocked === 'object' ? unlocked : {};
        this.pending = [];
        this.pendingReveals = [];
    },

    save() {
        return Storage.set(KEYS.STATS, this.stats);
    },

    /**
     * A round ended.
     * @param {number} choice 0 rock, 1 paper, 2 scissors (-1 = did not choose)
     * @param {string} result WIN, LOSE or DRAW, from the player's point of view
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
     * A match ended.
     * @param {{ mode: 'story' | 'quick' | 'online', isWin: boolean, flawless?: boolean,
     *           opponent?: string }} match opponent: the CPU rival's name (not for online)
     */
    recordMatch({ mode, isWin, flawless = false, opponent }) {
        const s = this.stats;
        if (opponent && mode !== 'online') this.recordRival(opponent, isWin);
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

    /** Adds a win or loss against a CPU rival; the second win reveals its personality. */
    recordRival(name, isWin) {
        if (!this.stats.rivals || typeof this.stats.rivals !== 'object') this.stats.rivals = {};
        const rivals = this.stats.rivals;
        const record = (rivals[name] = rivals[name] || { wins: 0, losses: 0 });
        if (isWin) {
            record.wins++;
            if (record.wins === REVEAL_WINS) this.pendingReveals.push(name);
        } else {
            record.losses++;
        }
    },

    /** Rivals revealed and not yet announced (and empties the queue). */
    takeReveals() {
        const list = this.pendingReveals;
        this.pendingReveals = [];
        return list;
    },

    recordVoiceSent() {
        this.stats.voiceSent++;
        this.save();
    },

    /**
     * Unlocks the completed achievements. Returns the new ones (and queues them for the notice).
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

    /** Newly unlocked achievements not yet announced (and empties the queue). */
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
