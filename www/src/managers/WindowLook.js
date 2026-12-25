import { view } from '../ui/components/SpaceParallax.js';
import { isMotionReduced } from './Motion.js';

/**
 * "The phone is a window to space": reads how the player holds the phone and tells the
 * space background where to look (view.targetX / view.targetY, from -1 to 1).
 *
 * - Phones: the tilt sensor (deviceorientation). The resting position slowly becomes the
 *   new center, so it works lying in bed or sitting up, and only the movement counts.
 * - No sensor (computer, some tablets): the mouse position, or the finger while it drags.
 * - iPhone: the system asks for permission the first time the player touches the screen.
 * - LESS MOTION: the view stays centered.
 */

/** Degrees of tilt that reach the edge of the view. */
export const TILT_RANGE_DEG = 15;
/** Time constant (ms) for the resting position to become the new center. */
export const REST_MS = 2500;
/** The pointer moves the view less than a full tilt (it is easy to move a mouse a lot). */
const POINTER_STRENGTH = 0.7;

const clamp1 = (v) => Math.max(-1, Math.min(1, v));

/** Difference between two angles in degrees, in (-180, 180]. */
export function angleDelta(angle, base) {
    let d = (angle - base) % 360;
    if (d > 180) d -= 360;
    if (d <= -180) d += 360;
    return d;
}

/**
 * View position (-1..1) for an angle compared with its resting center.
 * @param {number} angle degrees now
 * @param {number} rest resting degrees
 */
export function tiltToLook(angle, rest, range = TILT_RANGE_DEG) {
    return clamp1(angleDelta(angle, rest) / range);
}

/**
 * Moves the resting center toward the current angle (frame-rate independent).
 * @param {number} rest current center (degrees)
 * @param {number} angle degrees now
 * @param {number} dt ms since the last reading
 */
export function followRest(rest, angle, dt, tau = REST_MS) {
    return rest + angleDelta(angle, rest) * (1 - Math.exp(-dt / tau));
}

/**
 * View position (-1..1) for a pointer: the center of the screen looks straight ahead.
 * @param {number} x  @param {number} y  pointer position
 * @param {number} w  @param {number} h  screen size
 */
export function pointerToLook(x, y, w, h) {
    if (!w || !h) return { x: 0, y: 0 };
    return {
        x: clamp1(((x / w) * 2 - 1) * POINTER_STRENGTH),
        y: clamp1(((y / h) * 2 - 1) * POINTER_STRENGTH),
    };
}

let started = false;

/**
 * Starts listening (once for the whole game).
 * @param {Window} [win]
 */
export function startWindowLook(win = globalThis.window) {
    if (started || !win?.addEventListener) return;
    started = true;

    let hasTilt = false;
    /** @type {{ beta: number, gamma: number, time: number } | null} */
    let rest = null;

    const setTarget = (x, y) => {
        const reduced = isMotionReduced();
        view.targetX = reduced ? 0 : x;
        view.targetY = reduced ? 0 : y;
    };

    // Phone held in portrait: gamma = left/right tilt, beta = front/back tilt
    const onTilt = (/** @type {DeviceOrientationEvent} */ e) => {
        if (e.beta == null || e.gamma == null) return;
        hasTilt = true;
        const now = performance.now();
        if (!rest) rest = { beta: e.beta, gamma: e.gamma, time: now };
        const dt = Math.min(200, now - rest.time);
        rest.beta = followRest(rest.beta, e.beta, dt);
        rest.gamma = followRest(rest.gamma, e.gamma, dt);
        rest.time = now;
        // Tilt to the right: you see more of what is to the right. Top away: you look up.
        setTarget(tiltToLook(e.gamma, rest.gamma), -tiltToLook(e.beta, rest.beta));
    };

    // Listen right away (Android); adding the same listener again later does nothing
    const listenTilt = () => win.addEventListener('deviceorientation', onTilt);
    listenTilt();
    const Orientation = /** @type {any} */ (win).DeviceOrientationEvent;
    if (typeof Orientation?.requestPermission === 'function') {
        // iPhone (and recent Chromium): permission can only be asked after a touch
        const ask = () => {
            win.removeEventListener('pointerup', ask);
            Promise.resolve(Orientation.requestPermission())
                .then((answer) => answer === 'granted' && listenTilt())
                .catch(() => {});
        };
        win.addEventListener('pointerup', ask);
    }

    // Without a sensor: the mouse looks around; a finger only while it drags
    win.addEventListener('pointermove', (/** @type {PointerEvent} */ e) => {
        if (hasTilt) return;
        if (e.pointerType !== 'mouse' && !e.buttons) return;
        const look = pointerToLook(e.clientX, e.clientY, win.innerWidth, win.innerHeight);
        setTarget(look.x, look.y);
    });
    const recenter = (/** @type {PointerEvent} */ e) => {
        if (!hasTilt && e.pointerType !== 'mouse') setTarget(0, 0);
    };
    win.addEventListener('pointerup', recenter);
    win.addEventListener('pointercancel', recenter);
    win.document?.addEventListener('mouseleave', () => !hasTilt && setTarget(0, 0));
}

/** Menu screens that turn the ship when you open them (the match has its own jump). */
export const TURN_SCREENS = new Set([
    'MainMenuScene',
    'ProfileScene',
    'SettingsScene',
    'StatsScene',
    'RivalsScene',
    'VoiceSettingsScene',
    'OnlineLobbyScene',
    'GameOverScene',
    'LanguageScene',
]);

/**
 * Which way the ship turns when going from one screen to another:
 * 1 = right (going into a screen), -1 = left (back to the menu), 0 = no turn.
 * @param {string | null} from previous screen key
 * @param {string} to new screen key
 */
export function screenTurnDirection(from, to) {
    if (!from || from === to || !TURN_SCREENS.has(to)) return 0;
    return to === 'MainMenuScene' ? -1 : 1;
}
