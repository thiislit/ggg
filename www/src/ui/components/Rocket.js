import { ASSET_KEYS } from '../../constants/AssetKeys.js';
import { playRocketLaunch, playRocketVoyage } from '../../managers/RocketSound.js';

/**
 * Pixel art rocket in the game background (used by BackgroundScene, so it shows on every screen).
 * Hand-drawn pixel by pixel: 15×21 body + 5 rows of fire (3 flickering frames).
 *
 * Two flight scenes, at random every 25–45 s:
 *  - TAKEOFF: peeks from the bottom, shakes in smoke and shoots upward into the distance.
 *  - VOYAGE: enters from one side and flies in a curve toward a distant planet until lost in it.
 */
const TEXTURE = 'fx_rocket';
const PX = 8; // each drawing pixel = 8 game px
const DEPTH = -40; // above the stars, below everything else

const PALETTE = {
    K: '#1a1028', // outline
    W: '#f0f0f8', // body
    G: '#b4b4c8', // body shadow
    D: '#6a6a80', // engine
    R: '#e83040', // red
    r: '#a01828', // red shadow
    B: '#48d0ff', // window
    b: '#1870a0', // window shadow
    Y: '#fff070', // yellow fire
    O: '#ff9020', // orange fire
    F: '#ff3c20', // red fire
};

const BODY = [
    '.......K.......',
    '......KRK......',
    '.....KRRrK.....',
    '.....KRRrK.....',
    '....KRRRrrK....',
    '....KWWWWGK....',
    '....KWKKKGK....',
    '....KKBBbKK....',
    '....KKBbbKK....',
    '....KWKKKGK....',
    '....KWWWWGK....',
    '....KWWWWGK....',
    '....KRRRrrK....',
    '....KWWWWGK....',
    '...KKWWWWGKK...',
    '..KRKWWWWGKrK..',
    '.KRRKWWWWGKrrK.',
    '.KRRKDDDDDKrrK.',
    'KRRrKKDDDKKrrrK',
    'KKKK.KDDDK.KKKK',
    '.....KKKKK.....',
];

const FLAMES = [
    ['......YYY......', '.....YOOOY.....', '.....OOFOO.....', '......OFO......', '.......F.......'],
    ['......YYY......', '......YOY......', '.....YOOOY.....', '.....OOFOO.....', '......OFO......'],
    ['......YYY......', '.....YOOOY.....', '......OOO......', '......OF.......', '.......F.......'],
];

const COLS = BODY[0].length;
const ROWS = BODY.length + FLAMES[0].length;
export const ROCKET_W = COLS * PX;
export const ROCKET_H = ROWS * PX;

/** Creates the texture (3 frames in a strip) the first time. */
function ensureRocketTexture(scene) {
    if (scene.textures.exists(TEXTURE)) return;
    const canvas = scene.textures.createCanvas(TEXTURE, ROCKET_W * FLAMES.length, ROCKET_H);
    const ctx = canvas.getContext();
    FLAMES.forEach((flame, f) => {
        [...BODY, ...flame].forEach((row, y) => {
            [...row].forEach((ch, x) => {
                if (!PALETTE[ch]) return;
                ctx.fillStyle = PALETTE[ch];
                ctx.fillRect(f * ROCKET_W + x * PX, y * PX, PX, PX);
            });
        });
        canvas.add(f, 0, f * ROCKET_W, 0, ROCKET_W, ROCKET_H);
    });
    canvas.refresh();
    if (!scene.anims.exists('anim_rocket_flame')) {
        scene.anims.create({
            key: 'anim_rocket_flame',
            frames: [0, 1, 2].map((frame) => ({ key: TEXTURE, frame })),
            frameRate: 14,
            repeat: -1,
        });
    }
}

/** Pixelated smoke puff at (x, y). */
function puff(scene, x, y, size, drift = 0, rise = 0) {
    const shade = Phaser.Math.Between(150, 220);
    const smoke = scene.add
        .rectangle(x, y, size, size, Phaser.Display.Color.GetColor(shade, shade, shade + 15), 0.8)
        .setDepth(DEPTH - 1);
    scene.tweens.add({
        targets: smoke,
        x: x + drift + Phaser.Math.Between(-10, 10),
        y: y + (rise || Phaser.Math.Between(4, 18)),
        scale: 2.4,
        alpha: 0,
        duration: Phaser.Math.Between(600, 1000),
        onComplete: () => smoke.destroy(),
    });
}

