import { CONFIG } from '../../data/config.js';
import { LAYOUT } from '../../data/Layout.js';
import { GAME_STATE } from '../../constants/game.js';
import { ASSET_KEYS } from '../../constants/AssetKeys.js';
import { AudioManager } from '../../managers/AudioManager.js';
import { createOnlineChannel } from '../../managers/OnlineChannel.js';
import { OnlineMatch } from '../../managers/OnlineMatch.js';
import { EmojiReactions, REACTION_EMOJIS } from '../../ui/components/EmojiReactions.js';
import { buildRivalOpponent } from '../../ui/components/CombatParticipants.js';
import { DialogueBox } from '../../ui/components/DialogueBox.js';
import { PIXEL_SKIN, addPixelFrame, addPixelImage } from '../../ui/components/PixelFrame.js';
import { PhotoShare } from '../../managers/PhotoShare.js';
import { setTextureFromDataUrl } from '../../managers/CustomAvatar.js';

/** Temporary texture with the rival's pixel art photo (lasts only for the match). */
const RIVAL_PHOTO_KEY = 'rival_photo';
import { VoiceButtons } from '../../ui/components/VoiceButtons.js';
import { VoiceChat, VOICE_COOLDOWN_MS } from '../../managers/VoiceChat.js';
import {
    VoiceRecorder,
    canRecordVoice,
    getAudioContext,
    playVoiceClip,
    VOICE_MAX_MS,
} from '../../managers/VoiceClip.js';
import { DataManager } from '../../managers/DataManager.js';
import { showTip } from '../../ui/components/TipBubble.js';
import { TIPS } from '../../managers/Onboarding.js';
import { StatsManager } from '../../managers/StatsManager.js';
import { checkAchievements } from '../../ui/components/AchievementToast.js';
import { t } from '../../managers/I18n.js';

const RETURN_TO_LOBBY_MS = 3000;
/** How long to wait for a disconnected rival before ending the match. */
export const RIVAL_GRACE_MS = 20000;
/** How long the room stays open after the end in case the rival is missing the last move. */
export const LINGER_MS = 15000;

/**
 * When the match ends, whoever sees the result first moves to GAME OVER within seconds.
 * If at that moment the rival had lost our last move (brief network drop),
 * closing the room would leave them on "WAITING FOR RIVAL..." with no way to recover.
 * That is why the room stays open LINGER_MS in the background (without a scene) and OnlineMatch
 * answers their retries. It does not close earlier even if the rival "leaves" the room:
 * that same brief drop often makes their presence disappear for a moment.
 *
 * If the room moved to GAME OVER (rematch), that scene owns it: here we only
 * retire the finished match and the channel stays open.
 */
function lingerThenClose(match, channel, { closeChannel = true } = {}) {
    match.silence();
    setTimeout(() => {
        match.destroy();
        if (closeChannel) channel.close();
    }, LINGER_MS);
}

/** @typedef {{ me: number, rival: number }} Series Matches won by each player in the room. */

/**
 * Everything specific to Online Versus inside GameScene:
 * channel with the rival, emoji panel, round sync and disconnection.
 *
 * GameScene only notifies it of game events (I chose, I pressed NEXT, I switched sides...)
 * and the controller decides what to do. That way Quick Play and Story don't depend on online.
 *
 * - With `channel` (coming from OnlineLobbyScene): a real match against another person.
 * - Without `channel`: practice (PRACTICE) against the AI with a simulated emoji rival.
 */
export class OnlineVersusController {
    /**
     * @param {any} scene
     * @param {{ channel?: any, rival?: any, series?: Series }} [options]
     *   `series`: accumulated rematch score in this room (0-0 in a new room).
     */
    constructor(scene, { channel = null, rival = null, series = { me: 0, rival: 0 } } = {}) {
        this.scene = scene;
        this.rival = rival;
        this.series = series;
        this.isRealMatch = Boolean(channel);
        this.channel = channel || createOnlineChannel({ emojis: REACTION_EMOJIS });
        this.match = null;
        this.emojiReactions = null;
        this.statusText = null;
        this.alertText = null;
        this.rivalGraceTimer = null;
        this.connectionLost = false;
        this.destroyed = false;
        this.roomReleased = false;
        this.unsubscribers = [];
        this.voice = null;
        this.voiceButtons = null;
        this.photoShare = null;
        this.hidePhotoButton = null;
        this.recorder = null;
    }

