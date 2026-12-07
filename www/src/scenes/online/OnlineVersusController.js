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

/** Textura temporal con la foto pixel art del rival (solo dura la partida). */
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

const RETURN_TO_LOBBY_MS = 3000;
/** Tiempo que se espera a un rival desconectado antes de dar la partida por terminada. */
export const RIVAL_GRACE_MS = 20000;
/** Tiempo que la sala sigue abierta tras el final por si al rival le falta la última jugada. */
export const LINGER_MS = 15000;

/**
 * Al acabar la partida, quien ve el resultado primero pasa a GAME OVER en unos segundos.
 * Si en ese momento al rival se le había perdido nuestra última jugada (microcorte de red),
 * cerrar la sala lo dejaría en "WAITING FOR RIVAL..." sin forma de recuperarla.
 * Por eso la sala sigue abierta LINGER_MS en segundo plano (sin escena) y OnlineMatch
 * responde a sus reintentos. No se cierra antes aunque el rival "salga" de la sala:
 * ese mismo microcorte suele hacer desaparecer su presencia un momento.
 *
 * Si la sala pasó a GAME OVER (revancha), esa escena es su dueña: aquí solo se
 * retira la partida terminada y el canal sigue abierto.
 */
function lingerThenClose(match, channel, { closeChannel = true } = {}) {
    match.silence();
    setTimeout(() => {
        match.destroy();
        if (closeChannel) channel.close();
    }, LINGER_MS);
}

/** @typedef {{ me: number, rival: number }} Series Partidas ganadas por cada uno en la sala. */

/**
 * Todo lo específico de Online Versus dentro de GameScene:
 * canal con el rival, panel de emojis, sincronización de rondas y desconexión.
 *
 * GameScene solo le avisa de eventos de juego (elegí, pulsé NEXT, cambié de lado...)
 * y el controlador decide qué hacer. Así Quick Play y Story no dependen del online.
 *
 * - Con `channel` (venido de OnlineLobbyScene): partida real contra otra persona.
 * - Sin `channel`: práctica (PRACTICE) contra la IA con un rival de emojis simulado.
 */
export class OnlineVersusController {
    /**
     * @param {any} scene
     * @param {{ channel?: any, rival?: any, series?: Series }} [options]
     *   `series`: marcador acumulado de las revanchas en esta sala (0-0 en una sala nueva).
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

    /** Oponente que debe mostrar la escena (el otro jugador), o null para usar la CPU. */
    getOpponent() {
        return this.isRealMatch && this.rival ? buildRivalOpponent(this.rival) : null;
    }

    /** true si las rondas las coordina la red en vez de la IA local. */
    get controlsRounds() {
        return Boolean(this.match);
    }

