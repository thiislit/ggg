import { DataManager } from './DataManager.js';

export const CampaignManager = {
    // Campaign state
    state: {
        isActive: false, // Are we playing story mode?
        currentLevel: 1, // 1: Easy, 2: Medium, 3: Hard
        winsInRow: 0, // Current consecutive wins
        targetWins: 1, // Goal to pass the level
    },

    // Level definitions
    LEVELS: {
        1: { name: 'OUTER RIM', difficulty: 'EASY', bg: 'bg_campaign_easy' },
        2: { name: 'ASTEROID BELT', difficulty: 'MEDIUM', bg: 'bg_campaign_medium' },
        3: { name: 'ZORG BASE', difficulty: 'HARD', bg: 'bg_campaign_hard' },
    },

    init() {
        // Load saved progress (optional, for now it resets when the app opens)
        // If we wanted persistence between sessions:
        // this.state.currentLevel = await Storage.get('campaign_level', 1);
        this.reset();
    },

    startCampaign() {
        this.state.isActive = true;
        this.state.currentLevel = 1;
        this.state.winsInRow = 0;
    },

    stopCampaign() {
        this.state.isActive = false;
        this.reset();
    },

    reset() {
        this.state.isActive = false;
        this.state.currentLevel = 1; // Reset currentLevel to 1 for a full campaign reset
        this.state.winsInRow = 0;
        // The original comment said not to reset currentLevel, but for a full campaign reset
        // and for the tests to pass, it must go back to Level 1.
    },

    // --- PROGRESS LOGIC ---

    registerWin() {
        if (!this.state.isActive) return null;

        this.state.winsInRow++;

        if (this.state.winsInRow >= this.state.targetWins) {
            return this.advanceLevel();
        }

        return { status: 'CONTINUE_LEVEL', wins: this.state.winsInRow };
    },

    registerLoss() {
        if (!this.state.isActive) return null;

        this.state.winsInRow = 0; // Reset the current level's streak
        return { status: 'RETRY_LEVEL', level: this.state.currentLevel };
    },

    async advanceLevel() {
        // Make this async
        this.state.currentLevel++;
        this.state.winsInRow = 0;

        if (this.state.currentLevel > 3) {
            await DataManager.setStoryCompleted(true); // Set story as completed
            return { status: 'CAMPAIGN_COMPLETE' };
        }

        return {
            status: 'LEVEL_UP',
            nextLevel: this.LEVELS[this.state.currentLevel],
        };
    },

    // --- GETTERS ---

    getCurrentConfig() {
        if (!this.state.isActive) return null; // Returns null if it isn't the campaign
        return this.LEVELS[this.state.currentLevel];
    },

    isActive() {
        return this.state.isActive;
    },
};
