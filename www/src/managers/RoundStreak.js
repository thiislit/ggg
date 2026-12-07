/**
 * Racha de rondas ganadas seguidas durante la sesión (sigue entre revanchas y niveles).
 * Ganar suma, perder la rompe, empatar no cambia nada. Se reinicia al volver al menú.
 */
export const RoundStreak = {
    value: 0,

    /**
     * @param {string} result resultado de la ronda para el jugador: 'WIN' | 'LOSE' | 'DRAW'
     * @returns {{ value: number, broken: number }} broken = racha perdida (0 si no se rompió)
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

/** Nivel visual de la racha: 0 = no se muestra (menos de 2). */
export function streakTier(value) {
    if (value >= 5) return 3;
    if (value >= 3) return 2;
    if (value >= 2) return 1;
    return 0;
}
