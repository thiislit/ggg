import { Storage } from './Storage.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import {
    setLanguage as applyLanguage,
    displayName,
    storableName,
    DEFAULT_PLAYER_NAME,
} from './I18n.js';
import { GAME_DATA } from '../data/GameData.js';
import { systemPrefersReducedMotion } from './Motion.js';
import { CONFIG } from '../data/config.js'; // Import CONFIG

/**
 * @typedef {object} PlayerProfile
 * @property {string} name - Player name.
 * @property {string} species - Player species.
 * @property {string} planet - Player planet.
 * @property {string} avatar - Player avatar key.
 * @property {number} bestStreak - Player's best win streak.
 */

/**
 * @typedef {object} GameSettings
 * @property {string} difficulty - Difficulty level ('EASY', 'MEDIUM', 'HARD').
 * @property {string} bgTheme - Selected background theme.
 * @property {boolean} isMuted - Whether audio is muted.
 * @property {boolean} vibrate - Whether vibration is enabled.
 * @property {boolean} bgDim - Whether the background is dimmed.
 * @property {boolean} reducedMotion - Skip camera shakes, flashes and the hyperspace jump.
 * @property {boolean} voiceChat - Voice messages in Online Versus (off by default).
 * @property {string | null} language - Chosen language ('EN' | 'ES'); null = not chosen yet (first launch).
 * @property {boolean} photoSharing - See/share pixel art photos with the online rival (off by default).
 * @property {number} micGain - Microphone gain for voice (0.1–2, 1 = normal).
 * @property {number} voiceVolume - Volume of the rival's voice (0–2, 1 = normal).
 * @property {boolean} isPlayerRight - Whether the player is positioned on the right.
 */

/**
 * @typedef {object} SessionData
 * @property {number} currentStreak - Current win streak.
 * @property {boolean} introSeen - Whether the intro has been seen.
 * @property {boolean} tutorialSeen - Whether the tutorial has been seen.
 * @property {boolean} storyCompleted - Whether the story has been completed.
 */

/**
 * Centralizes game data management, including the player profile,
 * settings and session data, persisted through Storage.
 */
const KEYS = {
    // Centralized storage keys
    /** @type {string} */ PLAYER_NAME: 'playerName',
    /** @type {string} */ PLAYER_SPECIES: 'playerSpecies',
    /** @type {string} */ PLAYER_PLANET: 'playerPlanet',
    /** @type {string} */ PLAYER_AVATAR: 'playerAvatar',
    /** @type {string} */ BEST_STREAK: 'streak_best',
    /** @type {string} */ CURRENT_STREAK: 'streak_current',
    /** @type {string} */ DIFFICULTY: 'difficulty',
    /** @type {string} */ BG_THEME: 'bg_theme',
    /** @type {string} */ IS_MUTED: 'isMuted',
    /** @type {string} */ VIBRATE: 'vibrate',
    /** @type {string} */ BG_DIM: 'bgDim',
    /** @type {string} */ REDUCED_MOTION: 'reducedMotion',
    /** @type {string} */ VOICE_CHAT: 'voiceChat',
    /** @type {string} */ CUSTOM_PHOTO: 'customPhoto',
    /** @type {string} */ PUBLIC_AVATAR: 'publicAvatar',
    /** @type {string} */ MIC_GAIN: 'micGain',
    /** @type {string} */ PHOTO_SHARING: 'photoSharing',
    /** @type {string} */ LANGUAGE: 'language',
    /** @type {string} */ VOICE_VOLUME: 'voiceVolume',
    /** @type {string} */ INTRO_SEEN: 'intro_seen',
    /** @type {string} */ TUTORIAL_SEEN: 'tutorial_seen',
    /** @type {string} */ STORY_COMPLETED: 'storyCompleted', // New flag
};

/** Valid voice level between `min` and 2 (odd saved values fall back to 1). */
function clampVoiceLevel(value, min) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.min(2, Math.max(min, number)) : 1;
}

