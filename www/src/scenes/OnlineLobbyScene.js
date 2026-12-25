import { CONFIG } from '../data/config.js';
import { DataManager } from '../managers/DataManager.js';
import { AudioManager } from '../managers/AudioManager.js';
import { CampaignManager } from '../managers/CampaignManager.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { shareRoomCode } from '../managers/ShareManager.js';
import { PIXEL_SKIN, addPixelFrame } from '../ui/components/PixelFrame.js';
import { showTip } from '../ui/components/TipBubble.js';
import { TIPS } from '../managers/Onboarding.js';
import { t, displayName } from '../managers/I18n.js';
import { diagnoseConnection, DIAGNOSIS_MESSAGE } from '../managers/ConnectionDiagnosis.js';
import {
    SupabaseOnlineChannel,
    getSupabaseClient,
    generateRoomCode,
    createPlayerProfile,
    ROOM_CODE_LENGTH,
    MAX_PLAYERS,
} from '../managers/SupabaseOnlineChannel.js';
import { playSynth } from '../managers/SynthSound.js';

const MAX_CREATE_ATTEMPTS = 3;
const MATCH_START_DELAY_MS = 1200;
/** OK key: green, so it can be spotted at a glance. */
const OK_KEY_COLOR = CONFIG.PALETTE.CONFIRM;

/** Extra margin when joining before saying "ROOM NOT FOUND" (freshly created room). */
const JOIN_WAIT_MS = 4000;

/**
 * Online Versus room: create a room (shows a code) or join one
 * by typing the friend's code. When there are 2 players GameScene starts
 * and receives the already connected channel.
 */
export class OnlineLobbyScene extends Phaser.Scene {
    constructor() {
        super('OnlineLobbyScene');
    }

    /** @param {{ joinCode?: string }} [data] joinCode: came in an invite link */
    create(data) {
        const { width, height } = this.scale;
        this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');

        this.channel = null;
        this.channelListeners = [];
        this.handedOver = false;
        this.viewObjects = [];
        this.flowId = 0;
        this.enteredCode = '';
        this.matchTimer = null;

        this.add
            .text(width / 2, height * 0.12, t('ONLINE_VERSUS'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '28px',
                color: CONFIG.THEME.primaryStr,
            })
            .setOrigin(0.5);

        this.statusText = this.add
            .text(width / 2, height * 0.22, '', {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: CONFIG.FONTS.SIZES.NORMAL,
                color: CONFIG.THEME.secondaryStr,
                align: 'center',
                lineSpacing: 10,
                wordWrap: { width: width * 0.85 },
            })
            .setOrigin(0.5);

        this.events.once('shutdown', () => this.cleanup());
        this.cameras.main.fadeIn(400, 0, 0, 0);
        if (data?.joinCode && getSupabaseClient()) this.joinRoom(data.joinCode);
        else this.showMenu();
    }

    // --- VIEWS ---

    showMenu(message = '') {
        this.resetFlow();
        const { width, height } = this.scale;
        const isConfigured = Boolean(getSupabaseClient());

        this.setStatus(
            message || (isConfigured ? t('LOBBY_INTRO') : t('LOBBY_NOT_CONFIGURED')),
            message ? CONFIG.PALETTE.DANGER_STR : null
        );
        if (message) playSynth(this, 'error');

        let y = height * 0.4;
        const gap = height * 0.11;
        if (isConfigured) {
            this.addButton(width / 2, y, t('CREATE_ROOM'), CONFIG.THEME.PRIMARY, () =>
                this.createRoom()
            );
            y += gap;
            this.addButton(width / 2, y, t('JOIN_ROOM'), CONFIG.THEME.PRIMARY, () =>
                this.showJoin()
            );
            y += gap;
        }
        this.addButton(width / 2, y, t('PRACTICE'), CONFIG.THEME.ACCENT || 0x00ff00, () =>
            this.startGame({ channel: null, rival: null })
        );
        this.addButton(width / 2, height * 0.88, t('BACK'), CONFIG.THEME.SECONDARY, () =>
            this.scene.start('MainMenuScene')
        ).setClickSound('back');
    }

