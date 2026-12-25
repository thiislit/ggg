import { CONFIG } from '../data/config.js';
import { DataManager } from '../managers/DataManager.js';
import { AudioManager } from '../managers/AudioManager.js';
import { RetroButton } from './components/RetroButton.js';
import { LAYOUT } from '../data/Layout.js';
import { CombatParticipants } from './components/CombatParticipants.js';
import { CombatTimer } from './components/CombatTimer.js';
import { PIXEL_SKIN, BORDER_SLICE, addPixelFrame, addPixelImage } from './components/PixelFrame.js';
import { t } from '../managers/I18n.js';
import { playClash, resetClash, CLASH_HIT_MS } from './components/ClashEffect.js';
import { ICON, addIconButton } from './components/PixelIcons.js';
import { shakeCamera, flashCamera } from '../managers/Motion.js';
import { playSynth } from '../managers/SynthSound.js';

/** Pixel size of the 16-bit screen frame (4-pixel border = 12 px). */
const BORDER_PIXEL = 3;

export class CombatUI {
    constructor(scene, enemy) {
        // Add enemy parameter
        this.scene = scene;
        this.enemy = enemy; // Store enemy
        this.elements = {}; // Container for Phaser references
        this.participants = new CombatParticipants(scene, enemy, this.elements);
        this.timer = new CombatTimer(scene, this.elements);
    }

    // --- MARGINS & GRID ---
    updateMainMargins(width, height) {
        // 16-bit frame (rebuilt if the size changes; the color is repainted)
        const frame = this.elements.mainFrame;
        if (frame && (frame.getData('w') !== width || frame.getData('h') !== height)) {
            frame.destroy();
            this.elements.mainFrame = null;
        }
        if (!this.elements.mainFrame) {
            this.elements.mainFrame = addPixelFrame(
                this.scene,
                PIXEL_SKIN.BORDER,
                width / 2,
                height / 2,
                width,
                height,
                CONFIG.THEME.primary,
                BORDER_PIXEL,
                BORDER_SLICE // rounded corners that follow the screen curve
            );
            this.elements.mainFrame?.setDepth(1000).setData({ w: width, h: height });
        }
        if (this.elements.mainFrame) {
            this.elements.mainFrame.setTint(CONFIG.THEME.primary);
            return;
        }

        if (!this.elements.mainMargin) {
            this.elements.mainMargin = this.scene.add.graphics().setDepth(1000);
        }
        this.elements.mainMargin.clear();
        const BORDER_W = 10;
        const borderColor = CONFIG.THEME.primary;
        this.elements.mainMargin.lineStyle(BORDER_W, borderColor, 1);
        this.elements.mainMargin.beginPath();
        this.elements.mainMargin.strokeRect(
            BORDER_W / 2,
            BORDER_W / 2,
            width - BORDER_W,
            height - BORDER_W
        );
        this.elements.mainMargin.strokePath();
    }

    drawGrid() {
        if (!this.elements.gridGraphics) {
            this.elements.gridGraphics = this.scene.add.graphics().setDepth(900);
        }
        this.elements.gridGraphics.clear();
        const { width, height } = this.scene.scale;
        const CENTER_X = width / 2;
        const gridColor = CONFIG.THEME.primary;

        // 1. Center Vertical Line
        this.elements.gridGraphics.lineStyle(4, 0xffffff, 0.3);
        this.elements.gridGraphics.beginPath();
        this.elements.gridGraphics.lineBetween(CENTER_X, 0, CENTER_X, height);
        this.elements.gridGraphics.strokePath();

        // 2. Horizontal Lines
        this.elements.gridGraphics.lineStyle(4, gridColor, 1);
        const topY = LAYOUT.getGridTop(height);
        this.elements.gridGraphics.beginPath();
        this.elements.gridGraphics.lineBetween(0, topY, width, topY);
        const bottomY = LAYOUT.getGridBottom(height);
        this.elements.gridGraphics.lineBetween(0, bottomY, width, bottomY);
        this.elements.gridGraphics.strokePath();
    }

