/**
 * Genera las plantillas 16 bits de la interfaz (www/assets/ui/*.png).
 *
 *   node tools/generate-ui-skins.js
 *
 * Son PNG de 16x16 en GRIS: el juego los estira en 9 partes (esquinas de 4 px fijas)
 * y los pinta con el color del tema (tinte = multiplicar). Por eso:
 *   - blanco  = color del tema al 100 %
 *   - grises  = tonos más oscuros del mismo color
 *   - casi negro = contorno (no le afecta el color)
 * Se pueden redibujar a mano (Aseprite, etc.) respetando 16x16 y los cortes de 4 px.
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const GRAY = { K: 28, W: 255, H: 225, F: 185, S: 120, D: 80, i: 30 };

const SKINS = {
    // Botón: contorno, brillo arriba/izquierda, sombra y relieve abajo
    ui_button: [
        '..KKKKKKKKKKKK..',
        '.KWWWWWWWWWWWWK.',
        'KWWHHHHHHHHHHHSK',
        'KWHHHHHHHHHHHHSK',
        'KWHHFFFFFFFFFFSK',
        'KWHFFFFFFFFFFFSK',
        'KWHFFFFFFFFFFFSK',
        'KWHFFFFFFFFFFFSK',
        'KWHFFFFFFFFFFFSK',
        'KWHFFFFFFFFFFFSK',
        'KWHFFFFFFFFFFFSK',
        'KWFFFFFFFFFFFFSK',
        'KSSSSSSSSSSSSSSK',
        'KDDDDDDDDDDDDDDK',
        '.KDDDDDDDDDDDDK.',
        '..KKKKKKKKKKKK..',
    ],
    // Botón presionado: sin relieve, luz invertida, baja 2 px
    ui_button_down: [
        '................',
        '................',
        '..KKKKKKKKKKKK..',
        '.KSSSSSSSSSSSSK.',
        'KSFFFFFFFFFFFFHK',
        'KSFFFFFFFFFFFFHK',
        'KSFFFFFFFFFFFFHK',
        'KSFFFFFFFFFFFFHK',
        'KSFFFFFFFFFFFFHK',
        'KSFFFFFFFFFFFFHK',
        'KSFFFFFFFFFFFFHK',
        'KSFFFFFFFFFFFFHK',
        'KSFFFFFFFFFFFFHK',
        'KHHHHHHHHHHHHHHK',
        '.KHHHHHHHHHHHHK.',
        '..KKKKKKKKKKKK..',
    ],
    // Panel tipo ventana de RPG: doble borde y fondo oscuro
    ui_panel: [
        '..KKKKKKKKKKKK..',
        '.KWWWWWWWWWWWWK.',
        'KWHHHHHHHHHHHHSK',
        'KWHKKKKKKKKKKSSK',
        'KWHKiiiiiiiiKSSK',
        'KWHKiiiiiiiiKSSK',
        'KWHKiiiiiiiiKSSK',
        'KWHKiiiiiiiiKSSK',
        'KWHKiiiiiiiiKSSK',
        'KWHKiiiiiiiiKSSK',
        'KWHKiiiiiiiiKSSK',
        'KWHKiiiiiiiiKSSK',
        'KWHKKKKKKKKKKSSK',
        'KSSSSSSSSSSSSSSK',
        '.KDDDDDDDDDDDDK.',
        '..KKKKKKKKKKKK..',
    ],
};

async function main() {
    const outDir = path.join(__dirname, '..', 'www', 'assets', 'ui');
    fs.mkdirSync(outDir, { recursive: true });
    for (const [name, rows] of Object.entries(SKINS)) {
        const pixels = Buffer.alloc(16 * 16 * 4);
        rows.forEach((row, y) =>
            [...row].forEach((ch, x) => {
                if (ch === '.') return;
                const g = GRAY[ch];
                pixels.set([g, g, g, 255], (y * 16 + x) * 4);
            })
        );
        await sharp(pixels, { raw: { width: 16, height: 16, channels: 4 } })
            .png()
            .toFile(path.join(outDir, `${name}.png`));
        console.log(`✔ ${name}.png`);
    }
}

main();
