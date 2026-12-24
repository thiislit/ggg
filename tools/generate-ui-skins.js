/**
 * Generates the 16-bit UI templates (www/assets/ui/*.png).
 *
 *   node tools/generate-ui-skins.js
 *
 * They are 16x16 PNGs (the round ones, 24x24) in GRAY: the game stretches them in 9 parts (fixed 4 px corners)
 * and paints them with the theme color (tint = multiply). That is why:
 *   - white  = theme color at 100 %
 *   - grays  = darker tones of the same color
 *   - almost black = outline (not affected by the color)
 * They can be redrawn by hand (Aseprite, etc.) keeping 16x16 and the 4 px cuts.
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const GRAY = { K: 28, W: 255, H: 225, F: 185, S: 120, D: 80, i: 30 };

const SKINS = {
    // Button: outline, highlight top/left, shadow and bevel at the bottom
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
    // Pressed button: no bevel, inverted light, moves down 2 px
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
    // RPG-window style panel: double border and dark background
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
 * 24x24 round buttons drawn by formula (pixel art circle lit from the top-left).
 * - ui_round: filled with the theme color (PLAY / NEXT button)
 * - ui_ring: colored ring with a transparent center (rock, paper, scissors, emojis)
 */
function drawRound(size, hollow) {
    const rows = [];
    const c = (size - 1) / 2; // center between pixels
    const outer = c + 0.5; // outer radius (clean circle profile, no bumps)
    for (let y = 0; y < size; y++) {
        let row = '';
        for (let x = 0; x < size; x++) {
            const dx = x - c;
            const dy = y - c;
            const d = Math.hypot(dx, dy);
            const light = -(dx + dy) / (Math.SQRT2 * (d || 1)); // 1 = top-left
            if (d > outer) row += '.';
            else if (d > outer - 1.1)
                row += 'K'; // outline
            else if (d > outer - (hollow ? 2.6 : 3.1))
                row += light > 0.45 ? 'W' : light > -0.1 ? 'H' : light > -0.6 ? 'S' : 'D';
            else if (hollow && d > outer - 3.5)
                row += 'K'; // inner outline
            else if (hollow)
                row += '.'; // transparent center
            else if (Math.hypot(x - c * 0.65, y - c * 0.65) < size * 0.1)
                row += 'W'; // highlight
            else row += 'F';
        }
        rows.push(row);
    }
    return rows;
}
/**
 * Screen frame with ROUNDED CORNERS (80x80, transparent center), so it
 * follows the curve of modern phone screens. 4 px border with bevel.
 * Stretched in 9 parts with 38 px corners (BORDER_SLICE in PixelFrame.js).
 * Radius 34 px x 3 = ~102 game units ≈ 55 real px: covers up to iPhone Pro models.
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
            const light = -(nx + ny) / Math.SQRT2; // 1 = top-left
            if (depth < 0 || depth >= thickness) row += '.';
            else if (depth < 1 || depth >= thickness - 1)
                row += 'K'; // outlines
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
