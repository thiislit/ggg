import { CONFIG } from '../data/config.js';
import { DataManager } from '../managers/DataManager.js';
import {
    StatsManager,
    ACHIEVEMENTS,
    CHOICE_NAMES,
    favoriteChoice,
} from '../managers/StatsManager.js';
import { achievementContext } from '../ui/components/AchievementToast.js';
import { PIXEL_SKIN, addPixelFrame } from '../ui/components/PixelFrame.js';
import { t } from '../managers/I18n.js';
import { createSpaceParallax } from '../ui/components/SpaceParallax.js';
import { ICON, addIcon } from '../ui/components/PixelIcons.js';
import { playSynth } from '../managers/SynthSound.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { aboveSafeBottom } from '../managers/ScreenFit.js';

const GOLD_STR = CONFIG.PALETTE.GOLD_STR;

/** Numbers at the top (label, value). */
export function statRows(stats, bestStreak) {
    const winRate = stats.matches ? Math.round((stats.wins / stats.matches) * 100) : 0;
    const fav = favoriteChoice(stats);
    return [
        [t('ST_MATCHES'), stats.matches],
        [t('ST_WINS'), stats.wins],
        [t('ST_WIN_RATE'), `${winRate}%`],
        [t('ST_BEST_STREAK'), bestStreak],
        [t('ST_ONLINE_WINS'), stats.onlineWins],
        [t('ST_ROUNDS_WON'), stats.roundWins],
        [t('ST_FAVORITE'), fav === -1 ? '-' : t(`CHOICE_${CHOICE_NAMES[fav]}`)],
        [t('ST_FLAWLESS'), stats.flawless],
    ];
}

/**
 * STATS: player stats and the achievements list (with their progress).
 * Opened by tapping the record in the main menu.
 */
export class StatsScene extends Phaser.Scene {
    constructor() {
        super('StatsScene');
    }

    create() {
        const { width, height } = this.scale;
        const colors = CONFIG.THEME;
        const font = (size, color = '#ffffff') => ({
            fontFamily: CONFIG.FONTS.MAIN,
            fontSize: size,
            color,
        });

        this.add
            .rectangle(0, 0, width, height, colors.BG, 0.98)
            .setOrigin(0)
            .setDepth(-100)
            .setInteractive();
        createSpaceParallax(this, DataManager.getBgTheme()); // space sliding by, below everything
        this.add
            .text(width / 2, height * 0.06, t('STATS_TITLE'), font('28px', colors.PRIMARY_STR))
            .setOrigin(0.5);

        // --- Numbers: 2 columns x 4 rows inside a window ---
        const rows = statRows(StatsManager.stats, DataManager.getBestStreak());
        const gridTop = height * 0.115;
        const rowH = height * 0.04;
        addPixelFrame(
            this,
            PIXEL_SKIN.PANEL,
            width / 2,
            gridTop + rowH * 2 - 6,
            width - 60,
            rowH * 4 + 36,
            colors.PRIMARY,
            3
        );
        rows.forEach(([label, value], i) => {
            const x = i % 2 === 0 ? width * 0.27 : width * 0.73;
            const y = gridTop + Math.floor(i / 2) * rowH;
            this.add.text(x, y, label, font('9px', CONFIG.PALETTE.MUTED_STR)).setOrigin(0.5);
            this.add.text(x, y + 20, String(value), font('16px')).setOrigin(0.5);
        });

        // --- Achievements ---
        const context = achievementContext();
        StatsManager.check(context); // in case one was completed without going through a notice
        this.add
            .text(
                width / 2,
                height * 0.315,
                t('ACHIEVEMENTS_COUNT', {
                    N: StatsManager.unlockedCount(),
                    TOTAL: ACHIEVEMENTS.length,
                }),
                font('14px', GOLD_STR)
            )
            .setOrigin(0.5);

        const listTop = height * 0.355;
        const step = (height * 0.845 - listTop) / ACHIEVEMENTS.length;

        // Dark window behind the list, like the numbers above (readable over the moving space)
        const listBottom = listTop + (ACHIEVEMENTS.length - 1) * step;
        const panelH = listBottom - listTop + step + 24;
        const panelY = (listTop + listBottom) / 2;
        const panel = addPixelFrame(
            this,
            PIXEL_SKIN.PANEL,
            width / 2,
            panelY,
            width - 40,
            panelH,
            colors.PRIMARY,
            3
        );
        if (!panel) {
            // Without WebGL: plain dark box with a theme border
            this.add
                .rectangle(width / 2, panelY, width - 40, panelH, 0x000000, 0.6)
                .setStrokeStyle(3, colors.PRIMARY);
        }
        ACHIEVEMENTS.forEach((achievement, i) => {
            const y = listTop + i * step;
            const done = StatsManager.isUnlocked(achievement.id);
            const [current, target] = achievement.progress(StatsManager.stats, context);
            addIcon(this, 52, y, done ? ICON.TROPHY : ICON.LOCK, 2).setAlpha(done ? 1 : 0.5);
            this.add
                .text(
                    84,
                    y - 9,
                    t(`ACH_${achievement.id}_T`),
                    font('12px', done ? GOLD_STR : CONFIG.PALETTE.SUBTLE_STR)
                )
                .setOrigin(0, 0.5);
            this.add
                .text(
                    84,
                    y + 10,
                    t(`ACH_${achievement.id}_D`),
                    font('9px', CONFIG.PALETTE.MUTED_STR)
                )
                .setOrigin(0, 0.5);
            this.add
                .text(
                    width - 40,
                    y,
                    done ? t('DONE') : `${Math.min(current, target)}/${target}`,
                    font('11px', done ? CONFIG.PALETTE.WIN_STR : CONFIG.PALETTE.SUBTLE_STR)
                )
                .setOrigin(1, 0.5);
        });

        // RIVAL FILES: what each CPU rival is like (opens on top)
        new RetroButton(
            this,
            width / 2,
            height * 0.885,
            t('RIVALS_BUTTON'),
            CONFIG.PALETTE.GOLD,
            () => {
                this.scene.launch('RivalsScene');
                this.scene.bringToTop('RivalsScene');
            },
            0.85
        ).setClickSound('panelOpen');

        this.add
            .text(
                width / 2,
                aboveSafeBottom(this, height * 0.95, 40),
                t('BACK'),
                font('18px', colors.PRIMARY_STR)
            )
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => {
                playSynth(this, 'back');
                this.scene.stop();
            });
        this.cameras.main.fadeIn(250, 0, 0, 0);
    }
}
