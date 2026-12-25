/**
 * Pixel art UI icons (they replace emojis, which each phone draws differently).
 * Each icon is a 16×16 grid drawn in code: same palette and same outline
 * for all, so they look the same on Android, iPhone and browser.
 *
 * Usage: addIcon(scene, x, y, ICON.GEAR, 3) → 16×3 = 48 px image.
 * To change the icon on a button: image.setTexture(iconKey(ICON.SOUND_OFF)).
 */
export const ICON = {
    GEAR: 'gear',
    SOUND_ON: 'sound_on',
    SOUND_OFF: 'sound_off',
    MIC: 'mic',
    TROPHY: 'trophy',
    LOCK: 'lock',
    LOCK_OPEN: 'lock_open',
    CAMERA: 'camera',
    SWAP: 'swap',
    POINTER: 'pointer',
};

/** Shared palette (16-bit). */
export const ICON_COLORS = {
    K: '#14101e', // outline
    W: '#ffffff', // white
    L: '#c8c8dc', // light gray (white's shadow)
    G: '#7c7c96', // gray
    Y: '#ffd23f', // gold
    O: '#c8820f', // gold shadow
    R: '#ff3c3c', // red
    B: '#4cb8d8', // glass (lens)
};

/** '.' = transparent. */
export const ICON_GRIDS = {
    [ICON.GEAR]: [
        '......KKKK......',
        '...KK.KWWK.KK...',
        '..KWWKKWWKKWWK..',
        '..KWWWWWWWWWWK..',
        '...KWWWWWWWWK...',
        '.KKKWWWKKWWWKKK.',
        '.KWWWWK..KWWWWK.',
        '.KWWWK....KWWWK.',
        '.KLLLK....KLLLK.',
        '.KLLLLK..KLLLLK.',
        '.KKKLLLKKLLLKKK.',
        '...KLLLLLLLLK...',
        '..KLLLLLLLLLLK..',
        '..KLLKKLLKKLLK..',
        '...KK.KLLK.KK...',
        '......KKKK......',
    ],
    [ICON.SOUND_ON]: [
        '................',
        '.......KK.......',
        '......KWK...W...',
        '.....KWWK....W..',
        '.KKKKWWWK.W...W.',
        '.KWWWWWWK..W..W.',
        '.KWWWWWWK..W..W.',
        '.KWWWWWWK..W..W.',
        '.KLLLLLLK..W..W.',
        '.KLLLLLLK..W..W.',
        '.KKKKLLLK.W...W.',
        '.....KLLK....W..',
        '......KLK...W...',
        '.......KK.......',
        '................',
        '................',
    ],
    [ICON.SOUND_OFF]: [
        '................',
        '.......KK.......',
        '......KWK.......',
        '.....KWWK.......',
        '.KKKKWWWK.......',
        '.KWWWWWWK.RR..RR',
        '.KWWWWWWK..RRRR.',
        '.KWWWWWWK...RR..',
        '.KLLLLLLK..RRRR.',
        '.KLLLLLLK.RR..RR',
        '.KKKKLLLK.......',
        '.....KLLK.......',
        '......KLK.......',
        '.......KK.......',
        '................',
        '................',
    ],
    [ICON.MIC]: [
        '......KKKK......',
        '.....KWWWWK.....',
        '.....KWGWWK.....',
        '.....KWWWWK.....',
        '.....KWGWWK.....',
        '...KKKWWWWKKK...',
        '...KWKLLLLKWK...',
        '...KWKKKKKKWK...',
        '....KWWWWWWK....',
        '.....KKWWKK.....',
        '......KWWK......',
        '......KWWK......',
        '....KKKWWKKK....',
        '....KWWWWWWK....',
        '....KKKKKKKK....',
        '................',
    ],
    [ICON.TROPHY]: [
        '..KKKKKKKKKKKK..',
        'KKKWWYYYYYYOOKKK',
        'KYKWYYYYYYYYOKYK',
        'KYKYYYYYYYYYOKYK',
        '.KYKYYYYYYYYKYK.',
        '..KKYYYYYYYOKK..',
        '....KYYYYYOK....',
        '.....KYYYOK.....',
        '......KYOK......',
        '......KYOK......',
        '.....KYYYOK.....',
        '....KKKKKKKK....',
        '....KOOOOOOK....',
        '...KKKKKKKKKK...',
        '...KOOOOOOOOK...',
        '...KKKKKKKKKK...',
    ],
    [ICON.LOCK_OPEN]: [
        '.....KKKKKK.....',
        '....KLLLLLLK....',
        '...KLKKKKKKLK...',
        '...KLK....KLK...',
        '...KLK....KLK...',
        '...KLK....KKK...',
        '.KKKKKKKKKKKKKK.',
        '.KYYYYYYYYYYYOK.',
        '.KYYYYYKKYYYYOK.',
        '.KYYYYKOOKYYYOK.',
        '.KYYYYYKKYYYYOK.',
        '.KYYYYYKKYYYYOK.',
        '.KOOOOOOOOOOOOK.',
        '.KKKKKKKKKKKKKK.',
        '................',
        '................',
    ],
    [ICON.LOCK]: [
        '................',
        '.....KKKKKK.....',
        '....KLLLLLLK....',
        '...KLKKKKKKLK...',
        '...KLK....KLK...',
        '...KLK....KLK...',
        '.KKKKKKKKKKKKKK.',
        '.KLLLLLLLLLLLGK.',
        '.KLLLLLKKLLLLGK.',
        '.KLLLLKGGKLLLGK.',
        '.KLLLLLKKLLLLGK.',
        '.KLLLLLKKLLLLGK.',
        '.KGGGGGGGGGGGGK.',
        '.KKKKKKKKKKKKKK.',
        '................',
        '................',
    ],
    [ICON.CAMERA]: [
        '................',
        '................',
        '.....KKKKK......',
        '....KLLLLLK.....',
        '.KKKKKKKKKKKKKK.',
        '.KWWWWKKKKWWRWK.',
        '.KWWWKBBBBKWWWK.',
        '.KWWKBBWBBBKWWK.',
        '.KWWKBBBBBBKWWK.',
        '.KLLKBBBBBBKLLK.',
        '.KLLLKBBBBKLLLK.',
        '.KLLLLKKKKLLLLK.',
        '.KKKKKKKKKKKKKK.',
        '................',
        '................',
        '................',
    ],
    [ICON.SWAP]: [
        '........K.......',
        '........KK......',
        '........KWK.....',
        '.KKKKKKKKWWK....',
        '.KWWWWWWWWWWK...',
        '.KKKKKKKKWWK....',
        '........KWK.....',
        '........KK......',
        '.......KK.......',
        '......KK........',
        '.....KWK........',
        '....KWWKKKKKKKK.',
        '...KWWWWWWWWWWK.',
        '....KWWKKKKKKKK.',
        '.....KWK........',
        '......KK........',
        '.......K........',
    ],
    [ICON.POINTER]: [
        '......KK........',
        '.....KWWK.......',
        '.....KWWK.......',
        '.....KWWK.......',
        '.....KWWKKK.....',
        '.....KWWKWWKKK..',
        '..KKKKWWKWWKWWK.',
        '.KWWKKWWWWWWWWK.',
        '.KWWWKWWWWWWWWK.',
        '..KWWWWWWWWWWWK.',
        '..KWWWWWWWWWWLK.',
        '...KWWWWWWWWWLK.',
        '....KWWWWWWWLK..',
        '.....KLLLLLLK...',
        '.....KKKKKKKK...',
        '................',
    ],
};

