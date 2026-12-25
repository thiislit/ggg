import { aboveSafeBottom } from '../managers/ScreenFit.js';
import { ASSET_KEYS } from '../constants/AssetKeys.js';
import { CONFIG } from '../data/config.js';
import { DataManager } from '../managers/DataManager.js';
import { DialogueBox } from '../ui/components/DialogueBox.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { AudioManager } from '../managers/AudioManager.js';
import { CREDITS } from '../data/Credits.js';
import { t } from '../managers/I18n.js';

export class EpilogueScene extends Phaser.Scene {
    constructor() {
        super('EpilogueScene');
        this.storySteps = [
            {
                char: 'ZORG',
                text: 'EPI_ZORG', // translation key (data/i18n)
                type: 'zorg-speak',
                image: ASSET_KEYS.IMAGES.AVATAR_ZORG,
            },
            {
                char: 'PRINCESS',
                text: 'EPI_PRINCESS_1',
                type: 'princess-speak',
                image: ASSET_KEYS.IMAGES.STORY_PRINCESS_1,
            },
            {
                char: 'PRINCESS',
                text: 'EPI_PRINCESS_2',
                type: 'princess-speak',
                image: ASSET_KEYS.IMAGES.STORY_PRINCESS_2,
            },
            {
                char: 'PRINCESS',
                text: 'EPI_PRINCESS_3',
                type: 'princess-speak',
                image: ASSET_KEYS.IMAGES.STORY_PRINCESS_3,
            },
            { char: 'PRINCESS', text: '', type: 'kiss', image: ASSET_KEYS.IMAGES.STORY_PRINCESS_4 },
        ];
        this.currentStepIndex = 0;
        this.currentDialogueBox = null;
        this.isTyping = false;
        this.activeCharacter = null;
        this.endButton = null;
        this.heartTimer = null;
    }

    create() {
        const { width, height } = this.scale;

        // 1. Start music and background
        AudioManager.playMusic(this, ASSET_KEYS.AUDIO.MUSIC_BGM);
        const bgScene = /** @type {import('./BackgroundScene.js').BackgroundScene} */ (
            this.scene.get('BackgroundScene')
        );
        if (bgScene && bgScene.changeBackground) {
            bgScene.changeBackground(ASSET_KEYS.IMAGES.BG_CAMPAIGN_HARD);
        }

        // 2. Characters
        this.zorg = this.add
            .image(width / 2, height * 0.45, ASSET_KEYS.IMAGES.AVATAR_ZORG)
            .setScale(CONFIG.UI.EPILOGUE.ZORG_SCALE)
            .setAlpha(0);

        this.princessImages = {
            [ASSET_KEYS.IMAGES.STORY_PRINCESS_1]: this.add
                .image(width / 2, height * 0.45, ASSET_KEYS.IMAGES.STORY_PRINCESS_1)
                .setScale(CONFIG.UI.EPILOGUE.PRINCESS_SCALE)
                .setAlpha(0),
            [ASSET_KEYS.IMAGES.STORY_PRINCESS_2]: this.add
                .image(width / 2, height * 0.45, ASSET_KEYS.IMAGES.STORY_PRINCESS_2)
                .setScale(CONFIG.UI.EPILOGUE.PRINCESS_SCALE)
                .setAlpha(0),
            [ASSET_KEYS.IMAGES.STORY_PRINCESS_3]: this.add
                .image(width / 2, height * 0.45, ASSET_KEYS.IMAGES.STORY_PRINCESS_3)
                .setScale(CONFIG.UI.EPILOGUE.PRINCESS_SCALE)
                .setAlpha(0),
            [ASSET_KEYS.IMAGES.STORY_PRINCESS_4]: this.add
                .image(width / 2, height * 0.45, ASSET_KEYS.IMAGES.STORY_PRINCESS_4)
                .setScale(CONFIG.UI.EPILOGUE.PRINCESS_SCALE)
                .setAlpha(0),
        };

        // 3. UI
        this.tapText = this.add
            .text(width / 2, aboveSafeBottom(this, height - 50), t('TAP_TO_CONTINUE'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '14px',
                color: '#ffffff',
            })
            .setOrigin(0.5)
            .setAlpha(0)
            .setDepth(3000);
        this.tweens.add({ targets: this.tapText, alpha: 1, duration: 500, yoyo: true, repeat: -1 });

        // Scene events outlive the visit: drop the previous one (the story can be finished again)
        this.events.off('dialogue-typing-complete');
        this.events.on('dialogue-typing-complete', () => {
            this.isTyping = false;
            this.tapText.setAlpha(1);
        });

        this.cameras.main.fadeIn(500, 0, 0, 0);

        this.time.delayedCall(1000, () => this.showNextStep());
        this.input.on('pointerdown', () => this.handleInput());
    }

