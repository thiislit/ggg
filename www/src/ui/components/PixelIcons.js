/**
 * Iconos de la interfaz en pixel art (sustituyen a los emojis, que cada móvil dibuja distinto).
 * Cada icono es una cuadrícula de 16×16 dibujada en código: misma paleta y mismo contorno
 * para todos, así se ven iguales en Android, iPhone y navegador.
 *
 * Uso: addIcon(scene, x, y, ICON.GEAR, 3) → imagen de 16×3 = 48 px.
 * Para cambiar de icono en un botón: image.setTexture(iconKey(ICON.MUTED)).
 */
export const ICON = {
    GEAR: 'gear',
    SOUND_ON: 'sound_on',
    SOUND_OFF: 'sound_off',
    MIC: 'mic',
    TROPHY: 'trophy',
    LOCK: 'lock',
    CAMERA: 'camera',
    SWAP: 'swap',
    POINTER: 'pointer',
};

/** Paleta común (16 bits). */
export const ICON_COLORS = {
    K: '#14101e', // contorno
    W: '#ffffff', // blanco
    L: '#c8c8dc', // gris claro (sombra del blanco)
    G: '#7c7c96', // gris
    Y: '#ffd23f', // oro
    O: '#c8820f', // oro sombra
    R: '#ff3c3c', // rojo
    B: '#4cb8d8', // cristal (lente)
};

/** '.' = transparente. */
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

/** Clave de textura de un icono. */
export const iconKey = (name) => `icon_${name}`;

/** Dibuja (una sola vez) la textura del icono. */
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

/** Crea las texturas de todos los iconos (para poder cambiar de uno a otro con setTexture). */
export function ensurePixelIcons(scene) {
    Object.values(ICON).forEach((name) => ensureIcon(scene, name));
}

/**
 * Añade un icono pixel. scale: tamaño de cada píxel (16 × scale en pantalla).
 * @param {Phaser.Scene} scene
 * @param {number} x
 * @param {number} y
 * @param {string} name uno de ICON
 * @param {number} [scale]
 */
export function addIcon(scene, x, y, name, scale = 3) {
    ensurePixelIcons(scene);
    return scene.add.image(x, y, iconKey(name)).setScale(scale);
}

/**
 * Botón con icono: contenedor tocable (zona de `hit` px, cómoda para el dedo) con el icono
 * dentro. Se puede escalar y girar como antes los emojis; setIcon(nombre) cambia el dibujo.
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
