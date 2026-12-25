import { CONFIG } from '../data/config.js';
import { DataManager } from '../managers/DataManager.js';
import { StatsManager, REVEAL_WINS } from '../managers/StatsManager.js';
import { rivalEntries } from '../managers/RivalFiles.js';
import { belowSafeTop, aboveSafeBottom } from '../managers/ScreenFit.js';
import { PIXEL_SKIN, addPixelFrame, fitText } from '../ui/components/PixelFrame.js';
import { t, tCount } from '../managers/I18n.js';
import { createSpaceParallax } from '../ui/components/SpaceParallax.js';
import { ICON, addIcon } from '../ui/components/PixelIcons.js';
import { playSynth } from '../managers/SynthSound.js';

const COLUMNS = 2;
const CARD_GAP = 16;
const NOT_MET_COLOR = 0x555566;
/** Card height the base text sizes are made for (the shortest screen). */
const BASE_CARD_H = 220;
const MAX_TEXT_SCALE = 1.35;

/**
 * RIVAL FILES: one card per CPU rival with your record against it. Its personality
 * (how it plays and a tip to beat it) stays hidden until you beat it REVEAL_WINS times.
 * Opened from STATS, on top of it.
 */
export class RivalsScene extends Phaser.Scene {
    constructor() {
        super('RivalsScene');
    }

