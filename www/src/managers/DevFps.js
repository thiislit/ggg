/**
 * Developer FPS meter: only with ?dev in the address (never for players).
 * Shows the real frame rate and which scenes are being drawn, to check performance
 * on modest phones (e.g. that screens with their own space hide what they cover).
 */

/** Text of the meter: "60 FPS · MainMenuScene, BackgroundScene". */
export function fpsLabel(fps, drawnScenes) {
    return `${Math.round(fps)} FPS · ${drawnScenes.join(', ')}`;
}

/** Scenes drawn this frame (running or paused, and visible), top first. */
export function drawnSceneKeys(game) {
    return game.scene.scenes
        .filter((s) => s.sys.settings.visible && (s.sys.isActive() || s.sys.isPaused()))
        .map((s) => s.sys.settings.key)
        .reverse();
}

/**
 * @param {Phaser.Game} game
 * @param {Window} [win]
 * @returns {HTMLElement | null} the meter, or null without ?dev
 */
export function startFpsMeter(game, win = window) {
    if (!new URLSearchParams(win.location.search).has('dev')) return null;
    const meter = win.document.createElement('div');
    Object.assign(meter.style, {
        position: 'fixed',
        left: '4px',
        bottom: '4px',
        zIndex: '9999',
        padding: '2px 6px',
        font: '11px monospace',
        color: '#33ff66',
        background: 'rgba(0, 0, 0, 0.7)',
        pointerEvents: 'none',
    });
    win.document.body.appendChild(meter);
    win.setInterval(() => {
        meter.textContent = fpsLabel(game.loop.actualFps, drawnSceneKeys(game));
    }, 500);
    return meter;
}
