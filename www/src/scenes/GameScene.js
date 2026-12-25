import { CONFIG } from '../data/config.js';
import { FatalityManager } from '../managers/FatalityManager.js';
import { OpponentAI } from '../managers/OpponentAI.js';
import { AudioManager } from '../managers/AudioManager.js';
import { DataManager } from '../managers/DataManager.js';
import { CampaignManager } from '../managers/CampaignManager.js';
import { CombatUI } from '../ui/CombatUI.js';
import { CombatManager } from '../managers/CombatManager.js';
import { LAYOUT } from '../data/Layout.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { TutorialManager } from '../managers/TutorialManager.js';
import { ChoiceControls } from '../ui/components/ChoiceControls.js';
import { resolvePlayerAvatar } from '../managers/CustomAvatar.js';
import { StatsManager } from '../managers/StatsManager.js';
import { vibrate } from '../managers/Vibration.js';
import { RoundStreak } from '../managers/RoundStreak.js';
import { StreakBadge } from '../ui/components/StreakBadge.js';
import { CLASH_HIT_MS } from '../ui/components/ClashEffect.js';
import { achievementContext } from '../ui/components/AchievementToast.js';
import { GAME_STATE } from '../constants/game.js';
import { GameStateManager } from '../managers/GameStateManager.js';
import { OnlineVersusController } from './online/OnlineVersusController.js';
import { t, DEFAULT_PLAYER_NAME } from '../managers/I18n.js';
import { ICON } from '../ui/components/PixelIcons.js';
import { setupOfflineMatch } from '../managers/MatchSetup.js';
import { recordMatchEnd } from '../managers/MatchEnd.js';
import { CombatDialogues } from './combat/CombatDialogues.js';
import { ContinuousShake } from './combat/ContinuousShake.js';
import { playHyperspaceJump } from '../ui/components/HyperspaceJump.js';
import { reactToRound, reactToMatchEnd } from './combat/VoyageReactions.js';
import { fighterColumns, aiIndicatorAnchor, animateSideSwitch } from './combat/CombatLayout.js';

/** Sound of each move: 0 rock, 1 paper, 2 scissors. */
const CHOICE_SFX = [
    ASSET_KEYS.AUDIO.SFX_ROCK,
    ASSET_KEYS.AUDIO.SFX_PAPER,
    ASSET_KEYS.AUDIO.SFX_SCISSORS,
];

/**
 * The combat screen, for every mode (Story, Quick Play, Online Versus).
 * This scene runs the round cycle (PLAY → countdown → choice → clash → result)
 * and decides where to go when the match ends. The pieces around it:
 * - MatchSetup: opponent and scenery · MatchEnd: progress, streak and stats.
 * - CombatUI / ChoiceControls: what is drawn · combat/CombatLayout: sides and the side switch.
 * - combat/CombatDialogues: speech bubbles · combat/ContinuousShake: level 3 shake.
 * - OnlineVersusController: everything online (it drives the rounds in a real match).
 */
export class GameScene extends Phaser.Scene {
    constructor() {
        super('GameScene');
        this.p1Health = 3;
        this.p2Health = 3;
        /** @type {import('../managers/OpponentAI.js').Round[]} rounds of this match (the AI reads them) */
        this.roundHistory = [];
        this.playerName = DEFAULT_PLAYER_NAME;

        this.stateManager = new GameStateManager(this);
        this.currentState = GAME_STATE.IDLE;
        this.isPlayerRight = false; // loaded in create

        this.currentOpponent = null;
        this.online = null; // OnlineVersusController (Online Versus only)
        this.dialogues = new CombatDialogues(this); // created once: the line decks last between matches
        this.shake = new ContinuousShake(this);
    }

    // --- STATE MANAGEMENT ---
    setState(newState) {
        this.currentState = newState;
        this.stateManager.setState(newState);
    }

