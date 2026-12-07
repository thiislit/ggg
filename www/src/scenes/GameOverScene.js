import { CONFIG } from '../data/config.js';
import { flushAchievementToasts } from '../ui/components/AchievementToast.js';
import { RetroButton } from '../ui/components/RetroButton.js';
import { RematchHandshake } from '../managers/RematchHandshake.js';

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
        // Logros desbloqueados en la partida que acaba de terminar
        this.time.delayedCall(700, () => flushAchievementToasts(this));

        // --- LÓGICA DE TEXTO Y COLOR ---
        let titleText = 'WINNER:';
        let mainText = winner;
        let color = CONFIG.THEME.primaryStr;
        let isWin =
            winner !== 'ZORG' &&
            winner !== 'OUTER RIM' &&
            winner !== 'ASTEROID BELT' &&
            winner !== 'ZORG BASE'; // Detectar si ganó el jugador

        if (isCampaign) {
            if (status === 'LEVEL_UP') {
                titleText = 'SECTOR SECURED';
                mainText = 'READY FOR WARP';
                color = CONFIG.THEME.primaryStr;
                isWin = true;
            } else if (status === 'CAMPAIGN_COMPLETE') {
                titleText = 'MISSION STATUS';
                mainText = 'DAUGHTER SAVED!';
                color = '#ffd700'; // Oro
                isWin = true;
            } else {
                // RETRY_LEVEL
                titleText = 'MISSION FAILED';
                mainText = 'SIGNAL LOST';
                color = '#ff0000';
                isWin = false;
            }
        } else if (isOnline && typeof data.isWin === 'boolean') {
            // Online: resultado directo, sin depender del nombre del ganador
            isWin = data.isWin;
            titleText = data.opponentName ? `VS ${data.opponentName}` : 'MATCH OVER';
            mainText = isWin ? 'YOU WIN!' : 'YOU LOSE';
            color = isWin ? '#33ff66' : '#ff3333';
        } else {
            // Modo Rápido (Lógica anterior)
            const isZorgWinner = winner === 'ZORG';
            color = isZorgWinner ? '#ff0000' : CONFIG.THEME.primaryStr;
            titleText = isZorgWinner ? 'YOU WERE DEFEATED BY:' : 'WINNER:';
            isWin = !isZorgWinner;
        }

        this.add
            .text(width / 2, height * 0.25, titleText, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '18px',
                color,
                align: 'center',
            })
            .setOrigin(0.5);

        // Texto Principal (Grande)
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

        // --- MOSTRAR DETALLES (Racha o Info Campaña) ---
        const infoY = height * 0.5;
        if (isCampaign) {
            // Mostrar nivel o mensaje de ánimo
            let subMsg = 'PREPARE FOR NEXT BATTLE';
            if (status === 'RETRY_LEVEL') subMsg = "DON'T GIVE UP, PILOT";
            if (status === 'CAMPAIGN_COMPLETE') subMsg = 'THE GALAXY IS SAFE';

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
                    .text(width / 2, infoY, 'NEW RECORD!', {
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
                    .text(width / 2, infoY + 40, `${streak} WINS IN A ROW`, {
                        fontFamily: CONFIG.FONTS.MAIN,
                        fontSize: CONFIG.FONTS.SIZES.NORMAL,
                        color: CONFIG.THEME.primaryStr,
                    })
                    .setOrigin(0.5);
            } else {
                this.add
                    .text(width / 2, infoY, `CURRENT STREAK: ${streak}`, {
                        fontFamily: CONFIG.FONTS.MAIN,
                        fontSize: '16px',
                        color: CONFIG.THEME.secondaryStr,
                    })
                    .setOrigin(0.5);
            }
        }

        // --- BOTONES ---
        // Online con la sala aún abierta: REVANCHA con el mismo rival
        if (isOnline && data.room?.channel && !data.room.channel.closed) {
            this.setupRematch(data.room);
            this.fadeIn();
            return;
        }

        let btnText = 'RESTART';
        /** @type {() => void} */
        let btnAction = () => {
            this.scene.start('GameScene');
        };

        if (isOnline) {
            // Volver a la sala para crear otra o unirse (no empezar una partida contra la CPU)
            btnText = 'PLAY AGAIN';
            btnAction = () => this.scene.start('OnlineLobbyScene');
        } else if (isCampaign) {
            if (status === 'LEVEL_UP') {
                btnText = 'NEXT SECTOR'; // Seguir jugando (GameScene cargará el siguiente nivel)
            } else if (status === 'RETRY_LEVEL') {
                btnText = 'RETRY SECTOR'; // Reintentar mismo nivel
            } else if (status === 'CAMPAIGN_COMPLETE') {
                btnText = 'PLAY AGAIN'; // Volver a empezar campaña o ir a menú
                btnAction = () => {
                    this.scene.start('MainMenuScene'); // Por ahora al menú
                };
            }
        }

        // Botón Principal (Acción)
        new RetroButton(this, width / 2, height * 0.7, btnText, CONFIG.THEME.primary, btnAction);

        // Botón Salir
        new RetroButton(this, width / 2, height * 0.82, 'MAIN MENU', CONFIG.THEME.secondary, () => {
            this.scene.start('MainMenuScene');
        });

        this.fadeIn();
    }

    /** Efecto de entrada suave. */
    fadeIn() {
        this.cameras.main.alpha = 0;
        this.tweens.add({
            targets: this.cameras.main,
            alpha: 1,
            duration: CONFIG.TIMING.FADE_DURATION,
        });
    }

    /**
     * Pantalla final online: REMATCH (si ambos aceptan, nueva partida en la misma sala),
     * NEW ROOM (volver al lobby) o MAIN MENU. Salir por cualquiera de los dos últimos
     * cierra la sala y el rival ve "RIVAL LEFT THE ROOM".
     * @param {{ channel: import('../managers/OnlineChannel.js').OnlineChannel, rival: any, series?: { me: number, rival: number } }} room
     */
    setupRematch({ channel, rival, series = { me: 0, rival: 0 } }) {
        const { width, height } = this.scale;
        let starting = false;

        // Marcador de la serie en esta sala (se acumula con cada revancha)
        this.add
            .text(width / 2, height * 0.43, 'SERIES', {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '12px',
                color: '#888888',
            })
            .setOrigin(0.5);
        const rivalName = String(rival?.name || 'RIVAL').slice(0, 12);
        this.add
            .text(width / 2, height * 0.465, `YOU  ${series.me} - ${series.rival}  ${rivalName}`, {
                fontFamily: CONFIG.FONTS.MAIN,
                fontSize: '18px',
                color: '#ffffff',
            })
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
            'REMATCH',
            CONFIG.THEME.primary,
            () => {
                if (handshake.meWants || !handshake.rivalPresent) return;
                handshake.request();
                if (!starting) {
                    rematchBtn.setAlpha(0.5);
                    setStatus('WAITING FOR RIVAL...', CONFIG.THEME.primaryStr, true);
                }
            }
        );

        const handshake = new RematchHandshake(channel, {
            onRivalWants: () => setStatus('RIVAL WANTS\nA REMATCH!', CONFIG.THEME.accentStr, true),
            onRivalLeft: () => {
                rematchBtn.setAlpha(0.3);
                setStatus('RIVAL LEFT THE ROOM', '#ff4444');
            },
            onRivalBack: () => {
                rematchBtn.setAlpha(handshake.meWants ? 0.5 : 1);
                if (handshake.meWants)
                    setStatus('WAITING FOR RIVAL...', CONFIG.THEME.primaryStr, true);
                else if (handshake.rivalWants)
                    setStatus('RIVAL WANTS\nA REMATCH!', CONFIG.THEME.accentStr, true);
                else setStatus('');
            },
            onStart: () => {
                starting = true;
                setStatus('REMATCH!', CONFIG.THEME.primaryStr);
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

        new RetroButton(this, width / 2, height * 0.77, 'NEW ROOM', CONFIG.THEME.secondary, () =>
            this.scene.start('OnlineLobbyScene')
        );
        new RetroButton(this, width / 2, height * 0.88, 'MAIN MENU', CONFIG.THEME.secondary, () =>
            this.scene.start('MainMenuScene')
        );

        // Al salir sin revancha se cierra la sala (el rival lo ve como "RIVAL LEFT THE ROOM").
        // Si empieza la revancha, el canal pasa a GameScene y el acuerdo sigue respondiendo solo.
        this.events.once('shutdown', () => {
            if (starting) return;
            handshake.destroy();
            channel.close();
        });
    }
}
