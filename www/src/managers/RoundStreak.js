/**
 * Streak of rounds won in a row during the session (kept across rematches and levels).
 * Winning adds, losing breaks it, a draw changes nothing. Resets when going back to the menu.
 */
export const RoundStreak = {
    value: 0,

    /**
     * @param {string} result the round result for the player: 'WIN' | 'LOSE' | 'DRAW'
     * @returns {{ value: number, broken: number }} broken = streak lost (0 if not broken)
     */
    record(result) {
        if (result === 'WIN') {
            this.value++;
            return { value: this.value, broken: 0 };
        }
        if (result === 'LOSE') {
            const broken = this.value;
            this.value = 0;
            return { value: 0, broken };
        }
        return { value: this.value, broken: 0 };
    },

    reset() {
        this.value = 0;
    },
};

/** Visual level of the streak: 0 = not shown (less than 2). */
export function streakTier(value) {
    if (value >= 5) return 3;
    if (value >= 3) return 2;
    if (value >= 2) return 1;
    return 0;
}