    /** Opponent the scene must show (the other player), or null to use the CPU. */
    getOpponent() {
        return this.isRealMatch && this.rival ? buildRivalOpponent(this.rival) : null;
    }

    /** true if rounds are coordinated by the network instead of the local AI. */
    get controlsRounds() {
        return Boolean(this.match);
    }

    /** Creates the emoji panel and hooks the rival's messages. Call after creating the controls. */
    build({ width, footerTop, isPlayerRight }) {
        const scene = this.scene;

        this.emojiReactions = new EmojiReactions(scene, {
            emojis: REACTION_EMOJIS,
            onSend: (emoji) => {
                AudioManager.playSFX(scene, ASSET_KEYS.AUDIO.SFX_BUTTON);
                this.channel?.send('emoji', { emoji });
            },
        });
        this.emojiReactions.create(
            LAYOUT.getOnlinePanelX(width, isPlayerRight),
            LAYOUT.getOnlineDisplayY(footerTop),
            LAYOUT.getEmojiBarY(footerTop)
        );

        this.unsubscribers = [
            // The rival's emojis appear in their container (the same one that reveals their move)
            this.channel.on('emoji', ({ emoji }) => {
                this.emojiReactions?.showInDisplay(scene.choiceControls?.onlineRivalDisplay, emoji);
            }),
            this.channel.on('rival-left', () => this.onRivalLeft()),
            this.channel.on('rival-joined', (rival) => this.onRivalRejoined(rival)),
            this.channel.on('connection', ({ connected }) => this.onConnectionChange(connected)),
        ];

        if (this.isRealMatch) this.createSeriesBadge(width, isPlayerRight);
        if (this.isRealMatch) this.setupVoice();
        if (this.isRealMatch) this.setupPhotoShare();

        if (this.isRealMatch) {
            this.match = new OnlineMatch(this.channel, {
                roundDurationMs: CONFIG.TIMING.ROUND_DURATION,
                // Fallback if the visual timer froze (app in the background)
                onLocalTimeout: () => {
                    if (scene.currentState === GAME_STATE.COUNTDOWN) this.lockChoice(-1);
                },
                onRivalReady: () => {
                    // Visual notice: the rival already pressed PLAY/NEXT
                    if (scene.currentState === GAME_STATE.IDLE) {
                        scene.ui.updateAIIndicator(CONFIG.COLORS.AI_READY_GREEN);
                    }
                },
                onRoundStart: () => scene.startRound(),
                onRivalLocked: () => scene.ui.updateAIIndicator(CONFIG.COLORS.AI_READY_GREEN),
                onRoundResolved: (myChoice, rivalChoice) => {
                    this.hideStatus();
                    scene.resolveRound(myChoice, rivalChoice);
                },
            });
        }
    }

    // --- EVENTS NOTIFIED BY GameScene ---

    /** PLAY/NEXT pressed: tell the rival and wait until they are ready too. */
    requestRound() {
        if (!this.match || this.match.meReady) return;
        const scene = this.scene;
        if (scene.nextRondaBtn) {
            scene.nextRondaBtn.destroy();
            scene.nextRondaBtn = null;
        }
        this.showStatus(t('WAITING_RIVAL'));
        this.match.markReady(); // If the rival was already ready, the round starts right here
    }

    onRoundStarted() {
        this.hideStatus();
    }

    /** The player chose (or ran out of time: -1). Resolves when both moves arrive. */
    lockChoice(choice) {
        // May arrive twice (button + time limit): only the first one counts
        if (!this.match || this.match.myChoice !== undefined) return;
        const scene = this.scene;
        scene.setState(GAME_STATE.LOCKED);
        scene.ui.stopTimer();
        this.match.lock(choice);
        if (!this.match.resolved) this.showStatus(t('WAITING_RIVAL'));
    }