    // --- HUD (PROFILE CARDS AND HEARTS) ---
    initHUD(p1X, p2X, baseY, heartsY) {
        this.participants.initHUD(p1X, p2X, baseY, heartsY);
    }

    updateHeartsUI(container, lives) {
        this.participants.updateHearts(container, lives);
    }

    // --- AVATARS ---
    initAvatars(p1X, p2X, y) {
        this.participants.initAvatars(p1X, p2X, y);
    }

    // --- TIME BARS ---
    initTimerBars(width, barY) {
        this.timer.init(width, barY);
    }

    updateBarPositions(isPlayerRight, width) {
        this.timer.updatePositions(isPlayerRight, width);
    }

    // --- CONTROLS (BOTTOM BUTTONS) ---
    initControls(width, height, _safeBottom) {
        // const SAFE_BOTTOM = Math.max(safeBottom, 20); // Removed as unused
        const BTN_Y = height - LAYOUT.CONTROLS.BTN_Y_OFFSET;

        // Config
        this.elements.configBtn = addIconButton(this.scene, 45, BTN_Y, ICON.GEAR).setDepth(5000);

        this.elements.configBtn.on('pointerdown', (pointer, localX, localY, event) => {
            if (event) event.stopPropagation();
            AudioManager.playSFX(this.scene, 'sfx_button');
            this.scene.tweens.add({
                targets: this.elements.configBtn,
                scale: 1.2,
                duration: 100,
                yoyo: true,
            });
            this.scene.scene.launch('SettingsScene');
            // Against the CPU the match waits while OPTIONS is open (otherwise the round
            // timer runs out behind it). A real online round runs on both phones: no pause.
            const pauseMatch = !this.scene.online?.controlsRounds;
            if (pauseMatch) this.scene.scene.pause();
            this.scene.scene.get('SettingsScene').events.once('settings-closed', () => {
                if (pauseMatch) this.scene.scene.resume();
                this.scene.applyTheme();
            });
        });

        // Mute
        this.elements.muteBtn = addIconButton(
            this.scene,
            width - 45,
            BTN_Y,
            this.scene.sound.mute ? ICON.SOUND_OFF : ICON.SOUND_ON
        ).setDepth(5000);

        this.elements.muteBtn.on('pointerdown', (pointer, localX, localY, event) => {
            if (event) event.stopPropagation();
            const nextState = !this.scene.sound.mute;
            this.scene.sound.mute = nextState;
            this.elements.muteBtn.setIcon(nextState ? ICON.SOUND_OFF : ICON.SOUND_ON);
            this.scene.tweens.add({
                targets: this.elements.muteBtn,
                scale: 1.4,
                duration: 100,
                yoyo: true,
            });
            DataManager.setIsMuted(nextState);
        });

        // AI indicator (arbitrary initial position, GameScene will place it)
        this.elements.aiIndicator = this.scene.add
            .circle(0, 0, 10, CONFIG.COLORS.AI_THINKING_RED)
            .setDepth(5000)
            .setOrigin(0.5);

        // Switch
        this.elements.switchBtn = addIconButton(
            this.scene,
            width / 2,
            height - LAYOUT.CONTROLS.SWITCH_Y_OFFSET,
            ICON.SWAP,
            { scale: 3, hit: 64 }
        ).setDepth(5000);

        this.elements.switchBtn.on('pointerdown', (pointer, localX, localY, event) => {
            if (event) event.stopPropagation();
            if (this.scene.isPlayingRound || this.scene.isSwitchingSide) return;
            AudioManager.playSFX(this.scene, 'sfx_button');
            this.scene.switchSides();
            this.scene.tweens.add({
                targets: this.elements.switchBtn,
                scale: 1.2,
                duration: 100,
                yoyo: true,
            });
        });

        this.elements.switchBtn.on('pointerover', () => {
            this.scene.tweens.add({ targets: this.elements.switchBtn, scale: 1.1, duration: 200 });
        });

        this.elements.switchBtn.on('pointerout', () => {
            this.scene.tweens.add({ targets: this.elements.switchBtn, scale: 1.0, duration: 200 });
        });

        // Quit (scaled down to 0.65 so it doesn't collide)
        this.elements.quitBtn = this.createQuitButton(width / 2, BTN_Y);
        this.elements.quitBtn.setScale(0.65);
        this.elements.quitBtn.setDepth(5000);
    }

