export class OpponentAI {
    /**
     * Predicts the CPU move based on stats and difficulty.
     * @param {string} difficulty - 'EASY', 'MEDIUM', 'HARD'
     * @param {number[]} playerStats - Array with the count of [Rock, Paper, Scissors] used by the player
     * @returns {number} 0, 1 o 2
     */
    static getChoice(difficulty, playerStats) {
        const diff = difficulty || 'MEDIUM';
        const totalPlays = playerStats.reduce((a, b) => a + b, 0);
        const randomChoice = Math.floor(Math.random() * 3);

        // First rounds always random
        if (totalPlays < 3) return randomChoice;

        let smartChance = 0;
        if (diff === 'EASY') smartChance = 0;
        else if (diff === 'MEDIUM') smartChance = 0.4;
        else if (diff === 'HARD') smartChance = 0.7;

        // Intelligence vs chance roll
        if (Math.random() < smartChance) {
            const mostUsed = playerStats.indexOf(Math.max(...playerStats)); // What the player uses the most
            const winningMove = (mostUsed + 1) % 3; // What beats the most used
            const losingMove = (mostUsed + 2) % 3; // What loses against the most used
            const tyingMove = mostUsed; // What ties with the most used

            let smartStrategy = [];
            if (diff === 'MEDIUM') {
                // 60% win, 20% tie, 20% lose (simulate variability)
                smartStrategy = [winningMove, winningMove, winningMove, tyingMove, losingMove];
            } else if (diff === 'HARD') {
                // 80% win, 20% lose (more aggressive, with occasional bluffs)
                smartStrategy = [winningMove, winningMove, winningMove, winningMove, losingMove];
            } else {
                // EASY or others, although it should be random only
                smartStrategy = [randomChoice]; // Fallback, although EASY is always random
            }
            const strategyRandomValue = Math.random();
            const chosenIndex = Math.floor(strategyRandomValue * smartStrategy.length);
            const finalChoice = smartStrategy[chosenIndex];
            return finalChoice;
        }

        return randomChoice;
    }
}
