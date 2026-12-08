import { DataManager } from '../managers/DataManager.js';
import { AudioManager } from '../managers/AudioManager.js';
import { CONFIG } from '../data/config.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { Switch } from '../ui/components/Switch.js';
import { Slider } from '../ui/components/Slider.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { PIXEL_SKIN, addPixelFrame } from '../ui/components/PixelFrame.js';
import { t } from '../managers/I18n.js';
import { pixelText } from '../ui/components/PixelText.js';
import { createSpaceParallax } from '../ui/components/SpaceParallax.js';
import {
    VoiceRecorder,
    canRecordVoice,
    getAudioContext,
    playVoiceClip,
} from '../managers/VoiceClip.js';

const TEST_MS = 3000;
const METER_BLOCKS = 10;
const METER_COLORS = {
    LOW: null,
    MID: CONFIG.PALETTE.GOLD,
    HIGH: CONFIG.PALETTE.REC,
    OFF: 0x333333,
};

/** Slider (0–1, centro = normal) ↔ nivel guardado (0–2, 1 = normal). */
export const levelToSlider = (level) => Math.min(1, Math.max(0, level / 2));
export const sliderToLevel = (value, min = 0) => Math.max(min, Math.round(value * 20) / 10);

/** Cuántos bloques del medidor se encienden para un pico 0–1. */
export function meterBlocks(peak) {
    return Math.min(METER_BLOCKS, Math.ceil(Math.max(0, peak) * METER_BLOCKS));
}

/**
 * Panel de ajustes de los mensajes de voz (se abre desde OPTIONS):
 * - VOICE CHAT encendido/apagado
 * - MIC LEVEL: ganancia del micrófono
 * - TEST MIC: graba 3 s con medidor de nivel y te lo reproduce tal como lo oiría el rival
 * - RIVAL VOLUME: a qué volumen oyes al rival
 */
export class VoiceSettingsScene extends Phaser.Scene {
    constructor() {
        super('VoiceSettingsScene');
    }

    create() {
        const { width, height } = this.scale;
        const colors = CONFIG.THEME;
        const text = (x, y, value, size = 'BODY', color = colors.PRIMARY_STR) =>
            pixelText(this, x, y, value, { size, color });

        this.recorder = null;
        this.playback = null;
        this.testing = false;

        // Fondo que bloquea lo de abajo (OPTIONS)
        this.add
            .rectangle(0, 0, width, height, colors.BG, 0.97)
            .setOrigin(0)
            .setDepth(-100)
            .setInteractive()
            .on('pointerdown', (p, x, y, event) => event?.stopPropagation());
        createSpaceParallax(this, DataManager.getBgTheme()); // el espacio deslizándose, debajo de todo

        text(width / 2, height * 0.1, t('ONLINE'), '28px');

        // 1. Encendido / apagado
        this.add
            .text(width / 2 - 140, height * 0.2, t('VOICE_CHAT'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '14px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0, 0.5);
        new Switch(this, width / 2, height * 0.2, DataManager.isVoiceChatOn(), (on) =>
            DataManager.setVoiceChat(on)
        ).setX(width / 2 + 30);

        // 2. Nivel del micrófono
        text(width / 2, height * 0.29, t('MIC_LEVEL'), '12px');
        this.micValue = text(width / 2, height * 0.375, '', '12px', '#ffffff');
        this.showLevel(this.micValue, DataManager.getMicGain());
        new Slider(
            this,
            width / 2,
            height * 0.335,
            240,
            levelToSlider(DataManager.getMicGain()),
            (v) => {
                const gain = sliderToLevel(v, 0.1);
                DataManager.setMicGain(gain);
                this.showLevel(this.micValue, gain);
            }
        );

        // 3. Prueba con medidor
        new RetroButton(this, width / 2, height * 0.47, t('TEST_MIC'), colors.PRIMARY, () =>
            this.testMic()
        );
        this.createMeter(width / 2, height * 0.555);
        this.status = text(
            width / 2,
            height * 0.61,
            t('AIM_YELLOW'),
            '12px',
            CONFIG.PALETTE.SUBTLE_STR
        );

        // 4. Volumen del rival
        text(width / 2, height * 0.69, t('RIVAL_VOLUME'), '12px');
        this.volumeValue = text(width / 2, height * 0.775, '', '12px', '#ffffff');
        this.showLevel(this.volumeValue, DataManager.getVoiceVolume());
        new Slider(
            this,
            width / 2,
            height * 0.735,
            240,
            levelToSlider(DataManager.getVoiceVolume()),
            (v) => {
                const volume = sliderToLevel(v);
                DataManager.setVoiceVolume(volume);
                this.showLevel(this.volumeValue, volume);
            }
        );

        // 5. Fotos pixel art con el rival (mutuo, apagado por defecto)
        this.add
            .text(width / 2 - 140, height * 0.83, t('PHOTO_SHARING'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '14px',
                color: colors.PRIMARY_STR,
            })
            .setOrigin(0, 0.5);
        new Switch(this, width / 2, height * 0.83, DataManager.isPhotoSharingOn(), (on) =>
            DataManager.setPhotoSharing(on)
        ).setX(width / 2 + 30);
        text(width / 2, height * 0.865, t('PHOTO_SHARING_HINT'), '9px', CONFIG.PALETTE.MUTED_STR);

        // 6. Volver
        text(width / 2, height * 0.92, t('BACK'), '18px')
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', (p, x, y, event) => {
                event?.stopPropagation();
                AudioManager.playSFX(this, ASSET_KEYS.AUDIO.SFX_BUTTON);
                this.events.emit('voice-settings-closed');
                this.scene.stop();
            });

        this.events.once('shutdown', () => this.stopTest());
    }