    createQuitButton(x, y) {
        return new RetroButton(this.scene, x, y, t('QUIT_GAME'), CONFIG.COLORS.CPU_RED, () => {
            this.scene.tweens.add({
                targets: this.scene.cameras.main,
                alpha: 0,
                duration: 300,
                onComplete: () => this.scene.scene.start('MainMenuScene'),
            });
        });
    }

    // --- ROUND ELEMENTS (EMOJIS) ---
    initRoundElements(p1X, p2X, emojiY) {
        const style = { fontSize: '100px', padding: { x: 20, y: 20 } };
        this.elements.p1Emoji = this.scene.add
            .text(p1X, emojiY, '✊', style)
            .setOrigin(0.5)
            .setScale(0);
        this.elements.p2Emoji = this.scene.add
            .text(p2X, emojiY, '✊', style)
            .setOrigin(0.5)
            .setScale(0);
        this.elements.p1X = this.scene.add
            .text(p1X, emojiY, '❌', style)
            .setOrigin(0.5)
            .setAlpha(0)
            .setDepth(10);
        this.elements.p2X = this.scene.add
            .text(p2X, emojiY, '❌', style)
            .setOrigin(0.5)
            .setAlpha(0)
            .setDepth(10);
    }

    createNextRondaBtn(label, barY) {
        const { width } = this.scene.scale;
        const container = this.scene.add.container(width / 2, barY - 40).setDepth(2000);
        // 16-bit round button (24 px x 6 = 144); without WebGL, the flat circle
        const circle =
            addPixelImage(this.scene, PIXEL_SKIN.ROUND, 0, 0, 6, CONFIG.THEME.secondary) ||
            this.scene.add
                .circle(0, 0, 75, CONFIG.THEME.secondary)
                .setStrokeStyle(4, CONFIG.THEME.primary);
        const text = this.scene.add
            .text(0, 0, label, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: label.length > 5 ? '18px' : '24px',
                fill: '#ffffff',
            })
            .setOrigin(0.5)
            .setShadow(3, 3, '#000000', 0, false, true);

        container.add([circle, text]).setScale(0);
        container.setInteractive(new Phaser.Geom.Circle(0, 0, 75), Phaser.Geom.Circle.Contains);
        this.scene.tweens.add({
            targets: container,
            scale: 1,
            duration: 400,
            ease: 'Back.easeOut',
        });

