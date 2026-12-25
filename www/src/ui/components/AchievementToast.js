import { CONFIG } from '../../data/config.js';
import { DataManager } from '../../managers/DataManager.js';
import { StatsManager } from '../../managers/StatsManager.js';
import { CUSTOM_AVATAR_KEY } from '../../managers/CustomAvatar.js';
import { belowSafeTop } from '../../managers/ScreenFit.js';
import { PIXEL_SKIN, addPixelFrame } from './PixelFrame.js';
import { t } from '../../managers/I18n.js';
import { ICON, addIcon } from './PixelIcons.js';
import { playSynth } from '../../managers/SynthSound.js';

const GOLD = CONFIG.PALETTE.GOLD;
const TOAST_DEPTH = 3000;
const HOLD_MS = 2300;

/** DataManager data some achievements need. */
export function achievementContext() {
    return {
        bestStreak: DataManager.getBestStreak(),
        storyCompleted: DataManager.hasCompletedStory(),
        hasPhoto:
            DataManager.getAvatar() === CUSTOM_AVATAR_KEY && Boolean(DataManager.getCustomPhoto()),
    };
}

/** Checks achievements and shows the new ones in this scene. */
export function checkAchievements(scene) {
    StatsManager.check(achievementContext());
    flushAchievementToasts(scene);
}

/**
 * Shows, one after another, the unlocked achievements not yet announced, and then
 * the rivals whose personality was just revealed (RIVAL FILES).
 */
export function flushAchievementToasts(scene) {
    const notices = [
        ...StatsManager.takePending().map((achievement) => ({
            header: t('ACHIEVEMENT_UNLOCKED'),
            title: t(`ACH_${achievement.id}_T`),
            icon: ICON.TROPHY,
        })),
        ...StatsManager.takeReveals().map((name) => ({
            header: t('RIVAL_REVEALED'),
            title: name,
            icon: ICON.LOCK_OPEN,
        })),
    ];
    notices.forEach((notice, i) => {
        scene.time.delayedCall(i * (HOLD_MS + 700), () => {
            if (scene.sys.isActive()) showToast(scene, notice);
        });
    });
    return notices.length;
}

/**
 * Golden notice that drops from the top ("ACHIEVEMENT UNLOCKED", "PERSONALITY REVEALED").
 * @param {Phaser.Scene} scene
 * @param {{ header: string, title: string, icon: string }} notice
 */
function showToast(scene, { header: headerText, title: titleText, icon }) {
    const { width } = scene.scale;
    const y = belowSafeTop(scene, 90, 70);
    const w = Math.min(width - 40, 600);
    const frame =
        addPixelFrame(scene, PIXEL_SKIN.PANEL, 0, 0, w, 104, GOLD, 3) ||
        scene.add.rectangle(0, 0, w, 104, 0x000000, 0.95).setStrokeStyle(4, GOLD);
    const trophy = addIcon(scene, -w / 2 + 50, 0, icon, 3);
    const header = scene.add
        .text(-w / 2 + 92, -16, headerText, {
            fontFamily: CONFIG.FONTS.MAIN,
            fontSize: '11px',
            color: CONFIG.PALETTE.GOLD_STR,
        })
        .setOrigin(0, 0.5);
    const title = scene.add
        .text(-w / 2 + 92, 16, titleText, {
            fontFamily: CONFIG.FONTS.MAIN,
            fontSize: '16px',
            color: '#ffffff',
        })
        .setOrigin(0, 0.5);
    const toast = scene.add
        .container(width / 2, -80, [frame, trophy, header, title])
        .setDepth(TOAST_DEPTH);
    playSynth(scene, 'achievement');
    scene.tweens.add({
        targets: toast,
        y,
        duration: 350,
        ease: 'Back.easeOut',
        onComplete: () =>
            scene.tweens.add({
                targets: toast,
                y: -80,
                delay: HOLD_MS,
                duration: 300,
                ease: 'Quad.easeIn',
                onComplete: () => toast.destroy(),
            }),
    });
}
