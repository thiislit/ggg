import { CONFIG } from '../../data/config.js';

/** Spark texture: 8 px white square (tinted when emitted). */
const SPARK_KEY = 'fx_spark';
/** Time of the charge until the clash (ms). */
export const CLASH_HIT_MS = 120;
/** Micro-pause on impact ("hit-stop"): gives a feeling of a hit. */
const HIT_STOP_MS = 70;

function ensureSparkTexture(scene) {
    if (scene.textures.exists(SPARK_KEY)) return;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff, 1).fillRect(0, 0, 8, 8);
    g.generateTexture(SPARK_KEY, 8, 8);
    g.destroy();
}

function toColor(value) {
    return typeof value === 'number'
        ? value
        : Phaser.Display.Color.HexStringToColor(value || CONFIG.THEME.primaryStr).color;
}

/** Burst of pixelated sparks at (x, y). */
export function sparkBurst(scene, x, y, color, amount = 36) {
    ensureSparkTexture(scene);
    const emitter = scene.add
        .particles(x, y, SPARK_KEY, {
            speed: { min: 160, max: 460 },
            angle: { min: 0, max: 360 },
            lifespan: { min: 220, max: 520 },
            scale: { start: 1.4, end: 0 },
            gravityY: 600,
            tint: [toColor(color), 0xffffff, 0xffffff],
            emitting: false,
        })
        .setDepth(1600);
    emitter.timeScale = scene.time.timeScale; // respects slow motion
    emitter.explode(amount);
    scene.time.delayedCall(700, () => emitter.destroy());
}

/**
 * Clash of the two hands when the round is revealed:
 * charge to the center → impact (sparks, micro-pause) → the winner pushes and the loser is knocked away.
 * @param {Phaser.Scene} scene
 * @param {{ p1: Phaser.GameObjects.Text, p2: Phaser.GameObjects.Text, result: string,
 *   color: string|number, p1Idle?: boolean, p2Idle?: boolean, onHit?: () => void }} options
 *   p1Idle/p2Idle: did not choose (time ran out), that hand does not charge.
 */
export function playClash(scene, { p1, p2, result, color, p1Idle = false, p2Idle = false, onHit }) {
    const centerX = scene.scale.width / 2;
    const hands = [
        { emoji: p1, idle: p1Idle, lost: result === 'LOSE' },
        { emoji: p2, idle: p2Idle, lost: result === 'WIN' },
    ];
    hands.forEach((h) => {
        h.homeX = h.emoji.x;
        h.dir = Math.sign(centerX - h.emoji.x) || 1;
        // Until they almost touch in the center (each emoji is ~120 px)
        h.reach = h.idle ? 0 : Math.max(0, Math.abs(centerX - h.emoji.x) - 62);
    });

    // 1. Charge
    hands.forEach((h) => {
        scene.tweens.add({
            targets: h.emoji,
            x: h.homeX + h.dir * h.reach,
            scale: 1.25,
            duration: CLASH_HIT_MS,
            ease: 'Cubic.easeIn',
        });
    });

    // 2. Impact
    scene.time.delayedCall(CLASH_HIT_MS, () => {
        const hitY = (p1.y + p2.y) / 2;
        const active = hands.filter((h) => !h.idle);
        const hitX =
            active.length === 1 ? active[0].emoji.x + active[0].dir * 60 : (p1.x + p2.x) / 2;
        sparkBurst(scene, hitX, hitY, result === 'DRAW' ? CONFIG.PALETTE.SUBTLE_STR : color);
        if (onHit) onHit();

        // Micro-pause: the hands stay "locked" for an instant
        scene.time.delayedCall(HIT_STOP_MS, () => {
            hands.forEach((h) => {
                if (h.lost) {
                    // 3a. Loser: knocked away, spins and flashes red
                    h.emoji.setTint(0xff4444);
                    scene.tweens.add({
                        targets: h.emoji,
                        x: h.homeX - h.dir * 34,
                        angle: -h.dir * 28,
                        scale: 0.85,
                        duration: 180,
                        ease: 'Cubic.easeOut',
                        onComplete: () => {
                            scene.tweens.add({
                                targets: h.emoji,
                                x: h.homeX,
                                angle: 0,
                                scale: 0.9,
                                duration: 260,
                                ease: 'Back.easeOut',
                            });
                        },
                    });
                    scene.tweens.add({
                        targets: h.emoji,
                        alpha: 0.35,
                        duration: 60,
                        yoyo: true,
                        repeat: 3,
                        onComplete: () => h.emoji.clearTint().setAlpha(1),
                    });
                } else {
                    // 3b. Winner (or draw): returns to its place with force
                    const winner = !h.lost && result !== 'DRAW';
                    scene.tweens.add({
                        targets: h.emoji,
                        x: h.homeX,
                        scale: winner ? 1.3 : 1,
                        duration: 260,
                        ease: 'Back.easeOut',
                    });
                }
            });
        });
    });
}

/** Returns the hands to their normal state (when the next round starts). */
export function resetClash(...emojis) {
    emojis.forEach((e) => e && e.clearTint && e.clearTint().setAlpha(1).setAngle(0));
}
