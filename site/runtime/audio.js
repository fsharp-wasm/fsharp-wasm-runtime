/**
 * runtime/audio.js — synthesised sound for games and alerts: one oscillator with a pitch that glides and an envelope that rises fast and dies away.
 *
 * A browser keeps a page silent until the person has done something on it, so the context is made and resumed by the first pointer press, key press or touch (`unlock`; a game
 * does not call it) and a tone asked before that is counted and dropped.  At most MAX_VOICES tones sound at once, so that a flurry of events (a brick breaking a dozen others) does not
 * pile up into noise; the ones that do not fit are dropped, not queued.  `stats` is what a page's tests read: how many tones were asked for, how many sounded.
 */
const MAX_VOICES = 16;
const WAVES = ["sine", "triangle", "square", "sawtooth"];
const AC = globalThis.AudioContext || globalThis.webkitAudioContext;

let ctx = null;
let out = null;
let muted = false;
let active = 0;
let asked = 0;
let sounded = 0;

/** Make the context and resume it (inside a gesture, which is the only place a browser lets it start).  True when sound can be played. */
export const unlock = () => {
    if (!AC) return false;
    if (!ctx) {
        ctx = new AC();
        out = ctx.createGain();
        out.connect(ctx.destination);
    }
    if (ctx.state === "suspended") void ctx.resume();
    return true;
};

if (typeof addEventListener === "function") {
    const first = () => {
        if (unlock()) for (const t of ["pointerdown", "keydown", "touchend"]) removeEventListener(t, first, true);
    };
    for (const t of ["pointerdown", "keydown", "touchend"]) addEventListener(t, first, true);
}

/**
 * A tone: `wave` 0 sine, 1 triangle, 2 square, 3 sawtooth; the pitch glides from `from` to `to` (Hz) over `seconds`; `gain` is the peak (0..1, a game keeps it near 0.07).
 */
export const tone = (wave, from, to, seconds, gain) => {
    asked++;
    if (muted || !ctx || ctx.state !== "running" || active >= MAX_VOICES) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = WAVES[wave] ?? "sine";
    osc.frequency.setValueAtTime(Math.max(from, 1), now);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), now + seconds);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(Math.max(gain, 0.0002), now + Math.min(0.012, seconds / 2));
    env.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(env);
    env.connect(out);
    active++;
    sounded++;
    osc.onended = () => { active--; env.disconnect(); };
    osc.start(now);
    osc.stop(now + seconds + 0.02);
};

/** Silence everything that is asked from now on (a tone that is sounding finishes). */
export const mute = (on) => { muted = on !== 0 && on !== false; };

/** How many tones were asked for, how many sounded, and 1 when the context is running. */
export const stats = () => ({ asked, sounded, running: ctx && ctx.state === "running" ? 1 : 0, muted: muted ? 1 : 0, active });
export const askedCount = () => asked;
export const soundedCount = () => sounded;
