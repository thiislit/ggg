/**
 * Centralized game layout definition.
 * Controls the positioning of every interface element.
 */
export const LAYOUT = {
    // Main vertical proportions
    GRID: {
        TOP_Y_FACTOR: 0.18,
        TOP_OFFSET: 50,
        BOTTOM_Y_FACTOR: 0.72,
    },

    // HUD Superior
    HUD: {
        OFFSET_Y: 45,
        HEARTS_OFFSET: -3,
        PLANET_SIZE: 105,
        SPACING: {
            PLANET_TOP: -30,
            PLANET_TEXT: 15,
            SPECIES: 18,
            NAME: 22,
        },
    },

    // Central combat area
    COMBAT: {
        AVATAR_Y_FACTOR: 0.42,
        AVATAR_OFFSET: -90,
        EMOJI_Y_FACTOR: 0.58,
        EMOJI_OFFSET: 20,
        TIMER_BAR_OFFSET: -25,
    },

    // Online Versus: moves at the top (below the avatar) and communication at the bottom
    ONLINE: {
        CHOICE_ROW_OFFSET_FROM_AVATAR: 160, // The avatar frame is 220px: its bottom edge sits at +110
        CHOICE_SPACING: 110, // Horizontal gap between rock, paper and scissors
        DISPLAY_RADIUS: 95, // Emoji containers (yours and the rival's)
        DISPLAY_TOP_GAP: 15, // Distance from the grid's bottom line
        BORDER_INSET: 10, // Thickness of the screen's outer frame
    },

    // Bar to choose emojis, below your container (Online Versus only)
    EMOJI_BAR: {
        GAP_FROM_DISPLAY: 14,
        SLOT_RADIUS: 24,
        SPACING: 56,
    },

    // Bottom controls
    CONTROLS: {
        BTN_Y_OFFSET: 55,
        SWITCH_Y_OFFSET: 135,
    },

    // Game buttons (rock, paper, scissors)
    BUTTONS: {
        START_OFFSET: 80, // Offset from the grid's bottom line
        SPACING: 100, // Vertical gap between buttons
    },

    // Horizontal columns
    COLUMNS: {
        LEFT: 0.25,
        RIGHT: 0.75,
        CENTER: 0.5,
    },

    // Utility methods for quick calculations
    getGridTop(height) {
        return height * this.GRID.TOP_Y_FACTOR + this.GRID.TOP_OFFSET;
    },
    getGridBottom(height) {
        return height * this.GRID.BOTTOM_Y_FACTOR;
    },
    getHeartsY(height) {
        return this.getGridTop(height) + this.HUD.HEARTS_OFFSET;
    },
    getAvatarY(height) {
        return height * this.COMBAT.AVATAR_Y_FACTOR + this.COMBAT.AVATAR_OFFSET;
    },
    getOnlineChoiceRowY(height) {
        return this.getAvatarY(height) + this.ONLINE.CHOICE_ROW_OFFSET_FROM_AVATAR;
    },
    /** Center X of the left/right half, minus the outer frame. */
    getOnlinePanelX(width, isRight) {
        const half = width / 2;
        const inset = this.ONLINE.BORDER_INSET;
        return isRight ? (half + width - inset) / 2 : (inset + half) / 2;
    },
    getOnlineDisplayY(footerTop) {
        return footerTop + this.ONLINE.DISPLAY_TOP_GAP + this.ONLINE.DISPLAY_RADIUS;
    },
    getEmojiBarY(footerTop) {
        return (
            this.getOnlineDisplayY(footerTop) +
            this.ONLINE.DISPLAY_RADIUS +
            this.EMOJI_BAR.GAP_FROM_DISPLAY +
            this.EMOJI_BAR.SLOT_RADIUS
        );
    },
    getEmojiY(height) {
        return height * this.COMBAT.EMOJI_Y_FACTOR + this.COMBAT.EMOJI_OFFSET;
    },

    // Helper to get X based on column (left/right) and width
    getColumnX(width, isRight) {
        return isRight ? width * this.COLUMNS.RIGHT : width * this.COLUMNS.LEFT;
    },
};