/**
 * Flies the rocket along a curve (quadratic Bézier), pointing where it goes,
 * shrinking (moving away) and leaving smoke.
 * @param {Phaser.Scene} scene
 * @param {Phaser.GameObjects.Sprite} rocket
 * @param {Phaser.Curves.QuadraticBezier} curve
 * @param {{ duration: number, scaleFrom: number, scaleTo: number, ease: string,
 *   wobble?: number, onDone?: () => void }} options wobble: wobble degrees (0 = straight)
 */
function fly(scene, rocket, curve, { duration, scaleFrom, scaleTo, ease, wobble = 0, onDone }) {
    const state = { t: 0 };
    let lastPuff = 0;
    const tangent = new Phaser.Math.Vector2();
    scene.tweens.add({
        targets: state,
        t: 1,
        duration,
        ease,
        onUpdate: () => {
            const p = curve.getPoint(state.t);
            curve.getTangent(Math.min(state.t, 0.999), tangent);
            const scale = Phaser.Math.Linear(scaleFrom, scaleTo, state.t);
            const sway = wobble ? Phaser.Math.DegToRad(Math.sin(state.t * 18) * wobble) : 0;
            rocket.setPosition(p.x, p.y).setScale(scale);
            rocket.setRotation(Math.atan2(tangent.y, tangent.x) + Math.PI / 2 + sway);
            const now = scene.time.now;
            if (now - lastPuff > 45) {
                lastPuff = now;
                // Smoke behind the nozzle
                const back = (ROCKET_H / 2) * scale;
                puff(
                    scene,
                    p.x - tangent.x * back,
                    p.y - tangent.y * back,
                    Math.max(6, 18 * scale)
                );
            }
        },
        onComplete: () => {
            rocket.destroy();
            onDone?.();
        },
    });
}

/**
 * TAKEOFF from the bottom of the screen. Every takeoff is different:
 * spot, ignition time, false start (sputters and hops), how much smoke,
 * path (straight, curved or crossing the screen), speed and wobble.
 */
export function launchTakeoff(scene) {
    ensureRocketTexture(scene);
    const { width, height } = scene.scale;
    const rnd = Phaser.Math;
    const x = width * rnd.FloatBetween(0.15, 0.85);
    const groundY = height - ROCKET_H * 0.2; // almost fully visible; the nozzle just below the edge
    const ignitionMs = rnd.Between(600, 1500);
    const flightMs = rnd.Between(2400, 4400);
    const sputter = Math.random() < 0.35;
    const smokiness = rnd.FloatBetween(0.6, 1.4);

    const rocket = scene.add
        .sprite(x, groundY, TEXTURE, 0)
        .setDepth(DEPTH)
        .play('anim_rocket_flame');
    playRocketLaunch(scene, { ignitionMs, flightMs, sputter });

    // Ignition: shakes inside a smoke cloud (stronger the more smoke)
    const shake = scene.tweens.add({
        targets: rocket,
        x: x + 1 + smokiness * 2,
        duration: 40,
        yoyo: true,
        repeat: -1,
    });
    if (sputter) {
        // False start: two little hops that fall back down
        scene.tweens.add({
            targets: rocket,
            y: groundY - 26,
            duration: ignitionMs / 8,
            yoyo: true,
            repeat: 1,
            repeatDelay: ignitionMs / 6,
            ease: 'Quad.easeOut',
        });
    }
    const smokeTimer = scene.time.addEvent({
        delay: 35,
        loop: true,
        callback: () => {
            // Cloud that spreads to the sides and rises a little from the base
            const puffs = Math.random() < smokiness - 0.4 ? 3 : 2;
            for (let i = 0; i < puffs; i++) {
                puff(
                    scene,
                    x + rnd.Between(-40, 40),
                    height - 10,
                    rnd.Between(20, 34) * smokiness,
                    rnd.Between(-110, 110) * smokiness,
                    -rnd.Between(20, 90)
                );
            }
        },
    });

    scene.time.delayedCall(ignitionMs, () => {
        shake.stop();
        smokeTimer.remove();
        rocket.y = groundY;

        // Random path
        const style = rnd.Between(0, 2); // 0 = almost straight, 1 = gentle curve, 2 = crosses the screen
        const side = Math.random() < 0.5 ? -1 : 1;
        const endX =
            style === 0
                ? x + side * width * rnd.FloatBetween(0.02, 0.12)
                : style === 1
                  ? x + side * width * rnd.FloatBetween(0.2, 0.45)
                  : (side > 0 ? width : 0) + side * ROCKET_W;
        const curve = new Phaser.Curves.QuadraticBezier(
            new Phaser.Math.Vector2(x, groundY),
            new Phaser.Math.Vector2(
                x + side * rnd.Between(-20, 40),
                height * rnd.FloatBetween(0.25, 0.6)
            ),
            new Phaser.Math.Vector2(
                endX,
                style === 2 ? height * rnd.FloatBetween(0.05, 0.3) : -ROCKET_H
            )
        );
        fly(scene, rocket, curve, {
            duration: flightMs,
            scaleFrom: 1,
            scaleTo: rnd.FloatBetween(0.2, 0.5),
            ease: Math.random() < 0.5 ? 'Quad.easeIn' : 'Cubic.easeIn', // accelerates on takeoff
            wobble: Math.random() < 0.35 ? rnd.Between(3, 7) : 0,
        });
    });
}

