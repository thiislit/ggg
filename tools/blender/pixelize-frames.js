/**
 * Frames rendered in Blender -> pixel art sprite sheet.
 *
 * Usage: node tools/blender/pixelize-frames.js <frames_folder> <output.png> [size=64] [colors=24]
 *
 * 1. Shrinks each frame to <size> px (area average: clean edges).
 * 2. Hard edges: each pixel is opaque or transparent (alpha > 50 %).
 * 3. Joins the frames into a horizontal strip and reduces the WHOLE strip to the same palette
 *    (so colors don't flicker from one frame to another).
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const [dir, out, sizeArg = '64', colorsArg = '24'] = process.argv.slice(2);
if (!dir || !out) {
    console.error('Usage: node tools/blender/pixelize-frames.js <folder> <output.png> [size] [colors]');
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

console.log(`OK ${frames.length} frames of ${size}px, ${colors} colors -> ${out}`);