    showWaiting(code) {
        this.clearView();
        const { width, height } = this.scale;
        this.setStatus(t('SHARE_THIS_CODE'));
        this.addCodeDisplay(code);
        this.waitingText = this.track(
            this.add
                .text(width / 2, height * 0.52, t('WAITING_RIVAL'), {
                    fontFamily: CONFIG.FONTS.MAIN,
                    fontSize: CONFIG.FONTS.SIZES.NORMAL,
                    color: CONFIG.THEME.primaryStr,
                })
                .setOrigin(0.5)
        );
        this.tweens.add({
            targets: this.waitingText,
            alpha: 0.3,
            duration: 700,
            yoyo: true,
            repeat: -1,
        });
        this.addButton(width / 2, height * 0.66, t('SHARE_CODE'), CONFIG.THEME.PRIMARY, () =>
            this.shareCode(code)
        );
        const tip = showTip(this, {
            id: TIPS.LOBBY_SHARE,
            x: width / 2,
            y: height * 0.66 + 120,
            arrow: 'up',
            text: t('TIP_LOBBY_SHARE'),
        });
        if (tip) this.track(tip);
        this.addButton(width / 2, height * 0.88, t('CANCEL'), CONFIG.THEME.SECONDARY, () =>
            this.showMenu()
        );
    }

    /** Opens the phone's share menu (or copies the code if there is none). */
    async shareCode(code) {
        const result = await shareRoomCode(code);
        if (!this.waitingText) return; // the view changed while sharing
        if (result === 'copied') this.flashWaitingText(t('CODE_COPIED'));
        else if (result === 'unavailable') this.flashWaitingText(t('SHARE_UNAVAILABLE'));
    }

    flashWaitingText(text) {
        const label = this.waitingText;
        label.setText(text);
        this.time.delayedCall(1800, () => {
            if (this.waitingText === label) label.setText(t('WAITING_RIVAL'));
        });
    }

    showJoin(message = '') {
        this.resetFlow();
        const { width, height } = this.scale;
        this.enteredCode = '';
        this.setStatus(message || t('ENTER_CODE'), message ? CONFIG.PALETTE.DANGER_STR : null);
        if (message) playSynth(this, 'error');
        this.codeText = this.addCodeDisplay(this.formatCode(''));

        const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'];
        const keyW = 150;
        const keyH = 90;
        const gapX = 20;
        const gapY = 18;
        const startX = width / 2 - keyW - gapX;
        const startY = height * 0.45;
        keys.forEach((key, index) => {
            const col = index % 3;
            const row = Math.floor(index / 3);
            const keyObject = this.addKey(
                startX + col * (keyW + gapX),
                startY + row * (keyH + gapY),
                keyW,
                keyH,
                key,
                () => this.onKey(key),
                key === 'OK' ? { fill: OK_KEY_COLOR } : {}
            );
            if (key === 'OK') this.okKey = keyObject;
        });
        this.updateOkKey();

        this.addButton(width / 2, height * 0.88, t('BACK'), CONFIG.THEME.SECONDARY, () =>
            this.showMenu()
        ).setClickSound('back');
    }

    showConnecting(text) {
        this.clearView();
        this.setStatus(text);
        const { width, height } = this.scale;
        this.addButton(width / 2, height * 0.88, t('CANCEL'), CONFIG.THEME.SECONDARY, () =>
            this.showMenu()
        );
    }

    // --- FLOWS ---

    async createRoom() {
        const flow = this.resetFlow();
        this.showConnecting(t('CREATING_ROOM'));
        try {
            for (let attempt = 0; attempt < MAX_CREATE_ATTEMPTS; attempt++) {
                const code = generateRoomCode();
                const channel = this.newChannel(code);
                const others = await channel.connect();
                if (flow !== this.flowId) return channel.close();
                if (others.length > 0) {
                    channel.close(); // Code in use: try another
                    continue;
                }
                this.useChannel(channel);
                await channel.enter();
                if (flow !== this.flowId) return;
                this.showWaiting(code);
                return;
            }
            this.showMenu(t('CREATE_FAILED'));
        } catch (error) {
            if (flow !== this.flowId) return;
            console.warn('[Online] createRoom failed', error);
            const message = await this.connectionErrorMessage();
            if (flow === this.flowId) this.showMenu(message);
        }
    }

    /** Explains a failed connection: no internet, server down, or a passing glitch. */
    async connectionErrorMessage() {
        return t(DIAGNOSIS_MESSAGE[await diagnoseConnection()]);
    }