    /** Crea el panel de emojis y engancha los mensajes del rival. Llamar tras crear los controles. */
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
            // Los emojis del rival aparecen en su contenedor (el mismo que revela su jugada)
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
                // Respaldo si el temporizador visual se congeló (app en segundo plano)
                onLocalTimeout: () => {
                    if (scene.currentState === GAME_STATE.COUNTDOWN) this.lockChoice(-1);
                },
                onRivalReady: () => {
                    // Aviso visual: el rival ya pulsó PLAY/NEXT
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

    // --- EVENTOS QUE AVISA GameScene ---

    /** PLAY/NEXT pulsado: avisar al rival y esperar a que él también esté listo. */
    requestRound() {
        if (!this.match || this.match.meReady) return;
        const scene = this.scene;
        if (scene.nextRondaBtn) {
            scene.nextRondaBtn.destroy();
            scene.nextRondaBtn = null;
        }
        this.showStatus('WAITING FOR RIVAL...');
        this.match.markReady(); // Si el rival ya estaba listo, la ronda empieza aquí mismo
    }

    onRoundStarted() {
        this.hideStatus();
    }

    /** El jugador eligió (o se le acabó el tiempo: -1). Se resuelve al llegar ambas jugadas. */
    lockChoice(choice) {
        // Puede llegar dos veces (botón + tiempo límite): solo vale la primera
        if (!this.match || this.match.myChoice !== undefined) return;
        const scene = this.scene;
        scene.setState(GAME_STATE.LOCKED);
        scene.ui.stopTimer();
        this.match.lock(choice);
        if (!this.match.resolved) this.showStatus('WAITING FOR RIVAL...');
    }

    /** Vuelta a IDLE tras una ronda: el indicador vuelve a rojo hasta que el rival pulse NEXT. */
    onBackToIdle() {
        if (this.match && !this.match.rivalReady) this.scene.ui.resetAIIndicator();
    }

    onSwitchSides(width, isPlayerRight) {
        this.emojiReactions?.move(LAYOUT.getOnlinePanelX(width, isPlayerRight));
        this.seriesScoreText?.setText(this.formatSeries(isPlayerRight));
    }

    /** "2 - 1" con cada número del lado de la pantalla donde está cada jugador. */
    formatSeries(isPlayerRight) {
        const { me, rival } = this.series;
        return isPlayerRight ? `${rival} - ${me}` : `${me} - ${rival}`;
    }

    applyTheme() {
        this.emojiReactions?.applyTheme();
    }

    // --- MENSAJES DE VOZ ---

    /** Botones de voz en las esquinas de los avatares + reglas de VoiceChat. */
    setupVoice() {
        const scene = this.scene;
        const { p1Avatar, p2Avatar } = scene.ui?.elements || {};
        if (!p1Avatar || !p2Avatar) return; // sin avatares no hay dónde poner los botones
        this.voiceButtons = new VoiceButtons(scene, {
            myAvatar: p1Avatar,
            rivalAvatar: p2Avatar,
            onMyTap: () => this.onMicTap(),
            onRivalTap: () => {
                if (!this.voice?.rivalEnabled) return this.voiceButtons?.hint('RIVAL VOICE IS OFF');
                const muted = this.voice.toggleRivalMute();
                this.voiceButtons?.hint(muted ? 'RIVAL MUTED' : 'RIVAL UNMUTED');
            },
        });
        this.voice = new VoiceChat(this.channel, {
            enabled: DataManager.isVoiceChatOn(),
            onPlay: (clip) => this.playRivalVoice(clip),
            onChange: (state) => this.voiceButtons?.render(state),
        });
        this.voiceButtons.render(this.voice.state);

        // Primera partida online: enseñar dónde está el micrófono
        scene.time.delayedCall(1500, () => {
            if (this.destroyed) return;
            showTip(scene, {
                id: TIPS.MATCH_VOICE,
                x: p1Avatar.x,
                y: p1Avatar.y + 175,
                arrow: 'up',
                text: 'TAP THE MIC ON YOUR AVATAR\nTO SEND 5-SECOND VOICE\nMESSAGES TO YOUR RIVAL',
            });
        });

        // Si lo apaga/enciende en OPTIONS durante la partida
        const settings = scene.scene.get('SettingsScene');
        const syncSetting = () => this.voice?.setEnabled(DataManager.isVoiceChatOn());
        settings?.events?.on('settings-closed', syncSetting);
        this.unsubscribers.push(() => settings?.events?.off('settings-closed', syncSetting));
    }

    /** Tu botón: activar la voz, o grabar/enviar un mensaje de hasta 5 s. */
    async onMicTap() {
        const voice = this.voice;
        const buttons = this.voiceButtons;
        if (!voice || !buttons) return;

        if (!voice.enabled) {
            if (!canRecordVoice()) return buttons.hint('NO MICROPHONE');
            await DataManager.setVoiceChat(true);
            voice.setEnabled(true);
            return buttons.hint('VOICE ON\nTURN OFF IN OPTIONS');
        }
        if (voice.recording) return this.recorder?.stop(); // tocar otra vez: enviar ya
        if (!voice.rivalEnabled) return buttons.hint('RIVAL VOICE IS OFF');
        if (!voice.beginRecording()) return; // en pausa entre mensajes

        const context = getAudioContext(this.scene);
        if (!context) {
            voice.cancelRecording();
            return buttons.hint('NO MICROPHONE');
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
            } else buttons.hint('NOT SENT');
            // Al acabar la pausa el botón vuelve a estar listo
            this.scene.time.delayedCall(VOICE_COOLDOWN_MS + 50, () =>
                this.voiceButtons?.render(this.voice.state)
            );
        } catch (error) {
            console.warn('[Voice] recording failed', error);
            if (this.destroyed) return;
            buttons.stopCountdown();
            voice.cancelRecording();
            buttons.hint('MICROPHONE BLOCKED');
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

    // --- FOTO DEL RIVAL ---

    /** Intercambio mutuo de fotos pixel art (PHOTO SHARING en ambos). */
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
     * Pone la foto del rival en su marco, o su avatar del juego si `data` es null.
     * El botón 🙈/👁️ se queda mientras haya foto (`info.available`), aunque esté oculta.
     */
    async showRivalPhoto(data, { available = Boolean(data), hidden = false } = {}) {
        const scene = this.scene;
        const container = scene.ui?.elements?.p2Avatar;
        const participants = scene.ui?.participants;
        if (!container || !participants) return;
        // Volver primero a la imagen original: así se puede reemplazar la textura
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

    /** Botón visible, con 🙈 (foto a la vista: tocar para ocultar) o 👁️ (oculta: tocar para ver). */
    updatePhotoToggle(container, hidden) {
        const button = this.getHidePhotoButton(container);
        button.setVisible(true);
        button.icon.setText(hidden ? '👁️' : '🙈');
    }

    /** 🙈/👁️ en la esquina superior izquierda del avatar del rival: ocultar o volver a ver su foto. */
    getHidePhotoButton(container) {
        if (this.hidePhotoButton) return this.hidePhotoButton;
        const scene = this.scene;
        const button = scene.add.container(-104, -104);
        const bg =
            addPixelImage(scene, PIXEL_SKIN.ROUND, 0, 0, 3, 0x666666) ||
            scene.add.circle(0, 0, 36, 0x666666);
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
            this.voiceButtons?.hint(hidden ? 'RIVAL PHOTO HIDDEN' : 'RIVAL PHOTO SHOWN');
        });
        container.add(button);
        this.hidePhotoButton = button;
        return button;
    }

    // --- INTERNOS ---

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

    /** Aviso grande en el centro (conexión propia o del rival). */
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
     * Marcador de la serie ("SERIES 1 - 0") en el centro, entre los corazones de ambos.
     * Solo en revanchas: en la primera partida siempre sería 0 - 0.
     */
    createSeriesBadge(width, isPlayerRight) {
        const { me, rival } = this.series;
        if (me + rival === 0) return;
        const scene = this.scene;
        const y = LAYOUT.getHeartsY(scene.scale.height); // misma línea que los corazones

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
                label('SERIES', -14, '10px', '#888888'),
                this.seriesScoreText,
            ])
            .setDepth(1500); // por encima de la cuadrícula
    }

    hideAlert() {
        this.alertText?.setVisible(false);
    }

    /** Muestra el aviso más importante que siga vigente (o ninguno). */
    refreshAlert() {
        if (this.connectionLost) this.showAlert('CONNECTION LOST\nRECONNECTING...');
        else if (this.rivalGraceTimer) this.showAlert('RIVAL DISCONNECTED\nWAITING FOR THEM...');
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
     * El rival desapareció de la sala. Puede ser un corte breve (túnel, cambio de red,
     * app en segundo plano): se le da RIVAL_GRACE_MS para volver antes de terminar.
     */
    onRivalLeft() {
        // Al terminar la partida ambos salen de la sala: eso no es un abandono
        if (this.isMatchOver()) return;
        if (!this.isRealMatch) return this.endMatchRivalGone();
        if (this.rivalGraceTimer) return;
        this.rivalGraceTimer = this.scene.time.delayedCall(RIVAL_GRACE_MS, () => {
            this.rivalGraceTimer = null;
            this.endMatchRivalGone();
        });
        this.refreshAlert();
    }

    /** El rival volvió dentro del periodo de gracia: la partida sigue donde estaba. */
    onRivalRejoined(rival) {
        if (!this.rivalGraceTimer) return;
        if (this.rival?.id && rival?.id && rival.id !== this.rival.id) return; // otra persona
        this.rivalGraceTimer.remove(false);
        this.rivalGraceTimer = null;
        this.refreshAlert();
        // Los reenvíos de OnlineMatch recuperan cualquier mensaje perdido durante el corte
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
            'YOUR RIVAL LEFT THE ROOM',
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
     * Al terminar la partida: entrega la sala (canal + rival + marcador de la serie, ya
     * actualizado con esta partida) a GAME OVER para ofrecer revancha.
     * Devuelve null si no hay sala que entregar (práctica, abandono, rival ido).
     * @param {boolean} isWin ¿Ganó este jugador la partida?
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
     * Cierra la sala y libera todo. GameScene lo llama al apagarse.
     * Si la partida terminó normalmente, la partida sigue respondiendo un rato en segundo
     * plano (ver `lingerThenClose`); si se abandona a mitad, se cierra ya para que el rival
     * lo sepa. Si la sala se entregó a GAME OVER (`releaseRoom`), no se cierra aquí.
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
        // La foto del rival no se guarda: se borra al acabar la partida
        if (this.scene?.textures?.exists(RIVAL_PHOTO_KEY)) {
            this.scene.ui?.participants?.setAvatarTexture(this.scene.ui.elements.p2Avatar);
            this.scene.textures.remove(RIVAL_PHOTO_KEY);
        }
    }
}
