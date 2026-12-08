/**
 * Estrellas fugaces: cada 3–7 s cruza una en diagonal por delante del espacio
 * (el fondo en movimiento está en SpaceParallax.js).
 * @param {Phaser.Scene} scene
 * @param {number} [depth] por encima de las capas lejanas del fondo
 */
export function scheduleShootingStars(scene, depth = -50) {
    const { width, height } = scene.scale;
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
                    .setDepth(depth)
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