    /** Back to IDLE after a round: the indicator turns red until the rival presses NEXT. */
    onBackToIdle() {
        if (this.match && !this.match.rivalReady) this.scene.ui.resetAIIndicator();
    }

    onSwitchSides(width, isPlayerRight) {
        this.emojiReactions?.move(LAYOUT.getOnlinePanelX(width, isPlayerRight));
        this.seriesScoreText?.setText(this.formatSeries(isPlayerRight));
    }

    /** "2 - 1" with each number on the side of the screen where each player is. */
    formatSeries(isPlayerRight) {
        const { me, rival } = this.series;
        return isPlayerRight ? `${rival} - ${me}` : `${me} - ${rival}`;
    }

    applyTheme() {
        this.emojiReactions?.applyTheme();
    }

    // --- VOICE MESSAGES ---

    /** Voice buttons on the avatar corners + VoiceChat rules. */
    setupVoice() {
        const scene = this.scene;
        const { p1Avatar, p2Avatar } = scene.ui?.elements || {};
        if (!p1Avatar || !p2Avatar) return; // without avatars there is nowhere to put the buttons
        this.voiceButtons = new VoiceButtons(scene, {
            myAvatar: p1Avatar,
            rivalAvatar: p2Avatar,
            onMyTap: () => this.onMicTap(),
            onRivalTap: () => {
                if (!this.voice?.rivalEnabled) return this.voiceButtons?.hint(t('RIVAL_VOICE_OFF'));
                const muted = this.voice.toggleRivalMute();
                this.voiceButtons?.hint(muted ? t('RIVAL_MUTED') : t('RIVAL_UNMUTED'));
            },
        });
        this.voice = new VoiceChat(this.channel, {
            enabled: DataManager.isVoiceChatOn(),
            onPlay: (clip) => this.playRivalVoice(clip),
            onChange: (state) => this.voiceButtons?.render(state),
        });
        this.voiceButtons.render(this.voice.state);

        // First online match: show where the microphone is
        scene.time.delayedCall(1500, () => {
            if (this.destroyed) return;
            showTip(scene, {
                id: TIPS.MATCH_VOICE,
                x: p1Avatar.x,
                y: p1Avatar.y + 175,
                arrow: 'up',
                text: t('TIP_MATCH_VOICE'),
            });
        });

        // If they turn it off/on in OPTIONS during the match
        const settings = scene.scene.get('SettingsScene');
        const syncSetting = () => this.voice?.setEnabled(DataManager.isVoiceChatOn());
        settings?.events?.on('settings-closed', syncSetting);
        this.unsubscribers.push(() => settings?.events?.off('settings-closed', syncSetting));
    }

    /** Your button: turn voice on, or record/send a message of up to 5 s. */
    async onMicTap() {
        const voice = this.voice;
        const buttons = this.voiceButtons;
        if (!voice || !buttons) return;

        if (!voice.enabled) {
            if (!canRecordVoice()) return buttons.hint(t('NO_MIC'));
            await DataManager.setVoiceChat(true);
            voice.setEnabled(true);
            return buttons.hint(t('VOICE_ON_HINT'));
        }
        if (voice.recording) return this.recorder?.stop(); // tap again: send now
        if (!voice.rivalEnabled) return buttons.hint(t('RIVAL_VOICE_OFF'));
        if (!voice.beginRecording()) return; // in the pause between messages

        const context = getAudioContext(this.scene);
        if (!context) {
            voice.cancelRecording();
            return buttons.hint(t('NO_MIC'));
        }
        this.recorder = new VoiceRecorder(context, { gain: DataManager.getMicGain() });
        AudioManager.duckMusic(true);
        buttons.startCountdown(VOICE_MAX_MS);
        try {
            const clip = await this.recorder.record(VOICE_MAX_MS);
            if (this.destroyed) return;
            buttons.stopCountdown();
            if (voice.finishRecording(clip)) {
                buttons.speak('mine', clip.ms);
                StatsManager.recordVoiceSent();
                checkAchievements(this.scene);
            } else buttons.hint(t('NOT_SENT'));
            // When the pause ends the button is ready again
            this.scene.time.delayedCall(VOICE_COOLDOWN_MS + 50, () =>
                this.voiceButtons?.render(this.voice.state)
            );
        } catch (error) {
            console.warn('[Voice] recording failed', error);
            if (this.destroyed) return;
            buttons.stopCountdown();
            voice.cancelRecording();
            buttons.hint(t('MIC_BLOCKED'));
        } finally {
            AudioManager.duckMusic(false);
            this.recorder = null;
        }
    }