    showLevel(label, level) {
        label.setText(level <= 0 ? t('OFF') : `x${level.toFixed(1)}`);
    }

    /** Medidor de 10 bloques: tema (bien), amarillo (ideal/fuerte), rojo (saturado). */
    createMeter(x, y) {
        const blockW = 30;
        const gap = 6;
        const total = METER_BLOCKS * blockW + (METER_BLOCKS - 1) * gap;
        addPixelFrame(this, PIXEL_SKIN.PANEL, x, y, total + 32, 52, CONFIG.THEME.PRIMARY, 2);
        this.meter = Array.from({ length: METER_BLOCKS }, (_, i) =>
            this.add.rectangle(
                x - total / 2 + blockW / 2 + i * (blockW + gap),
                y,
                blockW,
                24,
                METER_COLORS.OFF
            )
        );
    }

    setMeter(peak) {
        const lit = meterBlocks(peak);
        this.meter?.forEach((block, i) => {
            if (!block.active) return;
            const on = i < 6 ? CONFIG.THEME.PRIMARY : i < 8 ? METER_COLORS.MID : METER_COLORS.HIGH;
            block.setFillStyle(i < lit ? on : METER_COLORS.OFF);
        });
    }

    /** Graba 3 s mostrando el nivel y lo reproduce tal como lo oiría el rival. */
    async testMic() {
        if (this.testing) return;
        if (!canRecordVoice()) return this.status.setText(t('NO_MIC'));
        const context = getAudioContext(this);
        if (!context) return this.status.setText(t('NO_MIC'));

        this.testing = true;
        this.recorder = new VoiceRecorder(context, {
            gain: DataManager.getMicGain(),
            onLevel: (peak) => this.setMeter(peak),
        });
        AudioManager.duckMusic(true);
        this.status.setText(t('TALK_NOW')).setColor('#ffffff');
        try {
            const clip = await this.recorder.record(TEST_MS);
            if (!this.sys.isActive()) return;
            this.setMeter(0);
            this.status.setText(t('PLAYING_BACK'));
            this.playback = playVoiceClip(context, clip, DataManager.getVoiceVolume());
            if (!this.playback) throw new Error('empty clip');
            this.playback.onended = () => {
                this.playback = null;
                if (this.sys.isActive())
                    this.status.setText(t('AIM_YELLOW')).setColor(CONFIG.PALETTE.SUBTLE_STR);
                this.endTest();
            };
            return;
        } catch (error) {
            console.warn('[Voice] mic test failed', error);
            if (this.sys.isActive())
                this.status.setText(t('MIC_BLOCKED')).setColor(CONFIG.PALETTE.DANGER_STR);
        }
        this.endTest();
    }

    endTest() {
        if (!this.testing) return;
        this.testing = false;
        this.recorder = null;
        AudioManager.duckMusic(false);
    }

    stopTest() {
        this.recorder?.release();
        try {
            this.playback?.stop();
        } catch {
            // ya terminó
        }
        this.playback = null;
        this.endTest();
    }
}