    async create(data = {}) {
        this.isOnline = !!data.isOnline;
        // Online Versus: channel already connected from OnlineLobbyScene (no channel = PRACTICE)
        this.online = this.isOnline
            ? new OnlineVersusController(this, {
                  channel: data.channel,
                  rival: data.rival,
                  series: data.series, // rematch score (undefined in a new room)
              })
            : null;

        this.events.once('shutdown', () => {
            reactToMatchEnd(false); // the space outside goes back to normal speed
            this.online?.destroy(); // closes the online room
            this.online = null;
            // Phaser keeps the start data if the scene is reopened WITHOUT data
            // (scene.start('GameScene')). Without this, Quick Play or Story would inherit
            // { isOnline, channel, rival } from the last online match.
            this.sys.settings.data = {};
        });

        this.playerName = DataManager.getName();
        this.playerSpecies = DataManager.getSpecies();
        this.playerPlanet = DataManager.getPlanet();
        this.playerAvatar = resolvePlayerAvatar(this);
        this.isPlayerRight = DataManager.isPlayerRight();

        // Opponent and scenery for this mode
        const setup = setupOfflineMatch({
            campaignLevel: CampaignManager.getCurrentConfig(),
            difficulty: DataManager.getDifficulty(),
            storyCompleted: DataManager.hasCompletedStory(),
        });
        let enemy = setup.enemy;
        this.difficulty = setup.difficulty;
        this.cpuName = setup.cpuName;
        this.p2Health = setup.cpuHealth;
        /** @type {import('./BackgroundScene.js').BackgroundScene} */ (
            this.scene.get('BackgroundScene')
        )?.changeBackground(setup.background);

        // Real online match: the opponent is the other player, not the CPU
        const onlineOpponent = this.online?.getOpponent();
        if (onlineOpponent) {
            enemy = onlineOpponent;
            this.p2Health = enemy.stats.health;
            this.cpuName = enemy.name;
        }

        this.ui = new CombatUI(this, enemy);
        this.currentOpponent = enemy; // used by the dialogues

        // Match reset
        this.p1Health = 3;
        this.roundHistory = [];
        this.activeBubbles = [];

        this.fatalityManager = new FatalityManager(this);
        this.shake.stop(); // the shake outlives the scene: drop one left by a match quit midway
        this.ui.resetAIIndicator(); // the indicator starts red

        AudioManager.playMusic(this, ASSET_KEYS.AUDIO.MUSIC_BGM, { volume: 0.5 });

        this.buildGame();
        this.applyTheme();
        this.setState(GAME_STATE.IDLE); // wait for the player to press PLAY
        // Arrival at the battle sector: hyperspace jump behind the combat screen,
        // once the fade-in is over (the fade would hide it)
        this.cameras.main.once('camerafadeincomplete', () =>
            playHyperspaceJump(this.scene.get('BackgroundScene') ?? this, { flashScene: this })
        );
        this.cameras.main.fadeIn(500, 0, 0, 0);
        this.showNextButton(t('PLAY'));

        this.tutorialManager = new TutorialManager(this);
        this.tutorialManager.checkTutorial();
    }

