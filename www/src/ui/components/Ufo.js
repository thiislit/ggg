import { playUfoWarble, playUfoBeam, playUfoWarp } from '../../managers/UfoSound.js';

/**
 * Nave alienígena pixel art en el fondo del juego (BackgroundScene: sale en todas las pantallas).
 * Platillo de 23×12 píxeles dibujado en código: cúpula de cristal con un alien verde dentro
 * y luces de colores que giran por el borde (3 fotogramas).
 *
 * Dos escenas al azar, cada 30–55 s:
 *  - PASEO: entra flotando, se para a mirar, sigue y se va (escapa o salta al hiperespacio).
 *  - ABDUCCIÓN: se para, enciende el rayo tractor, absorbe estrellas y escapa.
 */
const TEXTURE = 'fx_ufo';
const PX = 8;
const DEPTH = -38; // encima de estrellas y cohete, debajo de todo lo demás

const SHIP = [
    '........KKKKKKK........',
    '......KKCCCCCccKK......',
    '.....KCCCAAAAAcccK.....',
    '.....KCCAKAAAKAccK.....',
    '.....KCCCAAAAAcccK.....',
    '...KKKKKKKKKKKKKKKKK...',
    '..KSSSSSSSSSSSSSSSssK..',
    '.KSS1SSS2SSS3SSS1SSssK.',
    'KMMMMMMMMMMMMMMMMMMMMMK',
    '.KsssssssssssssssssssK.',
    '...KKKsssssssssssKKK...',
    '......KKKKKKKKKKK......',
];

const COLORS = {
    K: '#14101e', // contorno
    C: '#9ff4ff', // cristal
    c: '#4cb8d8', // cristal sombra
    A: '#5cff5c', // alien
    S: '#c8c8dc', // casco
    s: '#7c7c96', // casco sombra
    M: '#ff4dff', // franja (magenta)
};
/** Las luces 1, 2, 3 van cambiando de color en cada fotograma: parecen girar. */
const LIGHTS = ['#ff3c3c', '#ffe040', '#40ff80'];

export const UFO_W = SHIP[0].length * PX;
export const UFO_H = SHIP.length * PX;

function ensureUfoTexture(scene) {
    if (scene.textures.exists(TEXTURE)) return;
    const frames = 3;
    const canvas = scene.textures.createCanvas(TEXTURE, UFO_W * frames, UFO_H);
    const ctx = canvas.getContext();
    for (let f = 0; f < frames; f++) {
        SHIP.forEach((row, y) => {
            [...row].forEach((ch, x) => {
                const color = /[123]/.test(ch) ? LIGHTS[(Number(ch) - 1 + f) % 3] : COLORS[ch];
                if (!color) return;
                ctx.fillStyle = color;
                ctx.fillRect(f * UFO_W + x * PX, y * PX, PX, PX);
            });
        });
        canvas.add(f, 0, f * UFO_W, 0, UFO_W, UFO_H);
    }
    canvas.refresh();
    if (!scene.anims.exists('anim_ufo_lights')) {
        scene.anims.create({
            key: 'anim_ufo_lights',
            frames: [0, 1, 2].map((frame) => ({ key: TEXTURE, frame })),
            frameRate: 8,
            repeat: -1,
        });
    }
}

/** Crea la nave fuera de la pantalla, con su balanceo de flotar. */
function spawnUfo(scene, x, y) {
    ensureUfoTexture(scene);
    const ufo = scene.add.sprite(x, y, TEXTURE, 0).setDepth(DEPTH).play('anim_ufo_lights');
    // Flota: sube y baja y se inclina un poco
    scene.tweens.add({
        targets: ufo,
        angle: { from: -4, to: 4 },
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
    });
    return ufo;
}

/** Mover la nave con un pequeño vaivén vertical (flotando). */
function glide(scene, ufo, x, y, duration, ease = 'Sine.easeInOut') {
    return new Promise((resolve) => {
        scene.tweens.add({ targets: ufo, x, y, duration, ease, onComplete: resolve });
    });
}

const wait = (scene, ms) => new Promise((resolve) => scene.time.delayedCall(ms, resolve));

/** Salto al hiperespacio: se estira, destello y desaparece. */
function warpOut(scene, ufo) {
    playUfoWarp(scene);
    scene.tweens.killTweensOf(ufo);
    ufo.setAngle(0);
    const flash = scene.add.rectangle(ufo.x, ufo.y, UFO_W, 6, 0xffffff, 1).setDepth(DEPTH + 1);
    scene.tweens.add({
        targets: ufo,
        scaleX: 0.05,
        scaleY: 1.8,
        alpha: 0,
        duration: 220,
        ease: 'Quad.easeIn',
        onComplete: () => ufo.destroy(),
    });
    scene.tweens.add({
        targets: flash,
        scaleX: 2.5,
        alpha: 0,
        duration: 350,
        onComplete: () => flash.destroy(),
    });
}

