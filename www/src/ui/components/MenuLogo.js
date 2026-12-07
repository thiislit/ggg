import { CONFIG } from '../../data/config.js';
import { sparkBurst } from './ClashEffect.js';

/** Sombra oscura del logo (relieve 16 bits). */
const SHADOW = 0x1a0629;

/**
 * Logo del menú hecho con la fuente pixel: manos ✊ ✋ ✌️ que saltan por turnos,
 * "RPS" dorado con relieve (sombra + capa de color del tema) y "RETRO" debajo.
 * Entra cayendo con rebote; cada pocos segundos pasa un brillo y las manos chocan.
 * @param {Phaser.Scene} scene
 * @param {number} x
 * @param {number} y centro del texto "RPS"
 * @returns {Phaser.GameObjects.Container}
 */
export function createMenuLogo(scene, x, y) {
    const font = CONFIG.FONTS.MAIN;
    const layer = (dx, dy, text, size, color, stroke = 0) =>
        scene.add
            .text(dx, dy, text, {
                fontFamily: font,
                fontSize: size,
                color,
                stroke: '#000000',
                strokeThickness: stroke,
            })
            .setOrigin(0.5);

    // "RPS": sombra profunda + capa del tema + frente dorado
    const rpsShadow = layer(10, 10, 'RPS', '112px', '#' + SHADOW.toString(16).padStart(6, '0'), 12);
    const rpsMid = layer(5, 5, 'RPS', '112px', CONFIG.THEME.primaryStr, 12);
    const rps = layer(0, 0, 'RPS', '112px', CONFIG.PALETTE.GOLD_STR, 12);
    const retro = layer(0, 96, 'RETRO', '40px', CONFIG.THEME.primaryStr, 8);
    const retroShadow = layer(5, 101, 'RETRO', '40px', '#000000', 8);

    // Manos encima del título
    const hands = ['✊', '✋', '✌️'].map((icon, i) =>
        scene.add
            .text((i - 1) * 120, -138 + (i === 1 ? -16 : 0), icon, {
                fontSize: '70px',
                padding: { x: 8, y: 8 },
            })
            .setOrigin(0.5)
    );

    /** @type {Phaser.GameObjects.GameObject[]} */
    const parts = [...hands, rpsShadow, rpsMid, rps, retroShadow, retro];

    // Brillo diagonal que recorre "RPS" (solo con WebGL: usa una máscara)
    // (fuera del contenedor: las máscaras no funcionan bien dentro; se sincroniza en cada frame)
    let shine = null;
    const shineState = { x: -340 };
    const logo = scene.add.container(x, y, parts).setDepth(20);
    if (scene.sys.renderer.type === Phaser.WEBGL) {
        const maskText = scene.make.text(
            {
                x,
                y,
                text: 'RPS',
                style: {
                    fontFamily: font,
                    fontSize: '112px',
                    color: '#ffffff',
                    stroke: '#ffffff',
                    strokeThickness: 12,
                },
                origin: 0.5,
            },
            false
        );
        shine = scene.add
            .rectangle(x - 340, y, 44, 200, 0xffffff, 0.8)
            .setAngle(20)
            .setDepth(21);
        shine.setMask(maskText.createBitmapMask());
        const sync = () => {
            maskText.setPosition(logo.x, logo.y);
            shine.setPosition(logo.x + shineState.x, logo.y);
        };
        scene.events.on('update', sync);
        scene.events.once('shutdown', () => {
            scene.events.off('update', sync);
            maskText.destroy();
        });
    }

    // Entrada: cae desde arriba con rebote
    logo.y = -200;
    scene.tweens.add({
        targets: logo,
        y,
        duration: 900,
        ease: 'Bounce.easeOut',
        onComplete: () => {
            // Flotar suave
            scene.tweens.add({
                targets: logo,
                y: y + 8,
                duration: 1800,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut',
            });
        },
    });

    // Manos que saltan por turnos (ola)
    hands.forEach((hand, i) => {
        scene.tweens.add({
            targets: hand,
            y: hand.y - 14,
            duration: 260,
            yoyo: true,
            repeat: -1,
            repeatDelay: 1300,
            delay: 900 + i * 180,
            ease: 'Quad.easeOut',
        });
    });

    // Cada pocos segundos: brillo + choque de ✊ contra ✌️
    const [fist, , scissors] = hands;
    const loop = () => {
        if (!logo.active) return;
        if (shine) {
            shineState.x = -340;
            scene.tweens.add({
                targets: shineState,
                x: 260,
                duration: 650,
                ease: 'Sine.easeInOut',
            });
        }
        scene.time.delayedCall(900, () => {
            if (!logo.active) return;
            const fx = fist.x;
            const sx = scissors.x;
            scene.tweens.add({
                targets: fist,
                x: fx + 42,
                duration: 170,
                yoyo: true,
                ease: 'Cubic.easeIn',
            });
            scene.tweens.add({
                targets: scissors,
                x: sx - 42,
                angle: -20,
                duration: 170,
                yoyo: true,
                ease: 'Cubic.easeIn',
                // Chispas a ambos lados de ✋ (✊ y ✌️ chocan contra ella)
                onYoyo: () =>
                    [-58, 58].forEach((dx) =>
                        sparkBurst(scene, logo.x + dx, logo.y + fist.y, CONFIG.PALETTE.GOLD_STR, 12)
                    ),
            });
        });
    };
    scene.time.delayedCall(1200, loop);
    scene.time.addEvent({ delay: 4500, loop: true, callback: loop });

    /** Recolorear al cambiar el tema en OPTIONS. */
    logo.setData('applyTheme', () => {
        rpsMid.setColor(CONFIG.THEME.primaryStr);
        retro.setColor(CONFIG.THEME.primaryStr);
    });
    return logo;
}