const DESTINATIONS = [
    [ASSET_KEYS.SPRITESHEETS.PLANET_MARS, ASSET_KEYS.ANIMATIONS.ANIM_MARS],
    [ASSET_KEYS.SPRITESHEETS.PLANET_KEPLER, ASSET_KEYS.ANIMATIONS.ANIM_KEPLER],
    [ASSET_KEYS.SPRITESHEETS.PLANET_ZORG, ASSET_KEYS.ANIMATIONS.ANIM_ZORG_PLANET],
];

/** VOYAGE: crosses the screen toward a distant planet and gets lost in it. */
export function launchVoyage(scene) {
    ensureRocketTexture(scene);
    const { width, height } = scene.scale;
    const fromLeft = Math.random() < 0.5;

    // Destination planet, small and faint (far away), in the upper half of the opposite side
    const [texture, anim] = Phaser.Utils.Array.GetRandom(DESTINATIONS);
    const target = new Phaser.Math.Vector2(
        fromLeft ? width * 0.78 : width * 0.22,
        height * Phaser.Math.FloatBetween(0.12, 0.3)
    );
    const planet = scene.textures.exists(texture)
        ? scene.add
              .sprite(target.x, target.y, texture, 0)
              .setDepth(DEPTH - 2)
              .setScale(0)
              .setAlpha(0)
        : null;
    if (planet) {
        if (scene.anims.exists(anim)) planet.play(anim);
        scene.tweens.add({
            targets: planet,
            scale: 0.55,
            alpha: 0.9,
            duration: 1200,
            ease: 'Sine.easeOut',
        });
    }

    const start = new Phaser.Math.Vector2(fromLeft ? -ROCKET_H : width + ROCKET_H, height * 0.8);
    const control = new Phaser.Math.Vector2(width / 2, height * 0.75);
    const rocket = scene.add
        .sprite(start.x, start.y, TEXTURE, 0)
        .setDepth(DEPTH)
        .play('anim_rocket_flame');

    const VOYAGE_MS = 6500;

    playRocketVoyage(scene, { durationMs: VOYAGE_MS, fromLeft });

    fly(scene, rocket, new Phaser.Curves.QuadraticBezier(start, control, target), {
        duration: VOYAGE_MS,
        scaleFrom: 0.9,
        scaleTo: 0.05, // reaches the distance, the planet
        ease: 'Sine.easeInOut',
        onDone: () => {
            if (!planet) return;
            // Arrival flash and the planet fades away
            const flash = scene.add
                .circle(target.x, target.y, 10, 0xffffff, 0.9)
                .setDepth(DEPTH - 1);
            scene.tweens.add({
                targets: flash,
                scale: 3,
                alpha: 0,
                duration: 400,
                onComplete: () => flash.destroy(),
            });
            scene.tweens.add({
                targets: planet,
                alpha: 0,
                scale: 0.45,
                delay: 1200,
                duration: 1500,
                onComplete: () => planet.destroy(),
            });
        },
    });
}

/** Schedules random rockets while the scene is active. */
export function scheduleRockets(scene, firstDelay = 6000) {
    // ?rocket in the URL: one every 9 s, alternating (to see and tweak it)
    const demo = new URLSearchParams(window.location.search).has('rocket');
    let count = 0;
    const next = (delay) =>
        scene.time.delayedCall(delay, () => {
            if (!scene.sys.isActive()) return;
            const takeoff = demo ? count % 2 === 0 : Math.random() < 0.5;
            count++;
            if (takeoff) launchTakeoff(scene);
            else launchVoyage(scene);
            next(demo ? 9000 : Phaser.Math.Between(25000, 45000));
        });
    next(demo ? 1500 : firstDelay);
}
