import { CONFIG } from '../data/config.js';
import { flushAchievementToasts } from '../ui/components/AchievementToast.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { RematchHandshake } from '../managers/RematchHandshake.js';
import { t, tCount, displayName } from '../managers/I18n.js';
import { playSynth } from '../managers/SynthSound.js';

export class GameOverScene extends Phaser.Scene {
    constructor() {
        super('GameOverScene');
    }

    create(data) {
        // data trae: { winner, streak, isNewRecord, isCampaign, campaignStatus }
        const winner = data.winner || 'ZORG';
        const streak = data.streak || 0;
        const isNewRecord = data.isNewRecord || false;
        const isCampaign = data.isCampaign || false;
        const status = data.campaignStatus || '';
        const isOnline = data.isOnline || false;

        const { width, height } = this.scale;
        // Achievements unlocked in the match that just ended
        this.time.delayedCall(700, () => flushAchievementToasts(this));

        // --- TEXT AND COLOR LOGIC ---
        let titleText = t('WINNER');
        let mainText = winner;
        let color = CONFIG.THEME.primaryStr;
        let isWin =
            winner !== 'ZORG' &&
            winner !== 'OUTER RIM' &&
            winner !== 'ASTEROID BELT' &&
            winner !== 'ZORG BASE'; // Detect whether the player won

        if (isCampaign) {
            if (status === 'LEVEL_UP') {
                titleText = t('SECTOR_SECURED');
                mainText = t('READY_FOR_WARP');
                color = CONFIG.THEME.primaryStr;
                isWin = true;
            } else if (status === 'CAMPAIGN_COMPLETE') {
                titleText = t('MISSION_STATUS');
                mainText = t('DAUGHTER_SAVED');
                color = CONFIG.PALETTE.GOLD_STR; // Gold
                isWin = true;
            } else {
                // RETRY_LEVEL
                titleText = t('MISSION_FAILED');
                mainText = t('SIGNAL_LOST');
                color = CONFIG.PALETTE.LOSE_STR;
                isWin = false;
            }
        } else if (isOnline && typeof data.isWin === 'boolean') {
            // Online: direct result, without depending on the winner's name
            isWin = data.isWin;
            titleText = data.opponentName ? t('VS', { NAME: data.opponentName }) : t('MATCH_OVER');
            mainText = isWin ? t('RESULT_WIN') : t('RESULT_LOSE');
            color = isWin ? CONFIG.PALETTE.WIN_STR : CONFIG.PALETTE.DANGER_STR;
        } else {
            // Quick Play: the real result from GameScene (any rival can win, not only ZORG,
            // and the player may even be called ZORG)
            isWin = typeof data.isWin === 'boolean' ? data.isWin : winner !== 'ZORG';
            color = isWin ? CONFIG.THEME.primaryStr : CONFIG.PALETTE.LOSE_STR;
            titleText = isWin ? t('WINNER') : t('DEFEATED_BY');
        }

        // Result tune: level passed, victory or defeat
        const tune = status === 'LEVEL_UP' ? 'levelUp' : isWin ? 'victory' : 'defeat';
        this.time.delayedCall(250, () => playSynth(this, tune));

        this.add
            .text(width / 2, height * 0.25, titleText, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '18px',
                color,
                align: 'center',
            })
            .setOrigin(0.5);

