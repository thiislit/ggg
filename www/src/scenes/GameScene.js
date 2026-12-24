import { CONFIG } from '../data/config.js';
import { FatalityManager } from '../managers/FatalityManager.js';
import { OpponentAI } from '../managers/OpponentAI.js';
import { AudioManager } from '../managers/AudioManager.js';
import { DIALOGUES } from '../managers/DialogueManager.js';
import { OPPONENTS } from '../data/Opponents.js';
import { DataManager } from '../managers/DataManager.js';
import { CampaignManager } from '../managers/CampaignManager.js';
import { CombatUI } from '../ui/CombatUI.js';
import { CombatManager } from '../managers/CombatManager.js';
import { DialogueBox } from '../ui/components/DialogueBox.js';
import { LAYOUT } from '../data/Layout.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { TutorialManager } from '../managers/TutorialManager.js'; // Import TutorialManager
import { ChoiceControls } from '../ui/components/ChoiceControls.js';
import { resolvePlayerAvatar } from '../managers/CustomAvatar.js';
import { StatsManager } from '../managers/StatsManager.js';
import { RoundStreak } from '../managers/RoundStreak.js';
import { StreakBadge } from '../ui/components/StreakBadge.js';
import { CLASH_HIT_MS } from '../ui/components/ClashEffect.js';
import { achievementContext } from '../ui/components/AchievementToast.js';
import { GAME_STATE } from '../constants/game.js';
import { GameStateManager } from '../managers/GameStateManager.js';
import { OnlineVersusController } from './online/OnlineVersusController.js';
import { t, tList, DEFAULT_PLAYER_NAME } from '../managers/I18n.js';
import { ICON } from '../ui/components/PixelIcons.js';

export class GameScene extends Phaser.Scene {
    constructor() {
        super('GameScene');
        // Basic data initialization
        this.p1Health = 3;
        this.p2Health = 3;
        this.playerStats = [0, 0, 0];
        this.playerName = DEFAULT_PLAYER_NAME;
        this.dialogueDecks = { P1: {}, CPU: {} };

        // State Manager
        this.stateManager = new GameStateManager(this);
        this.currentState = GAME_STATE.IDLE;
        this.isPlayerRight = false; // Loaded in create

        this.currentOpponent = null; // Store current opponent for dialogues
        this.online = null; // OnlineVersusController (Online Versus only)
        this.shakeEvent = null; // Timer event for continuous camera shake
    }

    // --- STATE MANAGEMENT ---
    setState(newState) {
        this.currentState = newState;
        this.stateManager.setState(newState);
    }

    // --- CONTINUOUS SHAKE HANDLING ---
    startContinuousShake() {
        if (this.shakeEvent) return; // Already shaking

        // Start a repeating event that shakes the camera
        this.shakeEvent = this.time.addEvent({
            delay: 300, // Duration of each individual shake
            callback: () => {
                this.cameras.main.shake(300, 0.02);
            },
            loop: true,
        });
    }

