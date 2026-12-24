import { LAYOUT } from '../../data/Layout.js';

/** Duration of the side-switch animation (ms). */
const SWITCH_MS = 400;

/**
 * X of each fighter's column: the player on the left half, or on the right
 * when they chose to switch sides.
 * @param {number} width
 * @param {boolean} isPlayerRight
 * @returns {{ p1X: number, p2X: number }}
 */
export function fighterColumns(width, isPlayerRight) {
    const centerX = width * LAYOUT.COLUMNS.CENTER;
    const left = centerX * 0.5;
    const right = centerX * 1.5;
    return isPlayerRight ? { p1X: right, p2X: left } : { p1X: left, p2X: right };
}

/**
 * Where the rival's "ready" indicator goes: just above the bottom button on the
 * rival's side (mute when the rival is on the right, settings when on the left).
 * @param {any} ui CombatUI
 * @param {boolean} isPlayerRight
 * @returns {{ x: number, y: number }}
 */
export function aiIndicatorAnchor(ui, isPlayerRight) {
    const button = isPlayerRight ? ui.elements.configBtn : ui.elements.muteBtn;
    const bounds = button.getBounds();
    return { x: bounds.centerX, y: bounds.top - 10 }; // 10 px above the button's top edge
}

/**
 * Moves every combat element to the new sides after the player switches
 * (cards, avatars, hearts, hands, buttons, time bars and the online panel).
 * @param {any} scene GameScene, with isPlayerRight already updated
 */
export function animateSideSwitch(scene) {
    const { ui, isPlayerRight } = scene;
    const { width, height } = scene.scale;
    const els = ui.elements;

    ui.drawGrid();
    ui.updateMainMargins(width, height);

    const slide = (targets, props) =>
        scene.tweens.add({ targets, ...props, duration: SWITCH_MS, ease: 'Power2' });

    const { p1X, p2X } = fighterColumns(width, isPlayerRight);
    slide([els.p1Profile, els.p1Avatar, els.p1Hearts, els.p1Emoji, els.p1X], { x: p1X });
    slide([els.p2Profile, els.p2Avatar, els.p2Hearts, els.p2Emoji, els.p2X], { x: p2X });
    slide(els.aiIndicator, aiIndicatorAnchor(ui, isPlayerRight));

    // The hands always point at the rival
    els.p1Emoji.setFlipX(!isPlayerRight);
    els.p2Emoji.setFlipX(isPlayerRight);

    scene.choiceControls.move(isPlayerRight, width);
    scene.online?.onSwitchSides(width, isPlayerRight);
    slide(els.timeText1, { x: LAYOUT.getColumnX(width, true) });
    slide(els.timeText2, { x: LAYOUT.getColumnX(width, false) });

    ui.updateBarPositions(isPlayerRight, width);
}