    startHeartRain() {
        if (this.heartTimer) return;
        this.heartTimer = this.time.addEvent({
            delay: 300,
            callback: () => {
                const { width, height } = this.scale;
                const heart = this.add.text(Phaser.Math.Between(0, width), -50, '❤️', {
                    fontSize: Phaser.Math.Between(20, 40) + 'px',
                });
                heart.setDepth(2000);
                this.tweens.add({
                    targets: heart,
                    y: height + 100,
                    x: heart.x + Phaser.Math.Between(-80, 80),
                    angle: 360,
                    alpha: { start: 1, end: 0 },
                    duration: Phaser.Math.Between(4000, 7000),
                    onComplete: () => heart.destroy(),
                });
            },
            loop: true,
        });
    }

    handleInput() {
        // During the credits taps only speed up the scroll (before they relaunched the transition)
        if (this.endButton || this.inCredits) return;
        if (this.isTyping) {
            if (this.currentDialogueBox) this.currentDialogueBox.forceComplete();
        } else {
            this.showNextStep();
        }
    }

    async showNextStep() {
        this.tapText.setAlpha(0);
        if (this.currentDialogueBox) {
            const box = this.currentDialogueBox;
            this.currentDialogueBox = null;
            await box.hide();
        }

        if (this.currentStepIndex >= this.storySteps.length) {
            this.transitionToCredits();
            return;
        }

        const step = this.storySteps[this.currentStepIndex];

        if (this.currentStepIndex === 1) {
            this.startHeartRain();
        }

        let charImage;
        if (step.char === 'ZORG') charImage = this.zorg;
        else if (step.char === 'PRINCESS') charImage = this.princessImages[step.image];

        if (this.activeCharacter && this.activeCharacter !== charImage) {
            this.tweens.add({ targets: this.activeCharacter, alpha: 0, duration: 300 });
        }
        this.activeCharacter = charImage;
        if (this.activeCharacter) {
            this.tweens.add({ targets: this.activeCharacter, alpha: 1, duration: 500 });
        }

        this.currentStepIndex++;

        if (step.text) {
            let dialogueText = t(step.text).replace(
                '{PLAYER_NAME}',
                DataManager.getName() || t('HERO')
            );
            this.isTyping = true;
            this.currentDialogueBox = new DialogueBox(
                this,
                this.scale.width / 2,
                this.scale.height * 0.85,
                dialogueText,
                CONFIG.THEME.primary
            );
        } else {
            this.isTyping = false;
            this.tapText.setAlpha(1);
        }
    }

    transitionToCredits() {
        if (this.inCredits) return;
        this.inCredits = true;
        // Hide everything before the transition
        if (this.activeCharacter) this.activeCharacter.setAlpha(0);
        this.tweens.killTweensOf(this.tapText);
        this.tapText.setVisible(false);

        this.cameras.main.fadeOut(1000, 0, 0, 0);
        this.cameras.main.once('camerafadeoutcomplete', () => {
            this.startCredits();
        });
    }