    buildGame() {
        const { width, height } = this.scale;
        const safeTop = this.game.registry.get('safeTop') || 0;
        const SAFE_TOP = Math.max(safeTop, 40);
        const FOOT_Y = LAYOUT.getGridBottom(height);
        this.barY = FOOT_Y + LAYOUT.COMBAT.TIMER_BAR_OFFSET;

        // 1. Margins and grid
        this.ui.updateMainMargins(width, height);
        this.ui.drawGrid();

        const { p1X, p2X } = fighterColumns(width, this.isPlayerRight);

        // 2. HUD and avatars
        this.ui.initHUD(p1X, p2X, SAFE_TOP + LAYOUT.HUD.OFFSET_Y, LAYOUT.getHeartsY(height));
        this.ui.initAvatars(p1X, p2X, LAYOUT.getAvatarY(height));

        // 3. Hands and time bars
        this.ui.initRoundElements(p1X, p2X, LAYOUT.getEmojiY(height));
        this.ui.initTimerBars(width, this.barY);
        this.ui.updateBarPositions(this.isPlayerRight, width);

        // 4. Buttons and controls
        this.choiceControls = new ChoiceControls(this, (choiceIndex) =>
            this.handleInput(choiceIndex)
        );
        const controls = this.choiceControls.create(
            width,
            height,
            FOOT_Y,
            this.isPlayerRight,
            this.isOnline
        );
        this.p1Buttons = controls.playerButtons;
        this.p2Buttons = controls.cpuButtons;
        this.ui.initControls(width, height, 20);

        // 5. Emoji panel between players at the bottom (Online Versus only)
        this.online?.build({ width, footerTop: FOOT_Y, isPlayerRight: this.isPlayerRight });

        const anchor = aiIndicatorAnchor(this.ui, this.isPlayerRight);
        this.ui.elements.aiIndicator.setPosition(anchor.x, anchor.y);

        // Shortcuts used by the fatality and the HUD fade
        this.p1Emoji = this.ui.elements.p1Emoji;
        this.p2Emoji = this.ui.elements.p2Emoji;
        this.streakBadge = new StreakBadge(this);
    }

    // --- ROUND CYCLE ---

    startRound() {
        // Previous cleanup
        this.nextRoundTimer?.remove(false);
        this.nextRoundTimer = null;
        this.nextRondaBtn?.destroy();
        this.nextRondaBtn = null;
        this.dialogues.clear();

        // The rival introduces themselves at the start of the match
        if (
            this.p1Health === 3 &&
            this.p2Health === this.currentOpponent.stats.health &&
            this.roundHistory.length === 0
        ) {
            this.dialogues.show(false, 'INTRO');
        }

        this.ui.stopTimer();
        this.ui.hideResultText();
        this.streakBadge.hide();
        this.choiceControls.resetColors();
        this.ui.resetAIIndicator(); // red until the rival chooses

        if (this.online?.controlsRounds) {
            // Real online: the indicator turns green when the rival chooses
            this.online.onRoundStarted();
        } else {
            // The AI picks its move at a random moment in the first 3 seconds
            // (or right when the round resolves, if the player was faster)
            this.cpuChoiceThisRound = null;
            this.cpuPickTimer = this.time.delayedCall(Phaser.Math.Between(100, 3000), () =>
                this.pickCpuChoice()
            );
        }

        this.setState(GAME_STATE.COUNTDOWN);
        this.ui.animateRoundStart(this.isPlayerRight, CONFIG.TIMING.ROUND_DURATION, () => {});

        this.ui.runTimer(CONFIG.TIMING.ROUND_DURATION, () => {
            // Time ran out without a choice
            if (this.currentState !== GAME_STATE.COUNTDOWN) return;
            if (this.online?.controlsRounds) {
                this.online.lockChoice(-1);
            } else {
                this.resolveRound(-1);
            }
        });
    }

    handleInput(index) {
        // Input only during the countdown
        if (this.currentState !== GAME_STATE.COUNTDOWN) return;

        this.setState(GAME_STATE.LOCKED);
        this.ui.stopTimer();

        AudioManager.playSFX(this, CHOICE_SFX[index]);
        vibrate(20);

        // Feedback on the chosen button
        const btn = this.p1Buttons[index];
        if (btn) {
            this.tweens.add({
                targets: btn,
                scale: 0.9,
                duration: CONFIG.TIMING.BUTTON_BOUNCE,
                yoyo: true,
            });
            btn.bg?.setFillStyle(0xffffff);
            btn.label?.setFill('#000000');
        }

        if (this.online?.controlsRounds) {
            // Real online: send the (committed) move and wait for the rival's
            this.online.lockChoice(index);
            return;
        }

        // Small dramatic delay before resolving
        this.time.delayedCall(800, () => this.resolveRound(index));
    }

