import { CONFIG } from '../../data/config.js';
import { ASSET_KEYS } from '../../constants/AssetKeys.js';
import { AudioManager } from '../../managers/AudioManager.js';
import { DataManager } from '../../managers/DataManager.js';
import { StatsManager } from '../../managers/StatsManager.js';
import { CUSTOM_AVATAR_KEY } from '../../managers/CustomAvatar.js';
import { belowSafeTop } from '../../managers/ScreenFit.js';
import { PIXEL_SKIN, addPixelFrame } from './PixelFrame.js';
import { t } from '../../managers/I18n.js';

const GOLD = CONFIG.PALETTE.GOLD;
const TOAST_DEPTH = 3000;
const HOLD_MS = 2300;

/** Datos de DataManager que necesitan algunos logros. */
export function achievementContext() {
    return {
        bestStreak: DataManager.getBestStreak(),
        storyCompleted: DataManager.hasCompletedStory(),
        hasPhoto:
            DataManager.getAvatar() === CUSTOM_AVATAR_KEY && Boolean(DataManager.getCustomPhoto()),
    };
}

/** Comprueba logros y enseña los nuevos en esta escena. */
export function checkAchievements(scene) {
    StatsManager.check(achievementContext());
    flushAchievementToasts(scene);
}

/** Enseña, uno tras otro, los logros desbloqueados que aún no se avisaron. */
export function flushAchievementToasts(scene) {
    const list = StatsManager.takePending();
    list.forEach((achievement, i) => {
        scene.time.delayedCall(i * (HOLD_MS + 700), () => {
            if (scene.sys.isActive()) showToast(scene, achievement);
        });
    });
    return list.length;
}

/** Aviso dorado "ACHIEVEMENT UNLOCKED" que baja desde arriba. */
function showToast(scene, achievement) {
    const { width } = scene.scale;
    const y = belowSafeTop(scene, 90, 70);
    const w = Math.min(width - 40, 600);
    const frame =
        addPixelFrame(scene, PIXEL_SKIN.PANEL, 0, 0, w, 104, GOLD, 3) ||
        scene.add.rectangle(0, 0, w, 104, 0x000000, 0.95).setStrokeStyle(4, GOLD);
    const trophy = scene.add
        .text(-w / 2 + 50, 0, '🏆', { fontSize: '40px', padding: { x: 6, y: 6 } })
        .setOrigin(0.5);
    const header = scene.add
        .text(-w / 2 + 92, -16, t('ACHIEVEMENT_UNLOCKED'), {
            fontFamily: CONFIG.FONTS.MAIN,
            fontSize: '11px',
            color: CONFIG.PALETTE.GOLD_STR,
        })
        .setOrigin(0, 0.5);
    const title = scene.add
        .text(-w / 2 + 92, 16, t(`ACH_${achievement.id}_T`), {
            fontFamily: CONFIG.FONTS.MAIN,
            fontSize: '16px',
            color: '#ffffff',
        })
        .setOrigin(0, 0.5);
    const toast = scene.add
        .container(width / 2, -80, [frame, trophy, header, title])
        .setDepth(TOAST_DEPTH);
    AudioManager.playSFX(scene, ASSET_KEYS.AUDIO.SFX_REVEAL);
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
