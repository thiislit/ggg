/**
 * Vertical layout of the profile screen (planet, name, avatar, species).
 *
 * Each section is described by how far its content reaches above (`top`) and below
 * (`bottom`) its anchor point, in design pixels. The sections are spread over the
 * free space between the title and the button with equal gaps. On short screens
 * everything is scaled down so it still fits; it is never scaled up.
 */

/** Extent of each section around its anchor, top to bottom of the screen. */
export const PROFILE_SECTIONS = Object.freeze([
    Object.freeze({ id: 'planet', top: -188, bottom: 118 }),
    Object.freeze({ id: 'name', top: -120, bottom: 58 }),
    Object.freeze({ id: 'avatar', top: -230, bottom: 168 }),
    Object.freeze({ id: 'species', top: -108, bottom: 66 }),
]);

/** Smallest gap kept between two section panels. */
export const MIN_SECTION_GAP = 16;

/** Never shrink below this: under it the text would be hard to read. */
export const MIN_PROFILE_SCALE = 0.7;

/**
 * @param {number} areaTop    First free y below the title
 * @param {number} areaBottom Last free y above the button
 * @param {ReadonlyArray<{top: number, bottom: number}>} [sections]
 * @returns {{ scale: number, size: (n: number) => number, anchors: number[] }}
 */
export function profileLayout(areaTop, areaBottom, sections = PROFILE_SECTIONS) {
    const available = Math.max(0, areaBottom - areaTop);
    const needed = sections.reduce((sum, sec) => sum + (sec.bottom - sec.top), 0);
    const minGaps = MIN_SECTION_GAP * (sections.length - 1);
    const scale = Math.max(MIN_PROFILE_SCALE, Math.min(1, (available - minGaps) / needed));
    const gap =
        sections.length > 1
            ? Math.max(MIN_SECTION_GAP, (available - needed * scale) / (sections.length - 1))
            : 0;

    const anchors = [];
    let y = areaTop;
    for (const sec of sections) {
        anchors.push(Math.round(y - sec.top * scale));
        y += (sec.bottom - sec.top) * scale + gap;
    }
    return { scale, size: (n) => Math.round(n * scale), anchors };
}