    playRivalVoice(clip) {
        const source = playVoiceClip(
            getAudioContext(this.scene),
            clip,
            DataManager.getVoiceVolume()
        );
        if (!source) return;
        AudioManager.duckMusic(true);
        source.onended = () => AudioManager.duckMusic(false);
        this.voiceButtons?.speak('rival', clip.ms);
    }

    // --- RIVAL PHOTO ---

    /** Mutual exchange of pixel art photos (PHOTO SHARING on for both). */
    setupPhotoShare() {
        const scene = this.scene;
        if (!scene.ui?.elements?.p2Avatar) return;
        this.photoShare = new PhotoShare(this.channel, {
            enabled: DataManager.isPhotoSharingOn(),
            getPortrait: () => DataManager.getShareablePortrait(),
            onRivalPhoto: (data, info) => this.showRivalPhoto(data, info),
        });
        const settings = scene.scene.get('SettingsScene');
        const sync = () => this.photoShare?.setEnabled(DataManager.isPhotoSharingOn());
        settings?.events?.on('settings-closed', sync);
        this.unsubscribers.push(() => settings?.events?.off('settings-closed', sync));
    }

    /**
     * Puts the rival's photo in their frame, or their in-game avatar if `data` is null.
     * The 🙈/👁️ button stays while there is a photo (`info.available`), even if hidden.
     */
    async showRivalPhoto(data, { available = Boolean(data), hidden = false } = {}) {
        const scene = this.scene;
        const container = scene.ui?.elements?.p2Avatar;
        const participants = scene.ui?.participants;
        if (!container || !participants) return;
        // Go back to the original image first: that way the texture can be replaced
        participants.setAvatarTexture(container);
        if (available) this.updatePhotoToggle(container, hidden);
        else this.hidePhotoButton?.setVisible(false);
        if (!data) {
            if (!available && scene.textures.exists(RIVAL_PHOTO_KEY)) {
                scene.textures.remove(RIVAL_PHOTO_KEY);
            }
            return;
        }
        const ok = await setTextureFromDataUrl(scene, RIVAL_PHOTO_KEY, data);
        if (!ok || this.destroyed || this.photoShare?.visiblePhoto !== data) return;
        participants.setAvatarTexture(container, RIVAL_PHOTO_KEY);
    }

    /** Visible button, with 🙈 (photo shown: tap to hide) or 👁️ (hidden: tap to see). */
    updatePhotoToggle(container, hidden) {
        const button = this.getHidePhotoButton(container);
        button.setVisible(true);
        button.icon.setText(hidden ? '👁️' : '🙈');
    }

    /** 🙈/👁️ in the top-left corner of the rival's avatar: hide or show their photo again. */
    getHidePhotoButton(container) {
        if (this.hidePhotoButton) return this.hidePhotoButton;
        const scene = this.scene;
        const button = scene.add.container(-104, -104);
        const bg =
            addPixelImage(scene, PIXEL_SKIN.ROUND, 0, 0, 3, CONFIG.PALETTE.OFF_DARK) ||
            scene.add.circle(0, 0, 36, CONFIG.PALETTE.OFF_DARK);
        const icon = scene.add
            .text(0, -1, '🙈', { fontSize: '30px', padding: { x: 4, y: 4 } })
            .setOrigin(0.5);
        button.add([bg, icon]);
        button.icon = icon;
        button.setSize(88, 88).setInteractive({ useHandCursor: true });
        button.on('pointerdown', (pointer, x, y, event) => {
            event?.stopPropagation?.();
            AudioManager.playSFX(scene, ASSET_KEYS.AUDIO.SFX_BUTTON);
            const hidden = this.photoShare?.toggleHidden();
            this.voiceButtons?.hint(hidden ? t('RIVAL_PHOTO_HIDDEN') : t('RIVAL_PHOTO_SHOWN'));
        });
        container.add(button);
        this.hidePhotoButton = button;
        return button;
    }

