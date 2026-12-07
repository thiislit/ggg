/**
 * Cielo con profundidad (parallax) encima del fondo: 3 capas de estrellas pixel que
 * bajan a distinta velocidad (las cercanas más grandes y rápidas), algunas parpadean,
 * y de vez en cuando cruza una estrella fugaz.
 */
const LAYERS = [
    { count: 36, size: 2, speed: 6, alpha: 0.45 },
    { count: 22, size: 3, speed: 14, alpha: 0.7 },
    { count: 10, size: 4, speed: 30, alpha: 0.95 },
];

/**
 * @param {Phaser.Scene} scene
 * @param {number} [depth] por encima de la imagen de fondo
 */
export function createStarField(scene, depth = -50) {
    const DEPTH = depth;
    const { width, height } = scene.scale;
    const stars = [];

    LAYERS.forEach((layer) => {
        for (let i = 0; i < layer.count; i++) {
            const star = scene.add
                .rectangle(
                    Math.random() * width,
                    Math.random() * height,
                    layer.size,
                    layer.size,
                    0xffffff,
                    layer.alpha
                )
                .setDepth(DEPTH);
            stars.push({ star, speed: layer.speed });
            if (Math.random() < 0.3) {
                scene.tweens.add({
                    targets: star,
                    alpha: 0.1,
                    duration: 400 + Math.random() * 900,
                    yoyo: true,
                    repeat: -1,
                    delay: Math.random() * 2000,
                });
            }
        }
    });

    const onUpdate = (_time, delta) => {
        const dt = delta / 1000;
        stars.forEach(({ star, speed }) => {
            star.y += speed * dt;
            if (star.y > height + 4) {
                star.y = -4;
                star.x = Math.random() * width;
            }
        });
    };
    scene.events.on('update', onUpdate);
    scene.events.once('shutdown', () => scene.events.off('update', onUpdate));

    // Estrella fugaz cada 3–7 s
    const shoot = () => {
        if (!scene.sys.isActive()) return;
        const fromLeft = Math.random() < 0.5;
        const startX = fromLeft ? Math.random() * width * 0.4 : width * (0.6 + Math.random() * 0.4);
        const startY = Math.random() * height * 0.45;
        const dir = fromLeft ? 1 : -1;
        const trail = [];
        for (let i = 0; i < 7; i++) {
            trail.push(
                scene.add
                    .rectangle(
                        startX - dir * i * 7,
                        startY - i * 3.5,
                        5 - i * 0.5,
                        5 - i * 0.5,
                        0xffffff,
                        1 - i * 0.13
                    )
                    .setDepth(DEPTH + 1)
            );
        }
        scene.tweens.add({
            targets: trail,
            x: `+=${dir * 320}`,
            y: '+=160',
            alpha: 0,
            duration: 700,
            ease: 'Quad.easeIn',
            onComplete: () => trail.forEach((p) => p.destroy()),
        });
        scene.time.delayedCall(3000 + Math.random() * 4000, shoot);
    };
    scene.time.delayedCall(1500, shoot);
}
