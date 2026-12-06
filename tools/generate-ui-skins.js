/**
 * Genera las plantillas 16 bits de la interfaz (www/assets/ui/*.png).
 *
 *   node tools/generate-ui-skins.js
 *
 * Son PNG de 16x16 (los redondos, 24x24) en GRIS: el juego los estira en 9 partes (esquinas de 4 px fijas)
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
    // Marco de pantalla: borde de 4 px con relieve y centro TRANSPARENTE
    ui_border: [
        '.KKKKKKKKKKKKKK.',
        'KWWWWWWWWWWWWWWK',
        'KWHHHHHHHHHHHHSK',
        'KWHKKKKKKKKKKSSK',
        'KWHK........KSSK',
        'KWHK........KSSK',
        'KWHK........KSSK',
        'KWHK........KSSK',
        'KWHK........KSSK',
        'KWHK........KSSK',
        'KWHK........KSSK',
        'KWHK........KSSK',
        'KWHKKKKKKKKKKSSK',
        'KSSSSSSSSSSSSSSK',
        'KSSSSSSSSSSSSSSK',
        '.KKKKKKKKKKKKKK.',
    ],
};

/**
 * Botones redondos 24x24 dibujados por fórmula (círculo pixel art con luz arriba-izquierda).
 * - ui_round: relleno del color del tema (botón PLAY / NEXT)
 * - ui_ring: aro de color con el centro transparente (piedra, papel, tijera, emojis)
 */
function drawRound(size, hollow) {
    const rows = [];
    const c = (size - 1) / 2; // centro entre píxeles
    const outer = c + 0.5; // radio exterior (perfil de círculo limpio, sin bultos)
    for (let y = 0; y < size; y++) {
        let row = '';
        for (let x = 0; x < size; x++) {
            const dx = x - c;
            const dy = y - c;
            const d = Math.hypot(dx, dy);
            const light = -(dx + dy) / (Math.SQRT2 * (d || 1)); // 1 = arriba-izquierda
            if (d > outer) row += '.';
            else if (d > outer - 1.1)
                row += 'K'; // contorno
            else if (d > outer - (hollow ? 2.6 : 3.1))
                row += light > 0.45 ? 'W' : light > -0.1 ? 'H' : light > -0.6 ? 'S' : 'D';
            else if (hollow && d > outer - 3.5)
                row += 'K'; // contorno interior
            else if (hollow) row += '.'; // centro transparente
            else if (Math.hypot(x - c * 0.65, y - c * 0.65) < size * 0.1)
                row += 'W'; // brillo
            else row += 'F';
        }
        rows.push(row);
    }
    return rows;
}
SKINS.ui_round = drawRound(24, false);
SKINS.ui_ring = drawRound(24, true);

async function main() {
    const outDir = path.join(__dirname, '..', 'www', 'assets', 'ui');
    fs.mkdirSync(outDir, { recursive: true });
    for (const [name, rows] of Object.entries(SKINS)) {
        const size = rows.length;
        const pixels = Buffer.alloc(size * size * 4);
        rows.forEach((row, y) =>
            [...row].forEach((ch, x) => {
                if (ch === '.') return;
                const g = GRAY[ch];
                pixels.set([g, g, g, 255], (y * size + x) * 4);
            })
        );
        await sharp(pixels, { raw: { width: size, height: size, channels: 4 } })
            .png()
            .toFile(path.join(outDir, `${name}.png`));
        console.log(`✔ ${name}.png`);
    }
}

main();