    /**
     * The AI chooses this round's move (once per round). It only reads the previous
     * rounds, so choosing late never lets it see the player's current move.
     */
    pickCpuChoice() {
        if (this.cpuChoiceThisRound !== null && this.cpuChoiceThisRound !== undefined) return;
        this.cpuPickTimer?.remove(false);
        this.cpuPickTimer = null;
        this.cpuChoiceThisRound = this.getCpuChoice();
        this.ui.updateAIIndicator(CONFIG.COLORS.AI_READY_GREEN);
    }

    /**
     * Both moves are known: "Rock, Paper, Scissors... Shoot!" and then the result.
     * @param {number} playerChoice 0–2, or -1 if time ran out
     * @param {number} [rivalChoice] online: the rival's revealed move (AI: left out)
     */
    resolveRound(playerChoice, rivalChoice) {
        if (rivalChoice === undefined) {
            // Against the AI: if the player chose before it did, it chooses now
            this.pickCpuChoice();
            rivalChoice = this.cpuChoiceThisRound;
        }
        this.setState(GAME_STATE.LOCKED); // in case it comes from the timer
        this.ui.stopTimer();
        this.ui.animateResolutionShake(this.isPlayerRight, () => {
            this.showResults(playerChoice, rivalChoice);
        });
    }

    showResults(p1, p2) {
        this.setState(GAME_STATE.RESULT);

        const outcome = CombatManager.getRoundResult(p1, p2);
        StatsManager.recordRound(p1, outcome.result);
        this.roundHistory.push({ player: p1, cpu: p2, result: outcome.result });

        // Round win streak: badge in the center after the clash
        this.streakBadge.show(
            this.scale.width / 2,
            this.p1Emoji.y,
            RoundStreak.record(outcome.result),
            CLASH_HIT_MS + 380
        );

        this.p1Health += outcome.playerHealthChange;
        this.p2Health += outcome.cpuHealthChange;
        // At the moment of the clash the ship speeds up (round won) or is pushed back (round lost)
        const [playerLives, rivalLives] = [this.p1Health, this.p2Health];
        this.time.delayedCall(CLASH_HIT_MS, () =>
            reactToRound(outcome.result, playerLives, rivalLives, this)
        );

        AudioManager.playSFX(this, outcome.sound);
        if (outcome.playerHealthChange < 0) vibrate(100);

        // The CPU reacts (its WIN is the player's LOSE)
        const cpuReaction = { WIN: 'LOSE', LOSE: 'WIN' }[outcome.result] || 'DRAW';
        this.dialogues.show(false, cpuReaction);

        if (this.isOnline && this.choiceControls) {
            this.choiceControls.showOnlineRivalChoice(p2);
        }
        this.ui.showRoundResult(
            p1,
            p2,
            outcome.result,
            this.p1Health,
            this.p2Health,
            outcome.text,
            outcome.color,
            () => this.afterRoundResult(outcome.result, p1, p2)
        );
    }

    /** After the result animation: fatality if someone ran out of lives, otherwise NEXT. */
    afterRoundResult(result, p1, p2) {
        // Story level 3: after the first won round Zorg's base starts collapsing
        // (rounds won in THIS match: winsInRow counts matches and is 0 until the level is passed)
        const roundsWon = this.roundHistory.filter((round) => round.result === 'WIN').length;
        if (
            result === 'WIN' &&
            roundsWon === 1 &&
            CampaignManager.isActive() &&
            CampaignManager.state.currentLevel === 3
        ) {
            this.shake.start();
        }

        if (this.p2Health <= 0) {
            this.time.delayedCall(500, () =>
                this.triggerFatality(p1, this.p2Emoji, this.p1Emoji, true)
            );
        } else if (this.p1Health <= 0) {
            this.time.delayedCall(500, () =>
                this.triggerFatality(p2, this.p1Emoji, this.p2Emoji, false)
            );
        } else {
            this.nextRoundTimer = this.time.delayedCall(800, () => {
                this.setState(GAME_STATE.IDLE);
                this.online?.onBackToIdle(); // online: red indicator until the rival presses NEXT
                this.showNextButton(t('NEXT'));
            });
        }
    }