    async joinRoom(code) {
        const flow = this.resetFlow();
        this.showConnecting(t('JOINING_ROOM', { CODE: code }));
        try {
            const channel = this.newChannel(code);
            let others = await channel.connect();
            if (flow !== this.flowId) return channel.close();
            // Freshly created room: the host's presence may take a moment
            if (others.length === 0) {
                others = await channel.waitForOthers(JOIN_WAIT_MS);
                if (flow !== this.flowId) return channel.close();
            }
            if (others.length === 0) {
                channel.close();
                return this.showJoin(t('ROOM_NOT_FOUND'));
            }
            if (others.length >= MAX_PLAYERS) {
                channel.close();
                return this.showJoin(t('ROOM_FULL'));
            }
            this.useChannel(channel);
            await channel.enter();
        } catch (error) {
            if (flow !== this.flowId) return;
            console.warn('[Online] joinRoom failed', error);
            const message = await this.connectionErrorMessage();
            if (flow === this.flowId) this.showJoin(message);
        }
    }

    onKey(key) {
        // Digits click like keys; delete goes back; OK is a normal button
        if (key === 'OK') AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
        else playSynth(this, key === '⌫' ? 'back' : 'typing');
        if (key === '⌫') {
            this.enteredCode = this.enteredCode.slice(0, -1);
        } else if (key === 'OK') {
            if (this.enteredCode.length === ROOM_CODE_LENGTH) this.joinRoom(this.enteredCode);
            return;
        } else if (this.enteredCode.length < ROOM_CODE_LENGTH) {
            this.enteredCode += key;
        }
        this.codeText?.setText(this.formatCode(this.enteredCode));
        this.updateOkKey();
    }

    /** OK disabled while digits are missing; enabled and pulsing with the full code. */
    updateOkKey() {
        const ok = this.okKey;
        if (!ok?.active) return;
        const ready = this.enteredCode.length === ROOM_CODE_LENGTH;
        if (ok.getData('ready') === ready) return;
        ok.setData('ready', ready);
        this.tweens.killTweensOf(ok);
        ok.setScale(1).setAlpha(ready ? 1 : 0.4);
        if (ready) {
            this.tweens.add({
                targets: ok,
                scale: 1.08,
                duration: 350,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut',
            });
        }
    }