    startCredits() {
        const { width, height } = this.scale;
        this.inCredits = true;
        if (this.heartTimer) {
            this.heartTimer.destroy();
            this.heartTimer = null;
        }

        // Dark veil: the background space shows faintly behind without hurting readability
        this.add.rectangle(0, 0, width, height, 0x000000, 0.88).setOrigin(0).setDepth(5000);
        this.cameras.main.fadeIn(800, 0, 0, 0);

        const content = this.add.container(width / 2, height + 60).setDepth(6000);
        const textStyle = (size, color) => ({
            fontFamily: CONFIG.FONTS.MAIN,
            fontSize: size,
            color,
            align: 'center',
            lineSpacing: 12,
            stroke: '#000000',
            strokeThickness: 4,
        });
        let y = 0;
        const addLine = (text, size, color, gapAfter) => {
            const line = this.add.text(0, y, text, textStyle(size, color)).setOrigin(0.5, 0);
            content.add(line);
            y += line.height + gapAfter;
            return line;
        };
        const addDivider = () => {
            content.add(this.add.rectangle(0, y, 120, 3, CONFIG.THEME.primary, 0.8));
            y += 70;
        };

        // Title
        addLine(CREDITS.TITLE, '40px', CONFIG.THEME.primaryStr, 16);
        addLine(CREDITS.VERSION, '12px', CONFIG.PALETTE.MUTED_STR, 60);
        addDivider();

        // Sections
        CREDITS.SECTIONS.forEach(({ heading, names }) => {
            addLine(t(heading), '14px', CONFIG.THEME.secondaryStr, 22);
            names.forEach((name, i) =>
                addLine(t(name), '20px', '#ffffff', i === names.length - 1 ? 80 : 14)
            );
        });
        addDivider();

        // Creator's message
        addLine(t(CREDITS.MESSAGE), '16px', CONFIG.THEME.accentStr, 24);
        addLine(`— ${CREDITS.AUTHOR}`, '12px', CONFIG.PALETTE.SUBTLE_STR, 90);

        // Contact
        addLine(t('CONTACT'), '14px', CONFIG.THEME.secondaryStr, 22);
        CREDITS.CONTACT.forEach(({ label, value }, i) => {
            addLine(label, '10px', CONFIG.PALETTE.MUTED_STR, 10);
            addLine(value, '14px', '#ffffff', i === CREDITS.CONTACT.length - 1 ? 90 : 30);
        });
        addLine(`© ${CREDITS.YEAR} ${CREDITS.AUTHOR}`, '10px', CONFIG.PALETTE.DIM_STR, 0);

        // Constant reading speed; holding down speeds it up
        const distance = height + 60 + y;
        const scroll = this.tweens.add({
            targets: content,
            y: -y - 40,
            duration: (distance / 75) * 1000, // ~75 px per second
            ease: 'Linear',
            onComplete: () => this.showCreditsEnd(),
        });
        this.input.on('pointerdown', () => scroll.isPlaying() && scroll.setTimeScale(4));
        this.input.on('pointerup', () => scroll.setTimeScale(1));
    }

    /** End of the credits: centered thanks and a button to the menu. */
    showCreditsEnd() {
        const { width, height } = this.scale;
        const thanks = this.add
            .text(width / 2, height * 0.4, t('THANKS_FOR_PLAYING'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '28px',
                color: CONFIG.THEME.primaryStr,
                align: 'center',
                lineSpacing: 16,
            })
            .setOrigin(0.5)
            .setDepth(6000)
            .setAlpha(0);
        this.tweens.add({ targets: thanks, alpha: 1, duration: 1200 });

        this.time.delayedCall(1200, () => {
            this.endButton = new RetroButton(
                this,
                width / 2,
                height * 0.62,
                t('MAIN_MENU'),
                CONFIG.THEME.primary,
                () => this.scene.start('MainMenuScene')
            ).setDepth(7000);
        });
    }
}