    stopContinuousShake() {
        if (this.shakeEvent) {
            this.shakeEvent.destroy();
            this.shakeEvent = null;
        }
        this.cameras.main.shakeEffect.reset(); // Make sure any shake in progress stops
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
            this.online?.destroy(); // Closes the online room
            this.online = null;
            // Phaser keeps the start data if the scene is reopened WITHOUT data
            // (scene.start('GameScene')). Without this, Quick Play or Story would inherit
            // { isOnline, channel, rival } from the last online match.
            this.sys.settings.data = {};
        });

        /** @type {import('../data/Opponents.js').Opponent} */
        let enemy = OPPONENTS.ZORG; // Initialize with a default valid enemy

        // Load data
        this.playerName = DataManager.getName();
        this.playerSpecies = DataManager.getSpecies();
        this.playerPlanet = DataManager.getPlanet();
        this.playerAvatar = resolvePlayerAvatar(this);

        this.isPlayerRight = DataManager.isPlayerRight();

        // --- GAME MODE SETUP ---
        if (CampaignManager.isActive()) {
            const levelConfig = CampaignManager.getCurrentConfig();
            this.difficulty = levelConfig.difficulty;
            this.cpuName = levelConfig.name; // e.g. "OUTER RIM"
            enemy = OPPONENTS.ZORG; // Campaign mode always fights Zorg
            this.p2Health = 3; // For campaign, health is always 3

            // Change background according to level
            const bgScene = /** @type {import('./BackgroundScene.js').BackgroundScene} */ (
                this.scene.get('BackgroundScene')
            );
            if (bgScene) {
                bgScene.changeBackground(levelConfig.bg);
            }
        } else {
            // QUICK MODE (Standard)
            this.difficulty = DataManager.getDifficulty();

            let availableOpponents = [...OPPONENTS.QUICK_PLAY_POOL];

            if (DataManager.hasCompletedStory()) {
                availableOpponents.push(OPPONENTS.ZORG); // Add Zorg if story is completed
            }

            // Pick a random enemy from the Quick Play pool
            const randomEnemyIndex = Phaser.Math.Between(0, availableOpponents.length - 1);
            enemy = availableOpponents[randomEnemyIndex];

            this.p2Health = enemy.stats.health;
            this.cpuName = enemy.name;

            // Quick Play background: the usual space (with the chosen theme). With the story
            // completed, 70% of the time an epic campaign scenery also shows up.
            const campaignBackgrounds = [
                ASSET_KEYS.IMAGES.BG_CAMPAIGN_EASY,
                ASSET_KEYS.IMAGES.BG_CAMPAIGN_MEDIUM,
                ASSET_KEYS.IMAGES.BG_CAMPAIGN_HARD,
            ];
            const selectedBg =
                DataManager.hasCompletedStory() && Phaser.Math.Between(1, 100) <= 70
                    ? Phaser.Utils.Array.GetRandom(campaignBackgrounds)
                    : null;

            const bgScene = /** @type {import('./BackgroundScene.js').BackgroundScene} */ (
                this.scene.get('BackgroundScene')
            );
            if (bgScene) {
                bgScene.changeBackground(selectedBg);
            }
        }

        // Real online match: the opponent is the other player, not the CPU
        const onlineOpponent = this.online?.getOpponent();
        if (onlineOpponent) {
            enemy = onlineOpponent;
            this.p2Health = enemy.stats.health;
            this.cpuName = enemy.name;
        }

        this.ui = new CombatUI(this, enemy); // Pass enemy here!
        this.currentOpponent = enemy; // Store the determined enemy for later use, e.g., dialogues

        // Match reset
        this.p1Health = 3;
        this.playerStats = [0, 0, 0];
        this.activeBubbles = [];

        this.fatalityManager = new FatalityManager(this);
        this.ui.resetAIIndicator(); // Make sure the indicator starts red

        // Make sure the battle music is playing
        AudioManager.playMusic(this, ASSET_KEYS.AUDIO.MUSIC_BGM, { volume: 0.5 });

        // Build scene
        this.buildGame();
        this.applyTheme();

        // Start in IDLE waiting for the user
        this.setState(GAME_STATE.IDLE);

        // --- ENTRANCE EFFECT ---
        this.cameras.main.fadeIn(500, 0, 0, 0);

        // Initial "PLAY" button
        this.nextRondaBtn = this.ui.createNextRondaBtn(t('PLAY'), this.barY);
        this.setupNextRoundBtnListeners();

        this.tutorialManager = new TutorialManager(this); // Instantiate TutorialManager
        this.tutorialManager.checkTutorial(); // Call checkTutorial through the manager
    }

    buildGame() {
        const { width, height } = this.scale;
        const safeTop = this.game.registry.get('safeTop') || 0;
        const SAFE_TOP = Math.max(safeTop, 40);
        const CENTER_X = width / 2;
        const FOOT_Y = LAYOUT.getGridBottom(height);
        this.barY = FOOT_Y + LAYOUT.COMBAT.TIMER_BAR_OFFSET;

        // 1. Margins and grid
        this.ui.updateMainMargins(width, height);
        this.ui.drawGrid();

        const HUD_BASE_Y = SAFE_TOP + LAYOUT.HUD.OFFSET_Y;
        const HEARTS_Y = LAYOUT.getHeartsY(height);

        const p1X = this.isPlayerRight ? CENTER_X * 1.5 : CENTER_X * 0.5;
        const p2X = this.isPlayerRight ? CENTER_X * 0.5 : CENTER_X * 1.5;

        // 2. HUD and avatars
        this.ui.initHUD(p1X, p2X, HUD_BASE_Y, HEARTS_Y);
        this.ui.initAvatars(p1X, p2X, LAYOUT.getAvatarY(height));

        // 3. Emojis and time bars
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

        // Initial position of the AI indicator
        let indicatorBtnRef; // Button reference (mute or config)
        if (!this.isPlayerRight) {
            // Machine on the right
            indicatorBtnRef = this.ui.elements.muteBtn;
        } else {
            // Machine on the left
            indicatorBtnRef = this.ui.elements.configBtn;
        }
        // Place above the button's center, with a vertical offset so it sits "on top"
        const indicatorX_initial = indicatorBtnRef.getBounds().centerX;
        const indicatorY_initial = indicatorBtnRef.getBounds().top - 10; // 10px above the button's real top edge

        this.ui.elements.aiIndicator.setPosition(indicatorX_initial, indicatorY_initial);

        // References for animations (legacy support for FatalityManager if it uses them directly)
        // Ideally FatalityManager should use the UI, but for now we keep the references
        this.p1Emoji = this.ui.elements.p1Emoji;
        this.streakBadge = new StreakBadge(this);
        this.p2Emoji = this.ui.elements.p2Emoji;
        this.p1Status = this.ui.elements.p1NameTxt;
        this.p2Status = this.ui.elements.p2NameTxt;
        this.timeText1 = this.ui.elements.timeText1;
        this.timeText2 = this.ui.elements.timeText2;
    }

    // --- GAMEPLAY LOOP ---

    startRound() {
        // Previous cleanup
        if (this.nextRoundTimer) {
            this.nextRoundTimer.remove(false);
            this.nextRoundTimer = null;
        }
        if (this.nextRondaBtn) {
            this.nextRondaBtn.destroy();
            this.nextRondaBtn = null;
        }
        if (this.activeBubbles) {
            this.activeBubbles.forEach((b) => {
                if (b && b.destroy) b.destroy();
            });
            this.activeBubbles = [];
        }

        // Show the intro at the start of the match
        if (
            this.p1Health === 3 &&
            this.p2Health === this.currentOpponent.stats.health &&
            this.playerStats.every((s) => s === 0)
        ) {
            this.showDialogue(false, 'INTRO');
        }

        this.ui.stopTimer();
        this.ui.hideResultText();
        this.streakBadge.hide();
        this.resetButtonColors();
        this.ui.resetAIIndicator(); // Reset the AI indicator to red

        if (this.online?.controlsRounds) {
            // Real online: the indicator turns green when the rival chooses
            this.online.onRoundStarted();
        } else {
            // The AI picks its move in the first seconds (up to 3 seconds)
            this.time.delayedCall(Phaser.Math.Between(100, 3000), () => {
                // Random delay between 0.1 and 3 seconds
                this.cpuChoiceThisRound = this.getCpuChoice(); // The AI makes its choice
                this.ui.updateAIIndicator(CONFIG.COLORS.AI_READY_GREEN); // Turn the indicator green
            });
        }

        // State change -> COUNTDOWN
        this.setState(GAME_STATE.COUNTDOWN);

        // Start visual animation
        this.ui.animateRoundStart(this.isPlayerRight, CONFIG.TIMING.ROUND_DURATION, () => {});

        // Start the logic timer
        this.ui.runTimer(CONFIG.TIMING.ROUND_DURATION, () => {
            // Callback when time runs out
            if (this.currentState === GAME_STATE.COUNTDOWN) {
                if (this.online?.controlsRounds) {
                    this.online.lockChoice(-1);
                } else {
                    this.resolveRound(-1);
                }
            }
        });
    }

    handleInput(index) {
        // ONLY allow input during the countdown
        if (this.currentState !== GAME_STATE.COUNTDOWN) return;

        // Lock input immediately
        this.setState(GAME_STATE.LOCKED);
        this.ui.stopTimer(); // Stop the visual clock

        // Visual logic of the selected button
        this.playerStats[index]++;
        AudioManager.playSFX(
            this,
            [ASSET_KEYS.AUDIO.SFX_ROCK, ASSET_KEYS.AUDIO.SFX_PAPER, ASSET_KEYS.AUDIO.SFX_SCISSORS][
                index
            ]
        );
        if (navigator.vibrate) navigator.vibrate(20);

        // Visual feedback on the button
        const btn = this.p1Buttons[index];
        if (btn) {
            this.tweens.add({
                targets: btn,
                scale: 0.9,
                duration: CONFIG.TIMING.BUTTON_BOUNCE,
                yoyo: true,
            });
            const bg = btn.bg;
            const txt = btn.label;
            if (bg) bg.setFillStyle(0xffffff);
            if (txt) txt.setFill('#000000');
        }

        if (this.online?.controlsRounds) {
            // Real online: send the (committed) move and wait for the rival's
            this.online.lockChoice(index);
            return;
        }

        // Small dramatic delay before resolving
        this.time.delayedCall(800, () => this.resolveRound(index));
    }

    resolveRound(playerChoice, rivalChoice = this.cpuChoiceThisRound) {
        // Make sure the state is locked (in case it comes from the timer)
        this.setState(GAME_STATE.LOCKED);
        this.ui.stopTimer();

        const cpuChoice = rivalChoice; // AI: choice already stored. Online: the rival's revealed move

        // "Rock, Paper, Scissors... Shoot!" animation
        this.ui.animateResolutionShake(this.isPlayerRight, () => {
            this.showResults(playerChoice, cpuChoice);
        });
    }

    showResults(p1, p2) {
        this.setState(GAME_STATE.RESULT);

        const outcome = CombatManager.getRoundResult(p1, p2);
        StatsManager.recordRound(p1, outcome.result); // stats: move and result

        // Round win streak: badge in the center after the clash
        this.streakBadge.show(
            this.scale.width / 2,
            this.p1Emoji.y,
            RoundStreak.record(outcome.result),
            CLASH_HIT_MS + 380
        );

        this.p1Health += outcome.playerHealthChange;
        this.p2Health += outcome.cpuHealthChange;

        // Run effects
        AudioManager.playSFX(this, outcome.sound);

        // Vibrate if player loses a point
        if (outcome.playerHealthChange < 0 && DataManager.isVibrateEnabled() && navigator.vibrate) {
            navigator.vibrate(100);
        }

        // Show dialogues according to the result (CPU only)
        if (outcome.result === 'WIN') {
            this.showDialogue(false, 'LOSE'); // The CPU loses the round
        } else if (outcome.result === 'LOSE') {
            this.showDialogue(false, 'WIN'); // The CPU wins the round
        } else {
            this.showDialogue(false, 'DRAW'); // Draw
        }

        // Update UI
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
            () => {
                // --- CONTINUOUS SHAKE EFFECT FOR LEVEL 3 AFTER THE FIRST ROUND ---
                if (
                    outcome.result === 'WIN' &&
                    CampaignManager.isActive() &&
                    CampaignManager.state.currentLevel === 3 &&
                    CampaignManager.state.winsInRow === 1
                ) {
                    this.startContinuousShake();
                }

                // Decide the next step (Fatality or new round)
                if (this.p2Health <= 0) {
                    this.time.delayedCall(500, () =>
                        this.triggerFatality(p1, this.p2Emoji, this.p1Emoji, true)
                    );
                } else if (this.p1Health <= 0) {
                    this.time.delayedCall(500, () =>
                        this.triggerFatality(p2, this.p1Emoji, this.p2Emoji, false)
                    );
                } else {
                    // Wait a little and show the NEXT button
                    this.nextRoundTimer = this.time.delayedCall(800, () => {
                        this.setState(GAME_STATE.IDLE); // Volvemos a IDLE
                        this.online?.onBackToIdle(); // Online: red indicator until the rival presses NEXT
                        this.nextRondaBtn = this.ui.createNextRondaBtn(t('NEXT'), this.barY);
                        this.setupNextRoundBtnListeners();
                    });
                }
            }
        );
    }

    triggerFatality(choiceIndex, target, attacker, isPlayerWin) {
        this.streakBadge.hide();
        this.setState(GAME_STATE.FATALITY);

        // Vibrate for fatality impact
        if (DataManager.isVibrateEnabled() && navigator.vibrate) {
            navigator.vibrate([200, 50, 200]);
        }

        // Hide the HUD for the fatality
        this.tweens.add({
            targets: [
                this.p1Status,
                this.p2Status,
                this.ui.elements.p1Hearts,
                this.ui.elements.p2Hearts,
                this.timeText1,
                this.timeText2,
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
        this.stopContinuousShake(); // Make sure the shake stops when the game ends

        let campaignStatus = null;

        // --- CAMPAIGN LOGIC ---
        if (CampaignManager.isActive()) {
            if (isPlayerWin) {
                // registerWin returns a promise when leveling up (advanceLevel is async):
                // without await, LEVEL_UP / CAMPAIGN_COMPLETE were lost and the epilogue was never reached.
                const result = await CampaignManager.registerWin();
                campaignStatus = result ? result.status : null;
            } else {
                const lossResult = CampaignManager.registerLoss();
                campaignStatus = lossResult ? lossResult.status : null;
            }
        }

        // --- STANDARD LOGIC (streak) ---
        const winnerName = isPlayerWin ? this.playerName : this.cpuName;
        let streakData = { streak: 0, isNewRecord: false };

        if (!CampaignManager.isActive() && !this.isOnline) {
            // Only count the streak in Quick Play
            if (isPlayerWin) {
                streakData = await DataManager.registerQuickPlayWin();
            } else {
                await DataManager.registerQuickPlayLoss();
            }
        }

        // --- STATS AND ACHIEVEMENTS (the notice shows in GAME OVER / menu) ---
        const realOnline = Boolean(this.online?.isRealMatch);
        StatsManager.recordMatch({
            mode: realOnline ? 'online' : CampaignManager.isActive() ? 'story' : 'quick',
            isWin: isPlayerWin,
            flawless: isPlayerWin && this.p1Health >= 3,
        });
        StatsManager.check(achievementContext());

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
                        winner: winnerName,
                        streak: streakData.streak,
                        isNewRecord: streakData.isNewRecord,
                        campaignStatus: campaignStatus,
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

    // --- UI HELPERS & INPUTS ---

    setupNextRoundBtnListeners() {
        if (!this.nextRondaBtn) return;
        this.nextRondaBtn.on('pointerdown', () => {
            AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
            this.nextRondaBtn.setScale(0.9);
            if (navigator.vibrate) navigator.vibrate(20);
        });

        this.nextRondaBtn.on('pointerup', () => {
            // Only act while IDLE (prevents double clicks)
            if (this.currentState !== GAME_STATE.IDLE) return;
            if (this.online?.controlsRounds) {
                this.online.requestRound();
            } else {
                this.startRound();
            }
        });
    }

    switchSides() {
        // Only allow switching sides when not actively playing
        if (this.currentState !== GAME_STATE.IDLE) return;

        this.isPlayerRight = !this.isPlayerRight;
        DataManager.setIsPlayerRight(this.isPlayerRight);
        this.ui.drawGrid();

        const { width, height } = this.scale;
        this.ui.updateMainMargins(width, height);

        const CENTER_X = width * LAYOUT.COLUMNS.CENTER;
        const p1TargetX = this.isPlayerRight ? CENTER_X * 1.5 : CENTER_X * 0.5;
        const p2TargetX = this.isPlayerRight ? CENTER_X * 0.5 : CENTER_X * 1.5;

        // Switch animation (UI moves)
        this.tweens.add({
            targets: [
                this.ui.elements.p1Profile,
                this.ui.elements.p1Avatar,
                this.ui.elements.p1Hearts,
                this.ui.elements.p1Emoji,
                this.ui.elements.p1X,
            ],
            x: p1TargetX,
            duration: 400,
            ease: 'Power2',
        });

        let indicatorBtnRef; // Button reference (mute or config)
        // If the machine is on the right (!this.isPlayerRight), the indicator goes above muteBtn
        if (!this.isPlayerRight) {
            indicatorBtnRef = this.ui.elements.muteBtn;
        } else {
            // The machine is on the left (this.isPlayerRight), the indicator goes above configBtn
            indicatorBtnRef = this.ui.elements.configBtn;
        }
        // Place above the button's center, with a vertical offset so it sits "on top"
        const aiIndicatorTargetX = indicatorBtnRef.getBounds().centerX;
        const aiIndicatorTargetY = indicatorBtnRef.getBounds().top - 10; // 10px above the button's real top edge

        this.tweens.add({
            targets: [
                this.ui.elements.p2Profile,
                this.ui.elements.p2Avatar,
                this.ui.elements.p2Hearts,
                this.ui.elements.p2Emoji,
                this.ui.elements.p2X,
            ],
            x: p2TargetX,
            duration: 400,
            ease: 'Power2',
        });
        this.tweens.add({
            targets: this.ui.elements.aiIndicator,
            x: aiIndicatorTargetX,
            y: aiIndicatorTargetY,
            duration: 400,
            ease: 'Power2',
        }); // Also move in Y

        this.p1Emoji.setFlipX(!this.isPlayerRight);
        this.p2Emoji.setFlipX(this.isPlayerRight);

        // Move buttons and texts
        this.choiceControls.move(this.isPlayerRight, width);
        this.online?.onSwitchSides(width, this.isPlayerRight);
        this.tweens.add({
            targets: this.timeText1,
            x: LAYOUT.getColumnX(width, true),
            duration: 400,
            ease: 'Power2',
        });
        this.tweens.add({
            targets: this.timeText2,
            x: LAYOUT.getColumnX(width, false),
            duration: 400,
            ease: 'Power2',
        });

        this.ui.updateBarPositions(this.isPlayerRight, width);
    }

    resetButtonColors() {
        this.choiceControls.resetColors();
    }

    // --- UTILITIES ---

    getCpuChoice() {
        return OpponentAI.getChoice(this.difficulty, this.playerStats);
    }

    getDialoguePhrase(speaker, type) {
        if (speaker === 'CPU') {
            // Use the opponent currently loaded in the scene
            const enemy = this.currentOpponent;
            const typeKey = type.toLowerCase();
            if (enemy.dialogues && enemy.dialogues[typeKey]) {
                // The rival's own line, translated if it exists (OPP_ZORG_INTRO...)
                const key = `OPP_${enemy.name}_${type}`;
                const translated = t(key);
                return translated === key ? enemy.dialogues[typeKey] : translated;
            }
        }

        if (!this.dialogueDecks[speaker][type] || this.dialogueDecks[speaker][type].length === 0) {
            this.dialogueDecks[speaker][type] = Phaser.Utils.Array.Shuffle([
                ...(tList(`${speaker}_${type}`).length
                    ? tList(`${speaker}_${type}`)
                    : DIALOGUES[speaker][type]),
            ]);
        }
        return this.dialogueDecks[speaker][type].pop();
    }

    showDialogue(isP1, type) {
        // In Online Versus the rival is a person: they communicate with emojis, not CPU lines
        if (this.isOnline && !isP1) return;

        const speakerKey = isP1 ? 'P1' : 'CPU';
        const text = this.getDialoguePhrase(speakerKey, type);

        const { width, height } = this.scale;
        const CENTER_X = width / 2;
        let targetX = isP1
            ? this.isPlayerRight
                ? CENTER_X * 1.5
                : CENTER_X * 0.5
            : this.isPlayerRight
              ? CENTER_X * 0.5
              : CENTER_X * 1.5;
        const targetY = LAYOUT.getAvatarY(height) + 160; // Moved from 140 to 160 to avoid overlapping the avatar

        const color = isP1 ? CONFIG.COLORS.P1_BLUE : CONFIG.COLORS.CPU_RED;

        const bubble = new DialogueBox(this, targetX, targetY, text, color);
        if (!this.activeBubbles) this.activeBubbles = [];
        this.activeBubbles.push(bubble);
    }

    applyTheme() {
        const bgDim = DataManager.isBgDim();
        const bgScene = /** @type {import('./BackgroundScene.js').BackgroundScene} */ (
            this.scene.get('BackgroundScene')
        );
        if (bgScene && bgScene.applyDim) {
            bgScene.applyDim(bgDim);
        }

        this.ui.applyTheme();

        this.choiceControls.applyTheme();
        this.online?.applyTheme();

        this.updateMuteIcon();
    }

    updateMuteIcon() {
        if (this.ui.elements.muteBtn) {
            this.ui.elements.muteBtn.setIcon(this.sound.mute ? ICON.SOUND_OFF : ICON.SOUND_ON);
        }
    }

    pauseGame() {
        if (this.isPaused) return;
        this.isPaused = true;
        this.sound.pauseAll();
        if (this.currentState === GAME_STATE.COUNTDOWN || this.currentState === GAME_STATE.LOCKED) {
            this.tweens.pauseAll();
            // Note: the CombatUI timer also uses tweens, so it will be paused
        }

        const { width, height } = this.scale;
        this.pauseOverlay = this.add.container(0, 0).setDepth(4000);
        const bg = this.add
            .rectangle(0, 0, width, height, CONFIG.COLORS.BG_DARK, 0.7)
            .setOrigin(0)
            .setInteractive();
        const txt = this.add
            .text(width / 2, height / 2, t('PAUSED'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: CONFIG.FONTS.SIZES.TITLE,
                color: CONFIG.COLORS.TEXT_MAIN,
            })
            .setOrigin(0.5);
        const subTxt = this.add
            .text(width / 2, height / 2 + 60, t('TAP_TO_RESUME'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: CONFIG.FONTS.SIZES.NORMAL,
                color: CONFIG.THEME.primaryStr, // Phaser needs a text color (#rrggbb), not a number
            })
            .setOrigin(0.5);
        this.pauseOverlay.add([bg, txt, subTxt]);

        bg.on('pointerdown', () => this.resumeGame());
    }

    resumeGame() {
        if (!this.isPaused) return;
        this.isPaused = false;
        this.sound.resumeAll();
        if (this.currentState === GAME_STATE.COUNTDOWN || this.currentState === GAME_STATE.LOCKED) {
            this.tweens.resumeAll();
        }
        if (this.pauseOverlay) {
            this.pauseOverlay.destroy();
            this.pauseOverlay = null;
        }
    }
}
