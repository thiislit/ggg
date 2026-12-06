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
            else if (hollow)
                row += '.'; // centro transparente
            else if (Math.hypot(x - c * 0.65, y - c * 0.65) < size * 0.1)
                row += 'W'; // brillo
            else row += 'F';
        }
        rows.push(row);
    }
    return rows;
}
/**
 * Marco de pantalla con ESQUINAS REDONDEADAS (80x80, centro transparente), para que
 * siga la curva de las pantallas de los teléfonos modernos. Borde de 4 px con relieve.
 * Se estira en 9 partes con esquinas de 38 px (BORDER_SLICE en PixelFrame.js).
 * Radio 34 px x 3 = ~102 unidades del juego ≈ 55 px reales: cubre hasta los iPhone Pro.
 */
function drawRoundedBorder(size = 80, radius = 34, thickness = 4) {
    const rows = [];
    for (let y = 0; y < size; y++) {
        let row = '';
        for (let x = 0; x < size; x++) {
            const px = x + 0.5;
            const py = y + 0.5;
            const cx = Math.min(Math.max(px, radius), size - radius);
            const cy = Math.min(Math.max(py, radius), size - radius);
            const inCorner = cx !== px && cy !== py;
            let depth;
            let nx;
            let ny;
            if (inCorner) {
                const dist = Math.hypot(px - cx, py - cy);
                depth = radius - dist;
                nx = (px - cx) / (dist || 1);
                ny = (py - cy) / (dist || 1);
            } else {
                const edges = [
                    [px, -1, 0],
                    [py, 0, -1],
                    [size - px, 1, 0],
                    [size - py, 0, 1],
                ];
                const [d, ex, ey] = edges.reduce((m, e) => (e[0] < m[0] ? e : m));
                depth = d;
                nx = ex;
                ny = ey;
            }
            const light = -(nx + ny) / Math.SQRT2; // 1 = arriba-izquierda
            if (depth < 0 || depth >= thickness) row += '.';
            else if (depth < 1 || depth >= thickness - 1)
                row += 'K'; // contornos
            else if (depth < 2) row += light > 0.2 ? 'W' : light < -0.2 ? 'D' : 'H';
            else row += light > 0.2 ? 'H' : light < -0.2 ? 'S' : 'F';
        }
        rows.push(row);
    }
    return rows;
}
SKINS.ui_border = drawRoundedBorder();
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
