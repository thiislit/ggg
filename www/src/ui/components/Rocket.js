import { ASSET_KEYS } from '../../constants/AssetKeys.js';
import { playRocketLaunch, playRocketVoyage } from '../../managers/RocketSound.js';

/**
 * Cohete pixel art en el fondo del juego (lo usa BackgroundScene, así sale en todas las pantallas).
 * Dibujado a mano píxel a píxel: 15×21 de cuerpo + 5 filas de fuego (3 fotogramas que parpadean).
 *
 * Dos escenas de vuelo, al azar cada 25–45 s:
 *  - DESPEGUE: asoma por abajo, tiembla entre humo y sale disparado hacia arriba alejándose.
 *  - VIAJE: entra por un lado y vuela en curva hacia un planeta lejano hasta perderse en él.
 */
const TEXTURE = 'fx_rocket';
const PX = 8; // cada píxel del dibujo = 8 px del juego
const DEPTH = -40; // encima de las estrellas, debajo de todo lo demás

const PALETTE = {
    K: '#1a1028', // contorno
    W: '#f0f0f8', // cuerpo
    G: '#b4b4c8', // sombra del cuerpo
    D: '#6a6a80', // motor
    R: '#e83040', // rojo
    r: '#a01828', // rojo sombra
    B: '#48d0ff', // ventana
    b: '#1870a0', // ventana sombra
    Y: '#fff070', // fuego amarillo
    O: '#ff9020', // fuego naranja
    F: '#ff3c20', // fuego rojo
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

/** Crea la textura (3 fotogramas en una tira) la primera vez. */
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

/** Bocanada de humo pixelado en (x, y). */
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
 * Hace volar el cohete por una curva (Bézier cuadrática), apuntando hacia donde va,
 * achicándose (se aleja) y dejando humo.
 * @param {Phaser.Scene} scene
 * @param {Phaser.GameObjects.Sprite} rocket
 * @param {Phaser.Curves.QuadraticBezier} curve
 * @param {{ duration: number, scaleFrom: number, scaleTo: number, ease: string,
 *   wobble?: number, onDone?: () => void }} options wobble: grados de bamboleo (0 = recto)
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
                // Humo detrás de la tobera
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
 * DESPEGUE desde abajo de la pantalla. Cada despegue es distinto:
 * sitio, tiempo de encendido, falso arranque (petardea y da saltitos), cuánto humo,
 * trayectoria (recta, en curva o cruzando la pantalla), velocidad y bamboleo.
 */
export function launchTakeoff(scene) {
    ensureRocketTexture(scene);
    const { width, height } = scene.scale;
    const rnd = Phaser.Math;
    const x = width * rnd.FloatBetween(0.15, 0.85);
    const groundY = height - ROCKET_H * 0.2; // casi entero a la vista; la tobera, justo bajo el borde
    const ignitionMs = rnd.Between(600, 1500);
    const flightMs = rnd.Between(2400, 4400);
    const sputter = Math.random() < 0.35;
    const smokiness = rnd.FloatBetween(0.6, 1.4);

    const rocket = scene.add
        .sprite(x, groundY, TEXTURE, 0)
        .setDepth(DEPTH)
        .play('anim_rocket_flame');
    playRocketLaunch(scene, { ignitionMs, flightMs, sputter });

    // Encendido: tiembla entre una nube de humo (más fuerte cuanto más humo)
    const shake = scene.tweens.add({
        targets: rocket,
        x: x + 1 + smokiness * 2,
        duration: 40,
        yoyo: true,
        repeat: -1,
    });
    if (sputter) {
        // Falso arranque: dos saltitos que vuelven a caer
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
            // Nube que se abre a los lados y sube un poco desde la base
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

        // Trayectoria al azar
        const style = rnd.Between(0, 2); // 0 = casi recta, 1 = curva suave, 2 = cruza la pantalla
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
            ease: Math.random() < 0.5 ? 'Quad.easeIn' : 'Cubic.easeIn', // acelera al despegar
            wobble: Math.random() < 0.35 ? rnd.Between(3, 7) : 0,
        });
    });
}

const DESTINATIONS = [
    [ASSET_KEYS.SPRITESHEETS.PLANET_MARS, ASSET_KEYS.ANIMATIONS.ANIM_MARS],
    [ASSET_KEYS.SPRITESHEETS.PLANET_KEPLER, ASSET_KEYS.ANIMATIONS.ANIM_KEPLER],
    [ASSET_KEYS.SPRITESHEETS.PLANET_ZORG, ASSET_KEYS.ANIMATIONS.ANIM_ZORG_PLANET],
];

/** VIAJE: cruza la pantalla hacia un planeta lejano y se pierde en él. */
export function launchVoyage(scene) {
    ensureRocketTexture(scene);
    const { width, height } = scene.scale;
    const fromLeft = Math.random() < 0.5;

    // Planeta destino, pequeño y tenue (lejos), en la mitad superior del lado contrario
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
        scaleTo: 0.05, // llega a lo lejos, al planeta
        ease: 'Sine.easeInOut',
        onDone: () => {
            if (!planet) return;
            // Destello de llegada y el planeta se desvanece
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

/** Programa cohetes al azar mientras la escena esté activa. */
export function scheduleRockets(scene, firstDelay = 6000) {
    // ?rocket en la dirección: uno cada 9 s, alternando (para verlo y ajustarlo)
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