        return container;
    }

    applyTheme() {
        const theme = CONFIG.THEME;
        const els = this.elements;
        const { width, height } = this.scene.scale;

        [els.p1NameTxt, els.p2NameTxt, els.timeText1, els.timeText2].forEach((el) => {
            if (el) el.setFill(theme.PRIMARY_STR);
        });

        this.drawGrid();
        this.updateMainMargins(width, height);
    }

    // --- ANIMATIONS AND VISUAL LOGIC ---

    animateRoundStart(isPlayerRight, duration, onComplete) {
        const { width } = this.scene.scale;
        const CENTER_X = width / 2;
        const p1TargetX = isPlayerRight ? CENTER_X * 1.5 : CENTER_X * 0.5;
        const p2TargetX = isPlayerRight ? CENTER_X * 0.5 : CENTER_X * 1.5;

        // Reset Emojis
        resetClash(this.elements.p1Emoji, this.elements.p2Emoji);
        this.elements.p1Emoji.setText('✊').setScale(1).setAlpha(1).setOrigin(0.5);
        this.elements.p2Emoji.setText('✊').setScale(1).setAlpha(1).setOrigin(0.5);
        this.elements.p1Emoji.setAngle(isPlayerRight ? -90 : 90).setFlipX(!isPlayerRight);
        this.elements.p2Emoji.setAngle(isPlayerRight ? 90 : -90).setFlipX(isPlayerRight);

        // Initial position off screen
        this.elements.p1Emoji.x = p1TargetX < CENTER_X ? -200 : width + 200;
        this.elements.p2Emoji.x = p2TargetX < CENTER_X ? -200 : width + 200;

        // Animate entrance
        this.scene.tweens.add({
            targets: [this.elements.p1Emoji, this.elements.p2Emoji],
            x: (target) => (target === this.elements.p1Emoji ? p1TargetX : p2TargetX),
            duration: 500,
            ease: 'Back.easeOut',
            onStart: () =>
                AudioManager.playSFX(this.scene, 'sfx_reveal', {
                    volume: 0.3 * AudioManager.volumes.sfx,
                }),
        });

        // Time bars
        [this.elements.timeBar1, this.elements.timeBar2].forEach((bar) => {
            bar.setVisible(true).setFillStyle(CONFIG.THEME.primary).width = width * 0.4;
            bar.alpha = 0;
            bar.scaleX = 1;
            if (bar.setRemaining) bar.setRemaining(1); // 16-bit bar: all blocks
        });
        this.elements.timeText1.alpha = 0;
        this.elements.timeText2.alpha = 0;

        this.scene.tweens.add({
            targets: [
                this.elements.timeBar1,
                this.elements.timeBar2,
                this.elements.timeText1,
                this.elements.timeText2,
            ],
            alpha: 1,
            duration: 300,
            onComplete: onComplete,
        });
    }

    runTimer(duration, onTimeout) {
        this.timer.start(duration, onTimeout);
    }

    stopTimer() {
        this.timer.stop();
    }

    animateResolutionShake(isPlayerRight, onComplete) {
        const p1StartAngle = isPlayerRight ? -90 : 90;
        const p2StartAngle = isPlayerRight ? 90 : -90;

        const p1Emoji = this.elements.p1Emoji;
        const p2Emoji = this.elements.p2Emoji;

        p1Emoji.setAngle(p1StartAngle).setOrigin(0.5, 1);

        p2Emoji.setAngle(p2StartAngle).setOrigin(0.5, 1);

        const { width } = this.scene.scale;
        const CENTER_X = width / 2;
        const p1FixedX = isPlayerRight ? CENTER_X * 1.5 : CENTER_X * 0.5;
        const p2FixedX = isPlayerRight ? CENTER_X * 0.5 : CENTER_X * 1.5;

        p1Emoji.x = p1FixedX;
        p2Emoji.x = p2FixedX;

        const offset = 60;
        p1Emoji.x += p1StartAngle > 0 ? -offset : offset;
        p2Emoji.x += p2StartAngle > 0 ? -offset : offset;

        this.scene.tweens.add({
            targets: p1Emoji,
            angle: p1Emoji.flipX ? p1StartAngle - 90 : p1StartAngle + 90, // Rotation adjustment for flipX
            duration: 150,
            yoyo: true,
            repeat: 2,
            ease: 'Sine.easeInOut',
            onComplete: () => {
                p1Emoji.setAngle(p1StartAngle).setOrigin(0.5);
                p1Emoji.x = p1FixedX;
            },
        });

        this.scene.tweens.add({
            targets: p2Emoji,
            angle: p2Emoji.flipX ? p2StartAngle - 90 : p2StartAngle + 90, // Same conditional logic as p1Emoji
            duration: 150,
            yoyo: true,
            repeat: 2,
            ease: 'Sine.easeInOut',
            onComplete: () => {
                p2Emoji.setAngle(p2StartAngle).setOrigin(0.5);
                p2Emoji.x = p2FixedX;
                if (onComplete) onComplete();
            },
        });
    }

    showRoundResult(
        p1Choice,
        p2Choice,
        p1Result,
        p1Health,
        p2Health,
        resultText,
        color,
        onComplete
    ) {
        const icons = ['✊', '✋', '✌️'];
        if (this.elements.p1Emoji)
            this.elements.p1Emoji.setText(p1Choice === -1 ? '❌' : icons[p1Choice]);
        if (this.elements.p2Emoji) this.elements.p2Emoji.setText(icons[p2Choice]);

        // Hand clash: on impact, flash + shake and the hearts break
        playClash(this.scene, {
            p1: this.elements.p1Emoji,
            p2: this.elements.p2Emoji,
            result: p1Result,
            color,
            p1Idle: p1Choice === -1,
            p2Idle: p2Choice === -1,
            onHit: () => {
                this.playImpactEffect(p1Result === 'WIN' ? 1.0 : 0.8);
                if (p1Result === 'LOSE') playSynth(this.scene, 'heartLost');
                this.updateHeartsUI(this.elements.p1Hearts, p1Health);
                this.updateHeartsUI(this.elements.p2Hearts, p2Health);
            },
        });
        const afterHit = CLASH_HIT_MS + 60;

        // Result text
        this.elements.p1NameTxt.setText(resultText).setFill(color).setScale(0);
        this.scene.tweens.add({
            targets: this.elements.p1NameTxt,
            delay: afterHit,
            scale: 1.2,
            duration: 400,
            ease: 'Bounce.easeOut',
        });

        // Specific animation per result (WIN/LOSE/DRAW)
        if (p1Result === 'WIN') {
            this.scene.tweens.add({
                targets: this.elements.p2X,
                alpha: 1,
                delay: afterHit,
                scale: { from: 2, to: 1 },
                duration: 300,
                ease: 'Bounce.easeOut',
            });
        } else if (p1Result === 'LOSE') {
            this.scene.tweens.add({
                targets: this.elements.p1X,
                alpha: 1,
                delay: afterHit,
                scale: { from: 2, to: 1 },
                duration: 300,
                ease: 'Bounce.easeOut',
            });
        } else if (p1Result === 'DRAW') {
            this.elements.p2NameTxt.setText(t('RESULT_DRAW')).setFill(color).setScale(0);
            this.scene.tweens.add({
                targets: this.elements.p2NameTxt,
                delay: afterHit,
                scale: 1.2,
                duration: 400,
                ease: 'Bounce.easeOut',
            });
        }

        if (onComplete) {
            this.scene.time.delayedCall(1000 + afterHit, onComplete);
        }
    }

    /** Short flash + shake at the moment of the clash. */
    playImpactEffect(intensity) {
        flashCamera(this.scene.cameras.main, 120 * intensity);
        shakeCamera(this.scene.cameras.main, 180 * intensity, 0.012 * intensity);
    }

    hideResultText() {
        // Reset status texts
        if (this.elements.p1NameTxt)
            this.elements.p1NameTxt
                .setText(DataManager.getName())
                .setFill(CONFIG.THEME.primaryStr)
                .setScale(1);
        if (this.elements.p2NameTxt)
            this.elements.p2NameTxt
                .setText(this.enemy.name)
                .setFill(CONFIG.THEME.primaryStr)
                .setScale(1);
        this.elements.p1X.setAlpha(0);
        this.elements.p2X.setAlpha(0);
    }

    // --- AI INDICATOR ---
    updateAIIndicator(color) {
        if (this.elements.aiIndicator) {
            this.elements.aiIndicator.setFillStyle(color);
        }
    }

    resetAIIndicator() {
        if (this.elements.aiIndicator) {
            this.elements.aiIndicator.setFillStyle(CONFIG.COLORS.AI_THINKING_RED);
        }
    }
}