    triggerFatality(choiceIndex, target, attacker, isPlayerWin) {
        this.streakBadge.hide();
        this.setState(GAME_STATE.FATALITY);

        vibrate([200, 50, 200]);

        // Hide the HUD for the fatality
        const els = this.ui.elements;
        this.tweens.add({
            targets: [
                els.p1NameTxt,
                els.p2NameTxt,
                els.p1Hearts,
                els.p2Hearts,
                els.timeText1,
                els.timeText2,
            ],
            alpha: 0,
            duration: 200,
        });

        this.fatalityManager.play(choiceIndex, target, attacker, isPlayerWin, (winState) =>
            this.finishGame(winState)
        );
    }

    async finishGame(isPlayerWin) {
        this.setState(GAME_STATE.GAME_OVER);
        this.shake.stop();
        reactToMatchEnd(isPlayerWin);

        const { campaignStatus, streak, isNewRecord } = await recordMatchEnd({
            isPlayerWin,
            isOnline: this.isOnline,
            isRealOnline: Boolean(this.online?.isRealMatch),
            playerHealth: this.p1Health,
            opponent: this.currentOpponent?.name, // its record in RIVAL FILES
            achievementContext: achievementContext(),
        });

        this.tweens.add({
            targets: this.cameras.main,
            alpha: 0,
            duration: CONFIG.TIMING.FADE_DURATION,
            onComplete: () => {
                if (campaignStatus === 'CAMPAIGN_COMPLETE') {
                    this.scene.start('EpilogueScene');
                } else if (campaignStatus === 'CONTINUE_LEVEL') {
                    this.scene.restart();
                } else {
                    this.scene.start('GameOverScene', {
                        winner: isPlayerWin ? this.playerName : this.cpuName,
                        streak,
                        isNewRecord,
                        campaignStatus,
                        isCampaign: CampaignManager.isActive(),
                        isOnline: this.isOnline,
                        isWin: isPlayerWin,
                        opponentName: this.cpuName, // online: the rival's name
                        // Real online: the room stays open in GAME OVER to offer a rematch
                        room: this.online?.releaseRoom(isPlayerWin) || null,
                    });
                }
            },
        });
    }

    // --- BUTTONS ---

    /** Big round button between rounds: PLAY at the start, NEXT afterwards. */
    showNextButton(label) {
        this.nextRondaBtn = this.ui.createNextRondaBtn(label, this.barY);
        this.nextRondaBtn.on('pointerdown', () => {
            AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
            this.nextRondaBtn.setScale(0.9);
            vibrate(20);
        });
        this.nextRondaBtn.on('pointerup', () => {
            if (this.currentState !== GAME_STATE.IDLE) return; // prevents double taps
            if (this.online?.controlsRounds) {
                this.online.requestRound();
            } else {
                this.startRound();
            }
        });
    }

    /** ⇄ button: the player moves to the other half (only between rounds). */
    switchSides() {
        if (this.currentState !== GAME_STATE.IDLE) return;
        this.isPlayerRight = !this.isPlayerRight;
        DataManager.setIsPlayerRight(this.isPlayerRight);
        animateSideSwitch(this);
    }

    getCpuChoice() {
        // Each rival has a personality (data/Opponents.js); the difficulty sets how much it shows
        return OpponentAI.getChoice(
            this.difficulty,
            this.roundHistory,
            this.currentOpponent?.style
        );
    }

    applyTheme() {
        /** @type {import('./BackgroundScene.js').BackgroundScene} */ (
            this.scene.get('BackgroundScene')
        )?.applyDim?.(DataManager.isBgDim());

        this.ui.applyTheme();
        this.choiceControls.applyTheme();
        this.online?.applyTheme();
        this.updateMuteIcon();
    }

    updateMuteIcon() {
        this.ui.elements.muteBtn?.setIcon(this.sound.mute ? ICON.SOUND_OFF : ICON.SOUND_ON);
    }
}