    // --- INTERNALS ---

    showStatus(text) {
        const scene = this.scene;
        if (!this.statusText) {
            const { width } = scene.scale;
            this.statusText = scene.add
                .text(width / 2, scene.barY - 40, '', {
                    fontFamily: CONFIG.FONTS.MAIN,
                    fontSize: CONFIG.FONTS.SIZES.NORMAL,
                    color: CONFIG.THEME.primaryStr,
                    backgroundColor: '#000000',
                    padding: { x: 12, y: 8 },
                })
                .setOrigin(0.5)
                .setDepth(2100);
            scene.tweens.add({
                targets: this.statusText,
                alpha: 0.4,
                duration: 600,
                yoyo: true,
                repeat: -1,
            });
        }
        this.statusText.setText(text).setVisible(true);
    }

    hideStatus() {
        this.statusText?.setVisible(false);
    }

    /** Big notice in the center (own connection or the rival's). */
    showAlert(text) {
        const scene = this.scene;
        if (!this.alertText) {
            const { width, height } = scene.scale;
            this.alertText = scene.add
                .text(width / 2, height / 2, '', {
                    fontFamily: CONFIG.FONTS.MAIN,
                    fontSize: CONFIG.FONTS.SIZES.NORMAL,
                    color: CONFIG.THEME.secondaryStr,
                    backgroundColor: '#000000',
                    align: 'center',
                    lineSpacing: 10,
                    padding: { x: 16, y: 12 },
                })
                .setOrigin(0.5)
                .setDepth(3500);
        }
        this.alertText.setText(text).setVisible(true);
    }

    /**
     * Series score ("SERIES 1 - 0") in the center, between both players' hearts.
     * Only in rematches: in the first match it would always be 0 - 0.
     */
    createSeriesBadge(width, isPlayerRight) {
        const { me, rival } = this.series;
        if (me + rival === 0) return;
        const scene = this.scene;
        const y = LAYOUT.getHeartsY(scene.scale.height); // same line as the hearts

        const label = (text, dy, size, color) =>
            scene.add
                .text(0, dy, text, { fontFamily: CONFIG.FONTS.MAIN, fontSize: size, color })
                .setOrigin(0.5);
        this.seriesScoreText = label(this.formatSeries(isPlayerRight), 12, '16px', '#ffffff');
        const box =
            addPixelFrame(scene, PIXEL_SKIN.PANEL, 0, 0, 138, 72, CONFIG.THEME.primary, 3) ||
            scene.add.rectangle(0, 0, 124, 64, 0x000000, 1).setStrokeStyle(2, CONFIG.THEME.primary);
        this.seriesBadge = scene.add
            .container(width / 2, y, [
                box,
                label(t('SERIES'), -14, '10px', CONFIG.PALETTE.MUTED_STR),
                this.seriesScoreText,
            ])
            .setDepth(1500); // above the grid
    }

    hideAlert() {
        this.alertText?.setVisible(false);
    }

    /** Shows the most important notice still active (or none). */
    refreshAlert() {
        if (this.connectionLost) this.showAlert(t('CONNECTION_LOST'));
        else if (this.rivalGraceTimer) this.showAlert(t('RIVAL_DISCONNECTED'));
        else this.hideAlert();
    }

    isMatchOver() {
        return [GAME_STATE.FATALITY, GAME_STATE.GAME_OVER].includes(this.scene.currentState);
    }

    onConnectionChange(connected) {
        if (!this.isRealMatch || this.isMatchOver()) return;
        this.connectionLost = !connected;
        this.refreshAlert();
    }

