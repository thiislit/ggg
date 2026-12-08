import { ICON, ICON_GRIDS, ICON_COLORS, iconKey } from './PixelIcons.js';

describe('PixelIcons', () => {
    test('cada icono tiene su dibujo', () => {
        Object.values(ICON).forEach((name) => expect(ICON_GRIDS[name]).toBeDefined());
    });

    test.each(Object.entries(ICON_GRIDS))(
        '%s: filas de 16 y solo colores de la paleta',
        (_, grid) => {
            grid.forEach((row) => {
                expect(row).toHaveLength(16);
                [...row].forEach((ch) => expect(ch === '.' || ch in ICON_COLORS).toBe(true));
            });
            expect(grid.length).toBeGreaterThanOrEqual(16);
            expect(grid.length).toBeLessThanOrEqual(17);
        }
    );

    test('clave de textura', () => {
        expect(iconKey(ICON.GEAR)).toBe('icon_gear');
    });
});