export const DataManager = {
    /**
     * Stores the player profile in memory.
     * @type {PlayerProfile}
     */
    profile: {
        name: DEFAULT_PLAYER_NAME,
        species: GAME_DATA.SPECIES.HUMAN,
        planet: GAME_DATA.PLANETS.EARTH,
        avatar: GAME_DATA.AVATARS.PLAYER_AVATAR_MICHAEL, // Use a player avatar as default
        bestStreak: 0,
    },

    /**
     * Stores the game settings in memory.
     * @type {GameSettings}
     */
    settings: {
        difficulty: 'MEDIUM',
        bgTheme: 'bg_purple',
        isMuted: false,
        vibrate: true,
        bgDim: false,
        reducedMotion: false,
        voiceChat: false,
        micGain: 1,
        voiceVolume: 1,
        photoSharing: false,
        language: null,
        isPlayerRight: false,
    },

    /** Own photo (only on this phone). @type {{ portrait: string, source: string, style: string, settings?: object } | null} */
    customPhoto: null,
    /** Last in-game avatar chosen (the one other players see). @type {string | null} */
    publicAvatar: null,

    /**
     * Stores game session data in memory.
     * @type {SessionData}
     */
    session: {
        currentStreak: 0,
        introSeen: false,
        tutorialSeen: false,
        storyCompleted: false, // Initialize here
    },

    // --- Initial load ---
    /**
     * Initializes the DataManager by loading all data from persistent storage.
     * If no data exists, default values are used.
     * @async
     * @returns {Promise<void>}
     */
    async init() {
        // Load profile
        this.profile.name = await Storage.get(KEYS.PLAYER_NAME, DEFAULT_PLAYER_NAME);
        this.profile.species = await Storage.get(KEYS.PLAYER_SPECIES, GAME_DATA.SPECIES.HUMAN);
        this.profile.planet = await Storage.get(KEYS.PLAYER_PLANET, GAME_DATA.PLANETS.EARTH);
        this.profile.avatar = await Storage.get(
            KEYS.PLAYER_AVATAR,
            GAME_DATA.AVATARS.PLAYER_AVATAR_MICHAEL
        );
        this.profile.bestStreak = await Storage.get(KEYS.BEST_STREAK, 0);

        // Load settings
        this.settings.difficulty = await Storage.get(KEYS.DIFFICULTY, 'MEDIUM');
        this.settings.bgTheme = await Storage.get(KEYS.BG_THEME, 'bg_purple');
        CONFIG.THEME.setFromPalette(this.settings.bgTheme); // Sync palette with the loaded theme
        this.settings.isMuted = await Storage.get(KEYS.IS_MUTED, false);
        this.settings.vibrate = await Storage.get(KEYS.VIBRATE, true);
        this.settings.bgDim = await Storage.get(KEYS.BG_DIM, false);
        // Until the player chooses, follow the system's "reduce motion" setting
        this.settings.reducedMotion = await Storage.get(
            KEYS.REDUCED_MOTION,
            systemPrefersReducedMotion()
        );
        this.settings.isPlayerRight = await Storage.get('isPlayerRight', false); // Original key

        // Load session data
        this.session.currentStreak = await Storage.get(KEYS.CURRENT_STREAK, 0);
        this.session.introSeen = await Storage.get(KEYS.INTRO_SEEN, false);
        this.session.tutorialSeen = await Storage.get(KEYS.TUTORIAL_SEEN, false);
        this.session.storyCompleted = await Storage.get(KEYS.STORY_COMPLETED, false); // Load here
        // Last: the tests mock the reads in order
        this.settings.voiceChat = await Storage.get(KEYS.VOICE_CHAT, false);
        this.customPhoto = await Storage.get(KEYS.CUSTOM_PHOTO, null);
        this.settings.photoSharing = Boolean(await Storage.get(KEYS.PHOTO_SHARING, false));
        this.settings.language = await Storage.get(KEYS.LANGUAGE, null);
        applyLanguage(this.settings.language || 'EN');
        this.publicAvatar = await Storage.get(KEYS.PUBLIC_AVATAR, null);
        this.settings.micGain = clampVoiceLevel(await Storage.get(KEYS.MIC_GAIN, 1), 0.1);
        this.settings.voiceVolume = clampVoiceLevel(await Storage.get(KEYS.VOICE_VOLUME, 1), 0);
    },

    // --- SETTERS WITH PERSISTENCE ---

    // Profile
    /**
     * Sets the player's name and saves it persistently.
     * The name is cleaned up (uppercase, trimmed, max 10 characters).
     * @async
     * @param {string} name - The player's new name.
     * @returns {Promise<void>}
     */
    async setName(name) {
        const finalName = storableName(name.trim().toUpperCase().substring(0, 10));
        this.profile.name = finalName;
        await Storage.set(KEYS.PLAYER_NAME, finalName);
    },
    /**
     * Sets the player's species and saves it persistently.
     * @async
     * @param {string} species - The player's new species.
     * @returns {Promise<void>}
     */
    async setSpecies(species) {
        this.profile.species = species;
        await Storage.set(KEYS.PLAYER_SPECIES, species);
    },
    /**
     * Sets the player's planet and saves it persistently.
     * @async
     * @param {string} planet - The player's new planet.
     * @returns {Promise<void>}
     */
    async setPlanet(planet) {
        this.profile.planet = planet;
        await Storage.set(KEYS.PLAYER_PLANET, planet);
    },
    /**
     * Sets the player's avatar and saves it persistently.
     * @async
     * @param {string} avatar - The key of the player's new avatar.
     * @returns {Promise<void>}
     */
    async setAvatar(avatar) {
        this.profile.avatar = avatar;
        await Storage.set(KEYS.PLAYER_AVATAR, avatar);
        // The last IN-GAME avatar chosen is the one others see (the photo is private)
        if (avatar !== ASSET_KEYS.IMAGES.PLAYER_CUSTOM_PHOTO) {
            this.publicAvatar = avatar;
            await Storage.set(KEYS.PUBLIC_AVATAR, avatar);
        }
    },
    /**
     * The player's own photo (only on this phone).
     * @returns {{ portrait: string, source: string, style: string, settings?: object } | null}
     *   portrait: pixel art portrait (PNG data URL); source: crop of the photo (small JPEG,
     *   to change style without retaking the photo); style: RETRO | SNES | HD | CUSTOM;
     *   settings: filter settings (detail, colors, saturation, contrast, dither, outline).
     */
    getCustomPhoto() {
        return this.customPhoto?.portrait ? this.customPhoto : null;
    },
    /** @param {{ portrait: string, source: string, style: string, settings?: object } | null} photo null = borrar */
    async setCustomPhoto(photo) {
        this.customPhoto = photo;
        await Storage.set(KEYS.CUSTOM_PHOTO, photo);
    },
    /** Avatar other players can see: never the player's own photo. */
    getPublicAvatar() {
        const avatar = this.profile.avatar;
        if (avatar && avatar !== ASSET_KEYS.IMAGES.PLAYER_CUSTOM_PHOTO) return avatar;
        return this.publicAvatar || GAME_DATA.AVATARS.PLAYER_AVATAR_MICHAEL;
    },
    /**
     * Sets the player's best win streak if the new score is higher.
     * @async
     * @param {number} score - The score to compare with the current best streak.
     * @returns {Promise<boolean>} - True if a new record was set, false otherwise.
     */
    async setBestStreak(score) {
        if (score > this.profile.bestStreak) {
            this.profile.bestStreak = score;
            await Storage.set(KEYS.BEST_STREAK, score);
            return true; // New record
        }
        return false;
    },

    // Settings
    /**
     * Sets the difficulty level and saves it persistently.
     * @async
     * @param {string} level - The new difficulty level.
     * @returns {Promise<void>}
     */
    async setDifficulty(level) {
        this.settings.difficulty = level;
        await Storage.set(KEYS.DIFFICULTY, level);
    },
    /**
     * Sets the background theme and saves it persistently, also updating the global CONFIG theme.
     * @async
     * @param {string} themeId - The ID of the new background theme.
     * @returns {Promise<void>}
     */
    async setBgTheme(themeId) {
        this.settings.bgTheme = themeId;
        CONFIG.THEME.setFromPalette(themeId); // Immediate, synchronous palette update
        await Storage.set(KEYS.BG_THEME, themeId);
    },
    /**
     * Sets whether audio is muted and saves it persistently.
     * @async
     * @param {boolean} muted - True if audio should be muted, false otherwise.
     * @returns {Promise<void>}
     */
    async setIsMuted(muted) {
        this.settings.isMuted = muted;
        await Storage.set(KEYS.IS_MUTED, muted);
    },
    /**
     * Sets whether vibration is enabled and saves it persistently.
     * @async
     * @param {boolean} enabled - True if vibration should be enabled, false otherwise.
     * @returns {Promise<void>}
     */
    async setVibrate(enabled) {
        this.settings.vibrate = enabled;
        await Storage.set(KEYS.VIBRATE, enabled);
    },
    /**
     * Sets whether the background is dimmed and saves it persistently.
     * @async
     * @param {boolean} enabled - True if the background should be dimmed, false otherwise.
     * @returns {Promise<void>}
     */
    async setBgDim(enabled) {
        this.settings.bgDim = enabled;
        await Storage.set(KEYS.BG_DIM, enabled);
    },
    /**
     * Turns REDUCE MOTION on or off and saves it.
     * @param {boolean} enabled
     * @returns {Promise<void>}
     */
    async setReducedMotion(enabled) {
        this.settings.reducedMotion = enabled;
        await Storage.set(KEYS.REDUCED_MOTION, enabled);
    },
    /**
     * Turns online voice messages on or off and saves it.
     * @param {boolean} enabled
     * @returns {Promise<void>}
     */
    /** @param {number} gain 0.1–2 (1 = normal) */
    async setMicGain(gain) {
        this.settings.micGain = clampVoiceLevel(gain, 0.1);
        await Storage.set(KEYS.MIC_GAIN, this.settings.micGain);
    },
    /** @param {number} volume 0–2 (1 = normal) */
    async setVoiceVolume(volume) {
        this.settings.voiceVolume = clampVoiceLevel(volume, 0);
        await Storage.set(KEYS.VOICE_VOLUME, this.settings.voiceVolume);
    },
    /** Changes the game language and saves it. @param {string} code 'EN' | 'ES' */
    async setLanguage(code) {
        this.settings.language = applyLanguage(code);
        await Storage.set(KEYS.LANGUAGE, this.settings.language);
    },
    /** @returns {boolean} false on first launch (the language must be asked) */
    hasChosenLanguage() {
        return Boolean(this.settings.language);
    },
    /** @param {boolean} enabled Share/see photos with the online rival */
    async setPhotoSharing(enabled) {
        this.settings.photoSharing = Boolean(enabled);
        await Storage.set(KEYS.PHOTO_SHARING, this.settings.photoSharing);
    },
    async setVoiceChat(enabled) {
        this.settings.voiceChat = Boolean(enabled);
        await Storage.set(KEYS.VOICE_CHAT, this.settings.voiceChat);
    },
    /**
     * Sets whether the player is positioned on the right and saves it persistently.
     * @async
     * @param {boolean} isRight - True if the player should be on the right, false otherwise.
     * @returns {Promise<void>}
     */
    async setIsPlayerRight(isRight) {
        this.settings.isPlayerRight = isRight;
        await Storage.set('isPlayerRight', isRight);
    },

    // Session
    /**
     * Sets the current win streak and saves it persistently.
     * @async
     * @param {number} streak - The new win streak.
     * @returns {Promise<void>}
     */
    async setCurrentStreak(streak) {
        this.session.currentStreak = streak;
        await Storage.set(KEYS.CURRENT_STREAK, streak);
    },
    /**
     * Sets whether the intro has been seen and saves it persistently.
     * @async
     * @param {boolean} seen - True if the intro has been seen.
     * @returns {Promise<void>}
     */
    async setIntroSeen(seen) {
        this.session.introSeen = seen;
        await Storage.set(KEYS.INTRO_SEEN, seen);
    },
    /**
     * Sets whether the tutorial has been seen and saves it persistently.
     * @async
     * @param {boolean} seen - True if the tutorial has been seen.
     * @returns {Promise<void>}
     */
    async setTutorialSeen(seen) {
        this.session.tutorialSeen = seen;
        await Storage.set(KEYS.TUTORIAL_SEEN, seen);
    },
    /**
     * Sets whether the story has been completed and saves it persistently.
     * @async
     * @param {boolean} completed - True if the story has been completed.
     * @returns {Promise<void>}
     */
    async setStoryCompleted(completed) {
        this.session.storyCompleted = completed;
        await Storage.set(KEYS.STORY_COMPLETED, completed);
    },

    // --- Game logic ---
    /**
     * Records a quick play win, updates the current streak
     * and the best streak if it is beaten.
     * @async
     * @returns {Promise<{streak: number, isNewRecord: boolean}>} - Object with the new streak and whether it is a new record.
     */
    async registerQuickPlayWin() {
        const newStreak = this.session.currentStreak + 1;
        this.session.currentStreak = newStreak;
        await Storage.set(KEYS.CURRENT_STREAK, newStreak);

        const isNewRecord = await this.setBestStreak(newStreak);
        return { streak: newStreak, isNewRecord: isNewRecord };
    },

    /**
     * Records a quick play loss, resetting the current streak.
     * @async
     * @returns {Promise<void>}
     */
    async registerQuickPlayLoss() {
        this.session.currentStreak = 0;
        await Storage.set(KEYS.CURRENT_STREAK, 0);
    },

    /**
     * Clears all game data from persistent storage.
     * @async
     * @returns {Promise<void>}
     */
    async clear() {
        await Storage.clear();
    },

    // --- GETTERS ---

    // Profile
    /**
     * Gets the player's name, ready to show (the default name in the current language).
     * @returns {string} The player's current name.
     */
    getName() {
        return displayName(this.profile.name);
    },
    /**
     * Gets the stored name (language independent): the one sent to online rivals.
     * @returns {string}
     */
    getStoredName() {
        return this.profile.name;
    },
    /**
     * Gets the player's species.
     * @returns {string} The player's current species.
     */
    getSpecies() {
        return this.profile.species;
    },
    /**
     * Gets the player's planet.
     * @returns {string} The player's current planet.
     */
    getPlanet() {
        return this.profile.planet;
    },
    /**
     * Gets the player's avatar key.
     * @returns {string} The player's current avatar key.
     */
    getAvatar() {
        return this.profile.avatar;
    },
    /**
     * Gets the player's best win streak.
     * @returns {number} The best win streak.
     */
    getBestStreak() {
        return this.profile.bestStreak;
    },

    // Settings
    /**
     * Gets the current difficulty level.
     * @returns {string} The current difficulty level.
     */
    getDifficulty() {
        return this.settings.difficulty;
    },
    /**
     * Gets the selected background theme ID.
     * @returns {string} The background theme ID.
     */
    getBgTheme() {
        return this.settings.bgTheme;
    },
    /**
     * Checks whether audio is muted.
     * @returns {boolean} True if audio is muted, false otherwise.
     */
    isMuted() {
        return this.settings.isMuted;
    },
    /**
     * Checks whether vibration is enabled.
     * @returns {boolean} True if vibration is enabled, false otherwise.
     */
    isVibrateEnabled() {
        return this.settings.vibrate;
    },
    /**
     * Checks whether the background is dimmed.
     * @returns {boolean} True if the background is dimmed, false otherwise.
     */
    isBgDim() {
        return this.settings.bgDim;
    },
    /** @returns {boolean} true if camera shakes, flashes and the hyperspace jump are skipped. */
    isReducedMotion() {
        return Boolean(this.settings.reducedMotion);
    },
    /** @returns {boolean} true if the player turned on online voice messages. */
    isVoiceChatOn() {
        return Boolean(this.settings.voiceChat);
    },
    /** @returns {boolean} true if the player agrees to share/see photos online. */
    isPhotoSharingOn() {
        return Boolean(this.settings.photoSharing);
    },
    /** Pixel art portrait that can be shown to the rival (only if used as avatar). */
    getShareablePortrait() {
        if (this.profile.avatar !== ASSET_KEYS.IMAGES.PLAYER_CUSTOM_PHOTO) return null;
        return this.getCustomPhoto()?.portrait || null;
    },
    /** @returns {number} Microphone gain (1 = normal). */
    getMicGain() {
        return this.settings.micGain ?? 1;
    },
    /** @returns {number} Rival voice volume (1 = normal). */
    getVoiceVolume() {
        return this.settings.voiceVolume ?? 1;
    },
    /**
     * Checks whether the player is positioned on the right.
     * @returns {boolean} True if the player is on the right, false otherwise.
     */
    isPlayerRight() {
        return this.settings.isPlayerRight;
    },

    // Session
    /**
     * Gets the current win streak.
     * @returns {number} The current win streak.
     */
    getCurrentStreak() {
        return this.session.currentStreak;
    },
    /**
     * Checks whether the intro has been seen.
     * @returns {boolean} True if the intro has been seen, false otherwise.
     */
    hasSeenIntro() {
        return this.session.introSeen;
    },
    /**
     * Checks whether the tutorial has been seen.
     * @returns {boolean} True if the tutorial has been seen, false otherwise.
     */
    hasSeenTutorial() {
        return this.session.tutorialSeen;
    },
    /**
     * Checks whether the story has been completed.
     * @returns {boolean} True if the story has been completed, false otherwise.
     */
    hasCompletedStory() {
        return this.session.storyCompleted;
    },
};