/** Texture key of an icon. */
export const iconKey = (name) => `icon_${name}`;

/** Draws the icon texture (only once). */
function ensureIcon(scene, name) {
    const key = iconKey(name);
    if (scene.textures.exists(key)) return key;
    const grid = ICON_GRIDS[name];
    const canvas = scene.textures.createCanvas(key, grid[0].length, grid.length);
    const ctx = canvas.getContext();
    grid.forEach((row, y) =>
        [...row].forEach((ch, x) => {
            const color = ICON_COLORS[ch];
            if (!color) return;
            ctx.fillStyle = color;
            ctx.fillRect(x, y, 1, 1);
        })
    );
    canvas.refresh();
    return key;
}

/** Creates the textures of all icons (so you can switch between them with setTexture). */
export function ensurePixelIcons(scene) {
    Object.values(ICON).forEach((name) => ensureIcon(scene, name));
}

/**
 * Adds a pixel icon. scale: size of each pixel (16 × scale on screen).
 * @param {Phaser.Scene} scene
 * @param {number} x
 * @param {number} y
 * @param {string} name one of ICON
 * @param {number} [scale]
 */
export function addIcon(scene, x, y, name, scale = 3) {
    ensurePixelIcons(scene);
    return scene.add.image(x, y, iconKey(name)).setScale(scale);
}

/**
 * Icon button: tappable container (`hit` px area, comfortable for a finger) with the icon
 * inside. It can be scaled and rotated like the emojis before; setIcon(name) changes the drawing.
 * @param {Phaser.Scene} scene
 * @param {number} x
 * @param {number} y
 * @param {string} name
 * @param {{ scale?: number, hit?: number }} [options]
 */
export function addIconButton(scene, x, y, name, { scale = 3, hit = 72 } = {}) {
    const icon = addIcon(scene, 0, 0, name, scale);
    const button = /** @type {any} */ (scene.add.container(x, y, [icon]));
    button.setSize(hit, hit).setInteractive({ useHandCursor: true });
    button.icon = icon;
    button.setIcon = (next) => {
        icon.setTexture(iconKey(next));
        return button;
    };
    return button;
}