        // Main text (big)
        let fontSize = mainText.length > 10 ? CONFIG.FONTS.SIZES.LARGE : CONFIG.FONTS.SIZES.TITLE;
        const winText = this.add
            .text(width / 2, height * 0.35, mainText, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: fontSize,
                color,
                align: 'center',
                wordWrap: { width: width * 0.9 },
            })
            .setOrigin(0.5);

        this.tweens.add({
            targets: winText,
            scale: !isWin ? 1.25 : 1.1,
            duration: !isWin ? 300 : 500,
            yoyo: true,
            repeat: -1,
        });

        // --- SHOW DETAILS (streak or campaign info) ---
        const infoY = height * 0.5;
        if (isCampaign) {
            // Show level or an encouraging message
            let subMsg = t('PREPARE_NEXT');
            if (status === 'RETRY_LEVEL') subMsg = t('DONT_GIVE_UP');
            if (status === 'CAMPAIGN_COMPLETE') subMsg = t('GALAXY_SAFE');

            this.add
                .text(width / 2, infoY, subMsg, {
                    fontFamily: CONFIG.FONTS.MAIN,
                    fontSize: '14px',
                    color: CONFIG.THEME.secondaryStr,
                })
                .setOrigin(0.5);
        } else if (streak > 0 || isNewRecord) {
            if (isNewRecord) {
                const recText = this.add
                    .text(width / 2, infoY, t('NEW_RECORD'), {
                        fontFamily: CONFIG.FONTS.MAIN,
                        fontSize: '22px',
                        color: CONFIG.THEME.accentStr,
                    })
                    .setOrigin(0.5);
                this.tweens.add({
                    targets: recText,
                    alpha: 0.3,
                    duration: 300,
                    yoyo: true,
                    repeat: -1,
                });
                this.add
                    .text(width / 2, infoY + 40, tCount('WINS_IN_ROW', streak), {
                        fontFamily: CONFIG.FONTS.MAIN,
                        fontSize: CONFIG.FONTS.SIZES.NORMAL,
                        color: CONFIG.THEME.primaryStr,
                    })
                    .setOrigin(0.5);
            } else {
                this.add
                    .text(width / 2, infoY, t('CURRENT_STREAK', { N: streak }), {
                        fontFamily: CONFIG.FONTS.MAIN,
                        fontSize: '16px',
                        color: CONFIG.THEME.secondaryStr,
                    })
                    .setOrigin(0.5);
            }
        }

        // --- BUTTONS ---
        // Online with the room still open: REMATCH with the same rival
        if (isOnline && data.room?.channel && !data.room.channel.closed) {
            this.setupRematch(data.room);
            this.fadeIn();
            return;
        }

        let btnText = t('RESTART');
        /** @type {() => void} */
        let btnAction = () => {
            this.scene.start('GameScene');
        };

        if (isOnline) {
            // Back to the room to create another or join one (not start a match against the CPU)
            btnText = t('PLAY_AGAIN');
            btnAction = () => this.scene.start('OnlineLobbyScene');
        } else if (isCampaign) {
            if (status === 'LEVEL_UP') {
                btnText = t('NEXT_SECTOR'); // Keep playing (GameScene will load the next level)
            } else if (status === 'RETRY_LEVEL') {
                btnText = t('RETRY_SECTOR'); // Retry the same level
            } else if (status === 'CAMPAIGN_COMPLETE') {
                btnText = t('PLAY_AGAIN'); // Restart the campaign or go to the menu
                btnAction = () => {
                    this.scene.start('MainMenuScene'); // To the menu for now
                };
            }
        }

        // Main button (action)
        new RetroButton(this, width / 2, height * 0.7, btnText, CONFIG.THEME.primary, btnAction);

        // Exit button
        new RetroButton(
            this,
            width / 2,
            height * 0.82,
            t('MAIN_MENU'),
            CONFIG.THEME.secondary,
            () => {
                this.scene.start('MainMenuScene');
            }
        );

        this.fadeIn();
    }

    /** Smooth entrance effect. */
    fadeIn() {
        this.cameras.main.alpha = 0;
        this.tweens.add({
            targets: this.cameras.main,
            alpha: 1,
            duration: CONFIG.TIMING.FADE_DURATION,
        });
    }

    /**
     * Online final screen: REMATCH (if both accept, a new match in the same room),
     * NEW ROOM (back to the lobby) or MAIN MENU. Leaving through either of the last two
     * closes the room and the rival sees "RIVAL LEFT THE ROOM".
     * @param {{ channel: import('../managers/OnlineChannel.js').OnlineChannel, rival: any, series?: { me: number, rival: number } }} room
     */
    setupRematch({ channel, rival, series = { me: 0, rival: 0 } }) {
        const { width, height } = this.scale;
        let starting = false;

        // Series score in this room (it accumulates with each rematch)
        this.add
            .text(width / 2, height * 0.43, t('SERIES'), {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '12px',
                color: CONFIG.PALETTE.MUTED_STR,
            })
            .setOrigin(0.5);
        const rivalName = displayName(String(rival?.name || t('RIVAL')).slice(0, 12));
        this.add
            .text(
                width / 2,
                height * 0.465,
                t('SERIES_LINE', { ME: series.me, RIVAL: series.rival, NAME: rivalName }),
                {
                    fontFamily: CONFIG.FONTS.MAIN,
                    fontSize: '18px',
                    color: '#ffffff',
                }
            )
            .setOrigin(0.5);

        const status = this.add
            .text(width / 2, height * 0.54, '', {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: CONFIG.FONTS.SIZES.NORMAL,
                color: CONFIG.THEME.secondaryStr,
                align: 'center',
                lineSpacing: 10,
            })
            .setOrigin(0.5);
        const setStatus = (text, color = CONFIG.THEME.secondaryStr, blink = false) => {
            this.tweens.killTweensOf(status);
            status.setText(text).setColor(color).setAlpha(1);
            if (blink) {
                this.tweens.add({
                    targets: status,
                    alpha: 0.3,
                    duration: 500,
                    yoyo: true,
                    repeat: -1,
                });
            }
        };

        const rematchBtn = new RetroButton(
            this,
            width / 2,
            height * 0.66,
            t('REMATCH'),
            CONFIG.THEME.primary,
            () => {
                if (handshake.meWants || !handshake.rivalPresent) return;
                handshake.request();
                if (!starting) {
                    rematchBtn.setAlpha(0.5);
                    setStatus(t('WAITING_RIVAL'), CONFIG.THEME.primaryStr, true);
                }
            }
        );

        const handshake = new RematchHandshake(channel, {
            onRivalWants: () => setStatus(t('RIVAL_WANTS_REMATCH'), CONFIG.THEME.accentStr, true),
            onRivalLeft: () => {
                rematchBtn.setAlpha(0.3);
                setStatus(t('RIVAL_LEFT'), CONFIG.PALETTE.DANGER_STR);
            },
            onRivalBack: () => {
                rematchBtn.setAlpha(handshake.meWants ? 0.5 : 1);
                if (handshake.meWants) setStatus(t('WAITING_RIVAL'), CONFIG.THEME.primaryStr, true);
                else if (handshake.rivalWants)
                    setStatus(t('RIVAL_WANTS_REMATCH'), CONFIG.THEME.accentStr, true);
                else setStatus('');
            },
            onStart: () => {
                starting = true;
                setStatus(t('REMATCH_GO'), CONFIG.THEME.primaryStr);
                this.cameras.main.fadeOut(400, 0, 0, 0);
                this.cameras.main.once('camerafadeoutcomplete', () => {
                    this.scene.start('GameScene', {
                        isOnline: true,
                        channel,
                        rival,
                        series,
                    });
                });
            },
        });

        new RetroButton(this, width / 2, height * 0.77, t('NEW_ROOM'), CONFIG.THEME.secondary, () =>
            this.scene.start('OnlineLobbyScene')
        );
        new RetroButton(
            this,
            width / 2,
            height * 0.88,
            t('MAIN_MENU'),
            CONFIG.THEME.secondary,
            () => this.scene.start('MainMenuScene')
        );

        // Leaving without a rematch closes the room (the rival sees it as "RIVAL LEFT THE ROOM").
        // If the rematch starts, the channel moves to GameScene and the agreement keeps answering on its own.
        this.events.once('shutdown', () => {
            if (starting) return;
            handshake.destroy();
            channel.close();
        });
    }
}