/** Escapa a toda velocidad por un lado (o hacia arriba). */
async function zoomAway(scene, ufo) {
    const { width } = scene.scale;
    const side = Math.random() < 0.5 ? -1 : 1;
    playUfoWarp(scene);
    await glide(scene, ufo, side > 0 ? width + UFO_W : -UFO_W, ufo.y - 200, 700, 'Cubic.easeIn');
    ufo.destroy();
}

/** PASEO: entra, se para a mirar, sigue y se va. */
export async function launchUfoCruise(scene) {
    const { width, height } = scene.scale;
    const fromLeft = Math.random() < 0.5;
    const dir = fromLeft ? 1 : -1;
    const y = height * Phaser.Math.FloatBetween(0.12, 0.55);
    const ufo = spawnUfo(scene, fromLeft ? -UFO_W : width + UFO_W, y);
    const stops = Phaser.Math.Between(1, 2);
    const total = 2400 + stops * 3000;
    playUfoWarble(scene, { durationMs: total, fromLeft });

    let x = ufo.x;
    for (let i = 0; i < stops; i++) {
        x = fromLeft ? width * (0.25 + i * 0.4) : width * (0.75 - i * 0.4);
        await glide(
            scene,
            ufo,
            x + dir * Phaser.Math.Between(-30, 30),
            y + Phaser.Math.Between(-60, 60),
            1800
        );
        if (!ufo.active) return;
        await wait(scene, Phaser.Math.Between(700, 1300)); // mira alrededor
        if (!ufo.active) return;
    }
    if (Math.random() < 0.5) warpOut(scene, ufo);
    else await zoomAway(scene, ufo);
}

/** ABDUCCIÓN: se para, rayo tractor que sube estrellas, y escapa. */
export async function launchUfoAbduction(scene) {
    const { width, height } = scene.scale;
    const fromLeft = Math.random() < 0.5;
    const x = width * Phaser.Math.FloatBetween(0.25, 0.75);
    const y = height * Phaser.Math.FloatBetween(0.15, 0.4);
    const ufo = spawnUfo(scene, fromLeft ? -UFO_W : width + UFO_W, y - 80);
    playUfoWarble(scene, { durationMs: 2200, fromLeft });
    await glide(scene, ufo, x, y, 2000, 'Cubic.easeOut');
    if (!ufo.active) return;

    // Rayo tractor: trapecio en escalones (pixel), verde translúcido que parpadea
    const beamMs = Phaser.Math.Between(2200, 3200);
    const beamH = Phaser.Math.Between(240, 360);
    const top = y + UFO_H / 2 - 6;
    const beam = scene.add.graphics().setDepth(DEPTH - 1);
    const steps = 12;
    for (let i = 0; i < steps; i++) {
        const w = 70 + (i / (steps - 1)) * 200;
        beam.fillStyle(0x7dff7d, 0.2 + (i % 2) * 0.08);
        beam.fillRect(x - w / 2, top + (i * beamH) / steps, w, beamH / steps + 1);
    }
    beam.setAlpha(0);
    scene.tweens.add({ targets: beam, alpha: 1, duration: 200 });
    scene.tweens.add({
        targets: beam,
        alpha: 0.6,
        duration: 120,
        yoyo: true,
        repeat: -1,
        delay: 200,
    });
    playUfoBeam(scene, beamMs);

    // Estrellas que suben por el rayo hacia la nave
    const lift = scene.time.addEvent({
        delay: 110,
        loop: true,
        callback: () => {
            const sx = x + Phaser.Math.Between(-80, 80);
            const star = scene.add
                .rectangle(sx, top + beamH, 8, 8, Math.random() < 0.5 ? 0xffffff : 0xb0ffb0)
                .setDepth(DEPTH - 1);
            scene.tweens.add({
                targets: star,
                x: x + Phaser.Math.Between(-12, 12),
                y: top,
                angle: 180,
                duration: Phaser.Math.Between(700, 1100),
                ease: 'Quad.easeIn',
                onComplete: () => star.destroy(),
            });
        },
    });

    await wait(scene, beamMs);
    lift.remove();
    scene.tweens.killTweensOf(beam);
    scene.tweens.add({ targets: beam, alpha: 0, duration: 200, onComplete: () => beam.destroy() });
    if (!ufo.active) return;
    await wait(scene, 300);
    if (!ufo.active) return;
    if (Math.random() < 0.5) warpOut(scene, ufo);
    else await zoomAway(scene, ufo);
}

/** Programa naves al azar mientras la escena esté activa. ?ufo en la dirección: una cada 10 s. */
export function scheduleUfos(scene, firstDelay = 18000) {
    const demo = new URLSearchParams(window.location.search).has('ufo');
    let count = 0;
    const next = (delay) =>
        scene.time.delayedCall(delay, () => {
            if (!scene.sys.isActive()) return;
            const abduction = demo ? count % 2 === 1 : Math.random() < 0.5;
            count++;
            if (abduction) launchUfoAbduction(scene);
            else launchUfoCruise(scene);
            next(demo ? 10000 : Phaser.Math.Between(30000, 55000));
        });
    next(demo ? 1500 : firstDelay);
}