    onRivalJoined(rival) {
        this.clearView();
        this.setStatus(t('RIVAL_FOUND', { NAME: displayName(rival.name) }));
        AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_REVEAL);
        this.matchTimer?.remove(false);
        this.matchTimer = this.time.delayedCall(MATCH_START_DELAY_MS, () => {
            this.matchTimer = null;
            const currentRival = this.channel?.rival;
            if (!currentRival) return; // They left during the wait: onRivalLeft already updated the view
            this.startGame({ channel: this.channel, rival: currentRival });
        });
    }

    onRivalLeft() {
        this.matchTimer?.remove(false);
        this.matchTimer = null;
        if (this.channel) this.showWaiting(this.channel.roomCode);
    }

    startGame({ channel, rival }) {
        if (this.handedOver) return;
        this.handedOver = true;
        this.detachChannelListeners();
        CampaignManager.stopCampaign();
        this.cameras.main.fadeOut(300, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => {
            this.scene.start('GameScene', { isOnline: true, channel, rival });
        });
    }

    // --- CHANNEL ---

    newChannel(code) {
        return new SupabaseOnlineChannel({
            client: getSupabaseClient(),
            roomCode: code,
            profile: createPlayerProfile({
                name: DataManager.getStoredName(), // language independent: each side shows it in its own language
                avatar: DataManager.getPublicAvatar(), // the player's own photo is never sent
                species: DataManager.getSpecies(),
                planet: DataManager.getPlanet(),
            }),
        });
    }

    useChannel(channel) {
        this.channel = channel;
        this.channelListeners = [
            channel.on('rival-joined', (rival) => this.onRivalJoined(rival)),
            channel.on('rival-left', () => this.onRivalLeft()),
            channel.on('room-full', () => this.showJoin(t('ROOM_FULL'))),
        ];
    }

    detachChannelListeners() {
        this.channelListeners.forEach((off) => off());
        this.channelListeners = [];
    }

    /** Cancels whatever was in progress (room, connection) and returns the id of the new flow. */
    resetFlow() {
        this.flowId += 1;
        this.matchTimer?.remove(false);
        this.matchTimer = null;
        this.detachChannelListeners();
        this.channel?.close();
        this.channel = null;
        this.clearView();
        return this.flowId;
    }

    cleanup() {
        this.flowId += 1;
        this.detachChannelListeners();
        if (!this.handedOver) this.channel?.close();
        this.channel = null;
    }

    // --- UI HELPERS ---

    setStatus(text, color = null) {
        this.statusText.setText(text);
        this.statusText.setFill(
            color != null ? this.toColorString(color) : CONFIG.THEME.secondaryStr
        );
    }

    toColorString(color) {
        return typeof color === 'number' ? `#${color.toString(16).padStart(6, '0')}` : color;
    }

    formatCode(code) {
        return code.padEnd(ROOM_CODE_LENGTH, '_').split('').join(' ');
    }

    addCodeDisplay(text) {
        const { width, height } = this.scale;
        const frame = addPixelFrame(
            this,
            PIXEL_SKIN.PANEL,
            width / 2,
            height * 0.32,
            448,
            108,
            CONFIG.THEME.primary
        );
        if (frame) this.track(frame);
        else this.drawFlatCodeBox(width, height);
        return this.track(
            this.add
                .text(width / 2, height * 0.32, text, {
                    fontFamily: CONFIG.FONTS.MAIN,
                    fontSize: '40px',
                    color: CONFIG.THEME.primaryStr,
                })
                .setOrigin(0.5)
        );
    }

    /** Code box without WebGL (previous flat design). */
    drawFlatCodeBox(width, height) {
        const bg = this.track(this.add.graphics());
        bg.fillStyle(0x000000, 0.7);
        bg.fillRoundedRect(width / 2 - 220, height * 0.32 - 50, 440, 100, CONFIG.UI.BUTTON_RADIUS);
        bg.lineStyle(3, CONFIG.THEME.primary);
        bg.strokeRoundedRect(
            width / 2 - 220,
            height * 0.32 - 50,
            440,
            100,
            CONFIG.UI.BUTTON_RADIUS
        );
    }

    /**
     * Code keypad key. With `fill` it is a button filled with that color
     * (the OK key, green); without it, a dark window with a theme border.
     */
    addKey(x, y, w, h, label, onPress, { fill = null } = {}) {
        const container = this.track(this.add.container(x, y));
        const frame = fill
            ? addPixelFrame(this, PIXEL_SKIN.BUTTON, 0, 0, w, h, fill, 3)
            : addPixelFrame(this, PIXEL_SKIN.PANEL, 0, 0, w, h, CONFIG.THEME.primary, 3);
        const bg = this.add.graphics();
        const draw = (alpha) => {
            if (frame) {
                // 16-bit: lights up when pressed
                frame.setAlpha(alpha > 0.6 ? 0.6 : 1);
                return;
            }
            bg.clear();
            bg.fillStyle(fill ?? 0x000000, fill ? 1 : alpha);
            bg.fillRoundedRect(-w / 2, -h / 2, w, h, CONFIG.UI.BUTTON_RADIUS);
            bg.lineStyle(3, CONFIG.THEME.primary);
            bg.strokeRoundedRect(-w / 2, -h / 2, w, h, CONFIG.UI.BUTTON_RADIUS);
        };
        draw(0.6);
        const text = this.add
            .text(0, 0, label, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: label === '⌫' ? '32px' : '24px',
                color: fill ? '#000000' : CONFIG.THEME.primaryStr,
            })
            .setOrigin(0.5);
        if (fill && frame) text.setY(-2); // centered over the button's bevel
        container.add([frame, bg, text].filter(Boolean));
        container.setSize(w, h).setInteractive({ useHandCursor: true });
        container.on('pointerdown', () => {
            draw(0.9);
            onPress();
        });
        container.on('pointerup', () => draw(0.6));
        container.on('pointerout', () => draw(0.6));
        return container;
    }

    addButton(x, y, label, color, onClick) {
        return this.track(new RetroButton(this, x, y, label, color, onClick));
    }

    track(object) {
        this.viewObjects.push(object);
        return object;
    }

    clearView() {
        this.viewObjects.forEach((object) => {
            this.tweens.killTweensOf(object);
            object?.destroy?.();
        });
        this.viewObjects = [];
        this.waitingText = null;
        this.codeText = null;
        this.okKey = null;
    }
}
