/**
 * Fotogramas renderizados en Blender -> hoja de sprites pixel art.
 *
 * Uso: node tools/blender/pixelize-frames.js <carpeta_fotogramas> <salida.png> [tamaño=64] [colores=24]
 *
 * 1. Reduce cada fotograma a <tamaño> px (promedio de área: bordes limpios).
 * 2. Bordes duros: cada píxel es opaco o transparente (alfa > 50 %).
 * 3. Une los fotogramas en una tira horizontal y reduce TODA la tira a la misma paleta
 *    (así los colores no parpadean de un fotograma a otro).
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const [dir, out, sizeArg = '64', colorsArg = '24'] = process.argv.slice(2);
if (!dir || !out) {
    console.error('Uso: node tools/blender/pixelize-frames.js <carpeta> <salida.png> [tamaño] [colores]');
    process.exit(1);
}
const size = Number(sizeArg);
const colors = Number(colorsArg);
const files = fs
    .readdirSync(dir)
    .filter((f) => /^frame_\d+\.png$/.test(f))
    .sort();

const frames = await Promise.all(
    files.map(async (f) => {
        const { data } = await sharp(path.join(dir, f))
            .resize(size, size, { kernel: 'cubic' })
            .ensureAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true });
        for (let i = 3; i < data.length; i += 4) data[i] = data[i] > 127 ? 255 : 0;
        return sharp(data, { raw: { width: size, height: size, channels: 4 } }).png().toBuffer();
    })
);

await sharp({
    create: { width: size * frames.length, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
})
    .composite(frames.map((input, i) => ({ input, left: i * size, top: 0 })))
    .png({ palette: true, colors, dither: 0 })
    .toFile(out);

console.log(`OK ${frames.length} fotogramas de ${size}px, ${colors} colores -> ${out}`);
