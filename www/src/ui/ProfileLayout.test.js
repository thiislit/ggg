import {
    PROFILE_SECTIONS,
    MIN_SECTION_GAP,
    MIN_PROFILE_SCALE,
    profileLayout,
} from './ProfileLayout.js';

/** Top and bottom y of every section for a computed layout. */
function extents(layout) {
    return PROFILE_SECTIONS.map((sec, i) => ({
        top: layout.anchors[i] + sec.top * layout.scale,
        bottom: layout.anchors[i] + sec.bottom * layout.scale,
    }));
}

describe('profileLayout', () => {
    test('keeps full size on a tall screen and fills the area', () => {
        const layout = profileLayout(160, 1370);
        expect(layout.scale).toBe(1);
        const ext = extents(layout);
        expect(ext[0].top).toBeCloseTo(160, 0);
        expect(ext[3].bottom).toBeCloseTo(1370, 0);
    });

    test('spreads sections with equal gaps that never overlap', () => {
        const ext = extents(profileLayout(160, 1370));
        const gaps = ext.slice(1).map((e, i) => e.top - ext[i].bottom);
        gaps.forEach((g) => expect(g).toBeGreaterThanOrEqual(MIN_SECTION_GAP - 1));
        expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(2);
    });

    test('shrinks on a short screen so everything fits', () => {
        const layout = profileLayout(140, 1080);
        expect(layout.scale).toBeLessThan(1);
        expect(layout.scale).toBeGreaterThanOrEqual(MIN_PROFILE_SCALE);
        const ext = extents(layout);
        expect(ext[0].top).toBeGreaterThanOrEqual(139);
        expect(ext[3].bottom).toBeLessThanOrEqual(1081);
    });

    test('never goes below the minimum scale', () => {
        expect(profileLayout(0, 100).scale).toBe(MIN_PROFILE_SCALE);
    });

    test('size() scales and rounds design pixels', () => {
        const layout = profileLayout(140, 1080);
        expect(layout.size(100)).toBe(Math.round(100 * layout.scale));
        expect(profileLayout(160, 1370).size(280)).toBe(280);
    });
});