    create() {
        const { width, height } = this.scale;
        const colors = CONFIG.THEME;

        this.add
            .rectangle(0, 0, width, height, colors.BG, 0.98)
            .setOrigin(0)
            .setDepth(-100)
            .setInteractive(); // blocks taps on STATS below
        createSpaceParallax(this, DataManager.getBgTheme());

        const entries = rivalEntries(StatsManager.stats.rivals);
        const revealed = entries.filter((e) => e.state === 'revealed').length;

        const titleY = belowSafeTop(this, height * 0.055, 50);
        const title = this.add
            .text(width / 2, titleY, t('RIVALS_TITLE'), this.font('28px', colors.PRIMARY_STR))
            .setOrigin(0.5);
        fitText(title, width - 40);
        this.add
            .text(width / 2, titleY + 44, t('RIVALS_INFO', { N: REVEAL_WINS }), {
                ...this.font('11px', CONFIG.PALETTE.SUBTLE_STR),
                align: 'center',
                wordWrap: { width: width - 80 },
                lineSpacing: 6,
            })
            .setOrigin(0.5, 0);
        this.add
            .text(
                width / 2,
                titleY + 96,
                t('RIVALS_REVEALED', { N: revealed, TOTAL: entries.length }),
                this.font('14px', CONFIG.PALETTE.GOLD_STR)
            )
            .setOrigin(0.5);

        // --- Cards: 2 columns between the counter and BACK ---
        const backY = aboveSafeBottom(this, height * 0.945, 40);
        const gridTop = titleY + 124;
        const gridBottom = backY - 44;
        const rows = Math.ceil(entries.length / COLUMNS);
        const cardW = (width - 40 - CARD_GAP) / COLUMNS;
        const cardH = (gridBottom - gridTop - CARD_GAP * (rows - 1)) / rows;
        entries.forEach((entry, i) => {
            const col = i % COLUMNS;
            const row = Math.floor(i / COLUMNS);
            const x = 20 + col * (cardW + CARD_GAP);
            const y = gridTop + row * (cardH + CARD_GAP);
            this.addCard(entry, x, y, cardW, cardH);
        });

        this.add
            .text(width / 2, backY, t('BACK'), this.font('18px', colors.PRIMARY_STR))
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => {
                playSynth(this, 'back');
                this.scene.stop();
            });
        this.cameras.main.fadeIn(250, 0, 0, 0);
    }

    font(size, color = '#ffffff') {
        return { fontFamily: CONFIG.FONTS.MAIN, fontSize: size, color };
    }

    /** One rival's card; (x, y) is its top-left corner. */
    addCard(entry, x, y, w, h) {
        const { rival, state } = entry;
        const P = CONFIG.PALETTE;
        const frameColor =
            state === 'revealed' ? P.GOLD : state === 'met' ? CONFIG.THEME.PRIMARY : NOT_MET_COLOR;
        const panel = addPixelFrame(
            this,
            PIXEL_SKIN.PANEL,
            x + w / 2,
            y + h / 2,
            w,
            h,
            frameColor,
            3
        );
        if (panel) panel.setAlpha(0.85);
        else {
            this.add
                .rectangle(x + w / 2, y + h / 2, w, h, 0x000000, 0.6)
                .setStrokeStyle(3, frameColor);
        }

        // Taller cards (tall phones) get bigger texts and avatar
        const k = Phaser.Math.Clamp(h / BASE_CARD_H, 1, MAX_TEXT_SCALE);
        const px = (size) => `${Math.round(size * k)}px`;

        // Avatar (a dark silhouette with a "?" until you meet it) and the padlock
        const pad = 16;
        const avatarSize = Math.min(84 * k, h * 0.38);
        const avatarX = x + pad + avatarSize / 2;
        const avatarY = y + pad + avatarSize / 2;
        if (this.textures.exists(rival.avatar)) {
            const avatar = this.add.image(avatarX, avatarY, rival.avatar);
            avatar.setScale(avatarSize / Math.max(avatar.width, avatar.height));
            if (state === 'unknown') avatar.setTint(0x000000).setAlpha(0.7);
        }
        if (state === 'unknown') {
            this.add.text(avatarX, avatarY, '?', this.font(px(30), P.MUTED_STR)).setOrigin(0.5);
        }
        addIcon(
            this,
            x + w - 26,
            y + 26,
            state === 'revealed' ? ICON.LOCK_OPEN : ICON.LOCK,
            2
        ).setAlpha(state === 'unknown' ? 0.4 : 1);

        // Name and record, beside the avatar
        const textX = x + pad * 2 + avatarSize;
        const name = this.add
            .text(
                textX,
                y + pad + avatarSize * 0.32,
                state === 'unknown' ? '???' : rival.name,
                this.font(px(16))
            )
            .setOrigin(0, 0.5);
        fitText(name, x + w - 48 - textX);
        const record = this.add
            .text(
                textX,
                y + pad + avatarSize * 0.75,
                state === 'unknown'
                    ? t('RIVAL_NOT_MET')
                    : t('RIVAL_RECORD', { W: entry.wins, L: entry.losses }),
                this.font(px(11), state === 'unknown' ? P.MUTED_STR : P.SUBTLE_STR)
            )
            .setOrigin(0, 0.5);
        fitText(record, x + w - pad - textX);

        if (state === 'unknown') return;

        // Personality: hidden (with how many wins are missing) or revealed with a tip
        const innerW = w - pad * 2;
        const wrap = (size, color) => ({
            ...this.font(px(size), color),
            wordWrap: { width: innerW },
            lineSpacing: 5 * k,
        });
        let lineY = y + pad + avatarSize + 14 * k;
        if (state === 'met') {
            const unknown = this.add.text(
                x + pad,
                lineY,
                t('RIVAL_STYLE_UNKNOWN'),
                this.font(px(12), P.SUBTLE_STR)
            );
            fitText(unknown, innerW);
            this.add.text(
                x + pad,
                lineY + 26 * k,
                tCount('RIVAL_WIN_MORE', entry.winsToReveal),
                wrap(10, P.MUTED_STR)
            );
            return;
        }
        const style = rival.style;
        const styleName = this.add.text(
            x + pad,
            lineY,
            t(`STYLE_${style}_NAME`),
            this.font(px(13), P.GOLD_STR)
        );
        fitText(styleName, innerW);
        lineY += 24 * k;
        const hint = this.add.text(x + pad, lineY, t(`STYLE_${style}_HINT`), wrap(10));
        lineY += hint.height + 8 * k;
        this.add.text(
            x + pad,
            lineY,
            t('RIVAL_TIP', { TIP: t(`STYLE_${style}_TIP`) }),
            wrap(10, P.WIN_STR)
        );
    }
}