    /**
     * The rival disappeared from the room. It may be a brief drop (tunnel, network change,
     * app in the background): they get RIVAL_GRACE_MS to come back before ending.
     */
    onRivalLeft() {
        // When the match ends both leave the room: that is not abandoning
        if (this.isMatchOver()) return;
        if (!this.isRealMatch) return this.endMatchRivalGone();
        if (this.rivalGraceTimer) return;
        this.rivalGraceTimer = this.scene.time.delayedCall(RIVAL_GRACE_MS, () => {
            this.rivalGraceTimer = null;
            this.endMatchRivalGone();
        });
        this.refreshAlert();
    }

    /** The rival came back within the grace period: the match continues where it was. */
    onRivalRejoined(rival) {
        if (!this.rivalGraceTimer) return;
        if (this.rival?.id && rival?.id && rival.id !== this.rival.id) return; // another person
        this.rivalGraceTimer.remove(false);
        this.rivalGraceTimer = null;
        this.refreshAlert();
        // OnlineMatch resends recover any message lost during the drop
    }

    endMatchRivalGone() {
        const scene = this.scene;
        if (this.isMatchOver()) return;
        this.hideAlert();

        const { width, height } = scene.scale;
        const notice = new DialogueBox(
            scene,
            width / 2,
            height / 2,
            t('RIVAL_LEFT_ROOM'),
            CONFIG.COLORS.CPU_RED
        );
        if (!scene.activeBubbles) scene.activeBubbles = [];
        scene.activeBubbles.push(notice);

        if (this.isRealMatch) {
            this.match?.destroy();
            this.match = null;
            this.hideStatus();
            scene.setState(GAME_STATE.GAME_OVER);
            scene.time.delayedCall(RETURN_TO_LOBBY_MS, () => scene.scene.start('OnlineLobbyScene'));
        }
    }

    /**
     * When the match ends: hands the room (channel + rival + series score, already
     * updated with this match) to GAME OVER to offer a rematch.
     * Returns null if there is no room to hand over (practice, abandon, rival gone).
     * @param {boolean} isWin Did this player win the match?
     * @returns {{ channel: import('../../managers/OnlineChannel.js').OnlineChannel, rival: any, series: Series } | null}
     */
    releaseRoom(isWin) {
        if (!this.isRealMatch || !this.match || !this.channel || this.channel.closed) return null;
        if (!this.isMatchOver()) return null;
        this.roomReleased = true;
        const series = {
            me: this.series.me + (isWin ? 1 : 0),
            rival: this.series.rival + (isWin ? 0 : 1),
        };
        return { channel: this.channel, rival: this.channel.rival || this.rival, series };
    }

    /**
     * Closes the room and frees everything. GameScene calls it when shutting down.
     * If the match ended normally, it keeps answering for a while in the
     * background (see `lingerThenClose`); if abandoned midway, it closes now so the rival
     * knows. If the room was handed to GAME OVER (`releaseRoom`), it is not closed here.
     */
    destroy() {
        if (this.destroyed) return;
        this.destroyed = true;
        this.rivalGraceTimer?.remove(false);
        this.rivalGraceTimer = null;
        this.unsubscribers.forEach((off) => off());
        this.unsubscribers = [];
        if (this.match && this.channel && this.isRealMatch && this.isMatchOver()) {
            lingerThenClose(this.match, this.channel, { closeChannel: !this.roomReleased });
        } else {
            this.match?.destroy();
            this.channel?.close();
        }
        this.match = null;
        this.statusText = null;
        this.alertText = null;
        this.channel = null;
        this.emojiReactions?.destroy();
        this.emojiReactions = null;
        this.recorder?.release();
        if (this.recorder) AudioManager.duckMusic(false);
        this.recorder = null;
        this.voice?.destroy();
        this.voice = null;
        this.voiceButtons?.destroy();
        this.voiceButtons = null;
        this.photoShare?.destroy();
        this.photoShare = null;
        this.hidePhotoButton = null;
        // The rival's photo is not saved: it is deleted when the match ends
        if (this.scene?.textures?.exists(RIVAL_PHOTO_KEY)) {
            this.scene.ui?.participants?.setAvatarTexture(this.scene.ui.elements.p2Avatar);
            this.scene.textures.remove(RIVAL_PHOTO_KEY);
        }
    }
}
