export const CONFIG = {
    WIDTH: 720,
    HEIGHT: 1280,

    // Timing settings (milliseconds)
    TIMING: {
        ROUND_DURATION: 5000, // Time to choose
        RESULT_DELAY: 2000, // Time before showing the final result
        FADE_DURATION: 500, // Transition between scenes
        BUTTON_BOUNCE: 50, // Click effect duration
    },

    // --- CENTRALIZED COLOR SYSTEM ---
    PALETTES: {
        bg_green: { PRIMARY: 0x00ff41, SECONDARY: 0x008f11 }, // Classic green
        bg_purple: { PRIMARY: 0xdf00ff, SECONDARY: 0x7a008c }, // Neon purple
        bg_blue: { PRIMARY: 0x00d2ff, SECONDARY: 0x005c70 }, // Cyber blue
    },

    THEME: {
        // Current values (updated dynamically)
        PRIMARY: 0x00ff41,
        SECONDARY: 0x008f11,
        ACCENT: 0xffffff,
        BG: 0x1a1a1a,

        // Automatic generators
        get PRIMARY_STR() {
            return '#' + this.PRIMARY.toString(16).padStart(6, '0');
        },
        get SECONDARY_STR() {
            return '#' + this.SECONDARY.toString(16).padStart(6, '0');
        },
        get ACCENT_STR() {
            return '#' + this.ACCENT.toString(16).padStart(6, '0');
        },
        get BG_STR() {
            return '#' + this.BG.toString(16).padStart(6, '0');
        },

        TEXT_DARK: '#000000',
        TEXT_MUTED: '#005f0a',

        // Method to change the theme in real time
        setFromPalette(paletteId) {
            const colors = CONFIG.PALETTES[paletteId] || CONFIG.PALETTES.bg_green;
            this.PRIMARY = colors.PRIMARY;
            this.SECONDARY = colors.SECONDARY;
        },

        // Aliases for compatibility
        get primary() {
            return this.PRIMARY;
        },
        get primaryStr() {
            return this.PRIMARY_STR;
        },
        get secondary() {
            return this.SECONDARY;
        },
        get secondaryStr() {
            return this.SECONDARY_STR;
        },
        get accent() {
            return this.ACCENT;
        },
        get accentStr() {
            return this.ACCENT_STR;
        },
    },

    // Compatibility mapping (so old code that uses CONFIG.COLORS does not break)
    get COLORS() {
        return {
            P1_BLUE: this.THEME.PRIMARY,
            CPU_RED: this.THEME.SECONDARY,
            SUCCESS: this.THEME.PRIMARY,
            GOLD: this.THEME.ACCENT,
            TEXT_MAIN: this.THEME.PRIMARY_STR,
            TEXT_MUTED: this.THEME.TEXT_MUTED,
            TEXT_LIGHT: this.THEME.ACCENT_STR,
            TEXT_DARK: '#1a1a1a',
            BG_DARK: this.THEME.BG,
            UI_OVERLAY: 0x000000,
            AI_THINKING_RED: 0xff0000, // Red while the AI is "thinking"
            AI_READY_GREEN: 0x00ff00, // Green when the AI has already chosen
        };
    },

    /**
     * Fixed named colors (they do not change with the green/purple/blue theme).
     * Number (0x...) for shapes and frames; *_STR ('#...') for texts.
     */
    PALETTE: {
        GOLD: 0xffd700, // story mode, achievements
        GOLD_STR: '#ffd700',
        CONFIRM: 0x22dd44, // confirm buttons (OK, USE PHOTO, GOT IT)
        WIN_STR: '#33ff66', // victory, achievement completed
        LOSE_STR: '#ff0000', // defeat in combat
        DANGER_STR: '#ff5555', // errors, delete, rival left
        MUTED_STR: '#888888', // secondary text
        SUBTLE_STR: '#aaaaaa', // hints and tertiary text
        DIM_STR: '#666666', // discreet links (PRIVACY, CREDITS)
        OFF: 0x888888, // switched-off controls
        OFF_DARK: 0x666666, // switched-off round buttons
        REC: 0xff2222, // recording / muted
        DIFF_EASY_STR: '#2ecc71',
        DIFF_MEDIUM_STR: '#f1c40f',
        DIFF_HARD_STR: '#e74c3c',
    },

    // Font styles
    FONTS: {
        MAIN: '"Press Start 2P"', // Pixel art font
        SIZES: {
            SMALL: '12px', // minimum readable on a phone (the game shows at ~55 % of its size)
            NORMAL: '14px',
            LARGE: '20px',
            TITLE: '40px',
            EMOJI: '55px',
            EMOJI_BIG: '120px',
        },
    },

    // UI settings
    UI: {
        BUTTON_RADIUS: 15, // Corner rounding
        BORDER_WIDTH: 3, // Border thickness

        EPILOGUE: {
            ZORG_SCALE: 1.2,
            PRINCESS_SCALE: 0.8,
        },

        DIALOGUE_BOX: {
            FONT_SIZE: '16px',
            LINE_SPACING: 8,
            RADIUS: 10,
        },
    },
};
