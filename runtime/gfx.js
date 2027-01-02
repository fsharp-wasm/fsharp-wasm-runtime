/**
 * gfx.js — a single-canvas 2D drawing surface for fsharp-wasm-graphics.
 *
 * The F# side (FSharp.Graphics.Browser) walks a resolved Scene and calls these functions; nothing here keeps a scene.
 * Every argument is a number except `text`, `measure` (a string) and the result of `pendingKey` (a string); colours are
 * 0..255 channels, alpha 0..255.
 *
 * `mount(instance, canvasId)` is the other direction: it forwards pointer, wheel, key and size events to the exports of
 * the module (`onResize`, `onPointer`, `onWheel`, `onKey`, `frame`) and runs the frame loop.  A module that also exports `onText` is told what a person types
 * as text (the character, with the layout, Shift, Caps Lock, AltGr and accents applied; read it with `pendingKey`) and gets the other keys as keys.
 * A module that exports `onModifiers(mask)` is told which of Shift (1), Ctrl or Cmd (2), Alt (4) and the space bar (8) are held, whenever that changes and before the pointer,
 * wheel or key event that carries it: an editor needs it for Shift-click, Alt-drag and Ctrl-wheel, and a pointer event of the platform does not say it.  A module that exports
 * `onChord` is sent the chords of an editor (Ctrl or Cmd with A, C, D, E, G, K, M, O, S, V, X, Enter, 0, 1, 2, plus, minus; with Shift too) as keys named "Ctrl+C", "Ctrl+Shift+G", "Ctrl+Plus"
 * (read with `pendingKey`), and the browser's own right-click menu is left out of the way; every other chord stays the browser's.
 * A key is the module's by default (the browser's action for it is prevented), except the function keys and the media, volume and browser keys: F11 (fullscreen), F5 (reload), F12 (tools) stay the browser's for a module that answers nothing.  An `onKey` (and an `onWheel`) that returns a number says whether it took the event: 0 leaves it to the browser (Tab moves
 * the focus on, so the canvas is no keyboard trap; a game that has no use for Escape does not swallow it), anything else takes it.  A module that exports `onBlur` is told when the
 * canvas loses the focus (a game lets go of the keys that were held: the key up never comes).
 * A module that exports `onFinger` is told what points, a finger (1) or a mouse or pen (0), when that changes and before the pointer event of it (and at once, where the screen's own pointer is a finger): where a mouse selects by
 * dragging, a finger moves what it drags.
 * A module that exports `onReducedMotion` is told whether the person asked the system for less motion (1) or not (0): at once, and when they change it.
 * A canvas opens no on-screen keyboard.  A module that exports `keyboard` (with `onText`) is asked after a tap of a finger or a pen whether what now has the focus is typed into
 * (0 no, 1 text, 2 a number): then a field that the page does not show takes the focus, and what is typed there comes as `onText` and `onKey`; the canvas is moved up when the
 * keyboard would cover what was tapped (a hardware keyboard that types into that field still gets its Tab, Escape, arrows, shortcuts and chords as keys).  A module that exports `onLeave` is told when the page is hidden or closed, so that it can write
 * what it keeps (an autosave that waits for a quiet moment would lose the last one).
 */

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const BLEND = [
    "source-over", "multiply", "screen", "overlay", "darken", "lighten", "color-dodge", "color-burn",
    "hard-light", "soft-light", "difference", "exclusion",
];
const CAPS  = ["butt", "round", "square"];
const JOINS = ["miter", "round", "bevel"];
// the order of FSharp.Graphics.Core.CursorKind
const CURSORS = [
    "default", "pointer", "text", "move", "ns-resize", "ew-resize", "nwse-resize", "nesw-resize",
    "crosshair", "not-allowed", "grab", "grabbing",
];

let cv = null;
let cx = null;
let grad = null;
let key = "";
let ratio = 1;
// a shadow is drawn by filling the shape this far off the canvas and offsetting its shadow back (canvas shadows ignore the transform)
const OFF = 20000;

const css  = (r, g, b, a) => `rgba(${r},${g},${b},${a / 255})`;
export const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';
// `weight` carries the face beside the CSS weight, so that a face needs no import of its own: +1000 italic, +2000 monospace (`Face` of FSharp.Graphics)
export const fontOf = (size, weight) => `${weight % 2000 >= 1000 ? "italic " : ""}${weight % 1000} ${size}px ${weight >= 2000 ? MONO : FONT}`;

export const init = (id) => {
    cv = document.getElementById(id);
    cx = cv.getContext("2d");
};
/**
 * For a host that draws the canvas itself (gfx-gpu.js): take the canvas for the parts that are not drawing (the cursor, `announce`, `mount`) and measure text on a context
 * of its own, so that the canvas stays free for another kind of context.
 */
export const attach = (id) => {
    cv = document.getElementById(id);
    cx = new OffscreenCanvas(1, 1).getContext("2d");
};

/** Start a frame: size the backing store for the device pixel ratio, reset the state, clear. */
export const begin = (w, h, r) => {
    ratio = r;
    const bw = Math.max(1, Math.round(w * ratio));
    const bh = Math.max(1, Math.round(h * ratio));
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
    cx.setTransform(ratio, 0, 0, ratio, 0, 0);
    cx.globalAlpha = 1;
    cx.globalCompositeOperation = "source-over";
    cx.filter = "none";
    cx.shadowColor = "transparent";
    cx.clearRect(0, 0, w, h);
};

/**
 * Redraw only a part of the canvas: clip to it and clear it, then the commands that touch it are drawn, and `regionEnd` gives the clip back.  The rectangle (in CSS px) is
 * widened to whole device pixels, so that its edges are not blended with what is outside and the pixels inside come out as in a frame that is drawn whole.
 */
export const region = (x, y, w, h) => {
    const x0 = Math.floor(x * ratio), y0 = Math.floor(y * ratio);
    const x1 = Math.ceil((x + w) * ratio), y1 = Math.ceil((y + h) * ratio);
    cx.save();
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.beginPath();
    cx.rect(x0, y0, x1 - x0, y1 - y0);
    cx.clip();
    cx.clearRect(x0, y0, x1 - x0, y1 - y0);
    cx.setTransform(ratio, 0, 0, ratio, 0, 0);
};
export const regionEnd = () => cx.restore();
/** 1 when the page asks for every frame to be drawn whole (`?fullframes`): to compare the pictures of the two ways in a test. */
export const fullFrames = () => (new URLSearchParams(location.search).has("fullframes") ? 1 : 0);

export const save      = () => cx.save();
export const restore   = () => cx.restore();
export const transform = (a, b, c, d, e, f) => cx.transform(a, b, c, d, e, f);
/** Inside a save(): what a layer asks of every draw in it — alpha (multiplied), blend mode, blur (a sigma in px). */
export const layer = (a, m, blurPx) => {
    cx.globalAlpha *= a;
    cx.globalCompositeOperation = BLEND[m] ?? "source-over";
    if (blurPx > 0) cx.filter = `blur(${blurPx * ratio}px)`;
};
// A colour matrix is collected value by value (20 of them: rows R, G, B, A with the offset last, offsets in 0..1 — the
// convention of SVG's feColorMatrix) and then applies to everything the current layer draws.  The canvas filter refers to an
// SVG filter by url(#id): one hidden <filter> per distinct matrix, created on first use, computed in sRGB like the other hosts.
const SVG_NS = "http://www.w3.org/2000/svg";
const matrixFilters = new Map();
let matrix = [];
export const matrixBegin = () => { matrix = []; };
export const matrixValue = (v) => { matrix.push(v); };
export const matrixUse = () => {
    const values = matrix.join(" ");
    let id = matrixFilters.get(values);
    if (!id) {
        id = `gfx-matrix-${matrixFilters.size}`;
        const svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("width", "0");
        svg.setAttribute("height", "0");
        svg.setAttribute("aria-hidden", "true");
        svg.style.position = "absolute";
        svg.innerHTML = `<filter id="${id}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${values}"/></filter>`;
        document.body.appendChild(svg);
        matrixFilters.set(values, id);
    }
    cx.filter = `${cx.filter === "none" ? "" : cx.filter + " "}url(#${id})`;
};
export const clip      = (x, y, w, h) => { cx.beginPath(); cx.rect(x, y, w, h); cx.clip(); };
export const clipPath  = () => cx.clip();

export const pathBegin = () => cx.beginPath();
export const roundRect = (x, y, w, h, tl, tr, br, bl) => cx.roundRect(x, y, w, h, [tl, tr, br, bl]);
export const ellipse   = (x, y, rx, ry) => { cx.moveTo(x + rx, y); cx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); };
export const moveTo    = (x, y) => cx.moveTo(x, y);
export const lineTo    = (x, y) => cx.lineTo(x, y);
export const closePath = () => cx.closePath();

export const solid      = (r, g, b, a) => { cx.fillStyle = css(r, g, b, a); };
export const gradLinear = (x0, y0, x1, y1) => { grad = cx.createLinearGradient(x0, y0, x1, y1); };
export const gradRadial = (x, y, r) => { grad = cx.createRadialGradient(x, y, 0, x, y, Math.max(r, 0.0001)); };
export const gradStop   = (o, r, g, b, a) => { grad.addColorStop(Math.min(1, Math.max(0, o)), css(r, g, b, a)); };
export const gradUse    = () => { cx.fillStyle = grad; };

/** Begin a shadow-only draw: what is filled next is moved off the canvas, its blurred shadow lands in place. */
export const shadowBegin = (ox, oy, blurPx, r, g, b, a) => {
    cx.save();
    cx.shadowColor = css(r, g, b, a);
    cx.shadowBlur = blurPx * ratio;
    cx.shadowOffsetX = ox * ratio + OFF;
    cx.shadowOffsetY = oy * ratio;
    cx.translate(-OFF / ratio, 0);
};
export const shadowEnd = () => cx.restore();

export const fill        = () => cx.fill();
export const fillEvenOdd = () => cx.fill("evenodd");
export const strokeStyle = (r, g, b, a, width, cap, join, miter) => {
    cx.strokeStyle = css(r, g, b, a); cx.lineWidth = width; cx.lineCap = CAPS[cap] ?? "butt"; cx.lineJoin = JOINS[join] ?? "miter";
    cx.miterLimit = miter > 0 ? miter : 4;
};
export const stroke = () => cx.stroke();

/** One run of text with its baseline origin at (x, y). */
export const text = (s, x, y, size, weight, r, g, b, a) => {
    cx.font = fontOf(size, weight); cx.fillStyle = css(r, g, b, a); cx.textBaseline = "alphabetic"; cx.fillText(s, x, y);
};
/** Advance width of a string; the F# text engine builds layouts from the advance of each character. */
export const measure = (s, size, weight) => { cx.font = fontOf(size, weight); return cx.measureText(s).width; };

/** A clock with fractions of a millisecond (`performance.now()`): what a module needs to measure what a message or a build costs. */
export const now = () => performance.now();

// Pictures by address: loaded once, drawn when they are there.  `imagesArrived` counts the loads that ended, so that a host draws again.
const images = new Map();
let arrived = 0;
const picture = (src) => {
    let img = images.get(src);
    if (!img) {
        img = new Image();
        img.onload = img.onerror = () => { arrived++; };
        // a picture of another origin is shown, never read back: no credentials and no referrer go with the request
        img.referrerPolicy = "no-referrer";
        img.src = src;
        images.set(src, img);
    }
    return img;
};
export const imageWidth    = (src) => picture(src).naturalWidth;
export const imageHeight   = (src) => picture(src).naturalHeight;
export const imagesArrived = () => arrived;
export const image = (src, x, y, w, h, alpha) => {
    const img = picture(src);
    if (!img.complete || !img.naturalWidth) return;
    const before = cx.globalAlpha;
    cx.globalAlpha = before * alpha;
    cx.drawImage(img, x, y, w, h);
    cx.globalAlpha = before;
};

export const cursor     = (k) => { cv.style.cursor = CURSORS[k] ?? "default"; };
/**
 * Tell the page something that is not drawing: a `gfx` event on the canvas, `detail = { kind, a, b }`.  A module can send
 * strings out but not receive them, so this is how it names its parts (the scenes of a gallery, the selected one).
 * Listen before the module starts: `canvas.addEventListener("gfx", (e) => …)`.
 */
export const announce = (kind, a, b) => cv.dispatchEvent(new CustomEvent("gfx", { detail: { kind, a, b } }));
/** The key of the key event being delivered (F# cannot receive a string through an export, so it asks for it). */
export const pendingKey = () => key;

/** Wire a canvas to the exports of a graphics module and start the frame loop. Returns a function that stops it. */
/** How far a finger may move and still have tapped. */
const TAP = 10;

/** The field that the on-screen keyboard types into, for a canvas.  `text` and `press` are told what was typed and which keys; `keys(kind, e)` takes the key events of a hardware keyboard. */
function softKeyboard(canvas, text, press, keys) {
    const field = document.createElement("input");
    field.setAttribute("aria-hidden", "true");
    Object.assign(field, { autocomplete: "off", spellcheck: false, tabIndex: -1 });
    // 16px: a smaller field makes a phone zoom into it
    field.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0;pointer-events:none";
    canvas.after(field);

    // The field holds one space, so that there is something to take back: a phone says nothing about Backspace in an empty field.  What changed is what is told, so that
    // a word that is still being composed, and one that the keyboard corrects, arrive as they stand.
    let shown = [" "];
    const rest = () => { field.value = " "; shown = [" "]; };
    field.addEventListener("input", () => {
        const now = [...field.value];
        let same = 0;
        while (same < shown.length && same < now.length && now[same] === shown[same]) same++;
        for (let i = same; i < shown.length; i++) press("Backspace");
        if (now.length > same) text(now.slice(same).join(""));
        shown = now;
        if (!now.length) rest();
    });
    field.addEventListener("keydown", (e) => { if (e.key === "Enter") { press("Enter"); rest(); e.preventDefault(); } else keys(0, e); });
    field.addEventListener("keyup", (e) => keys(1, e));

    // keep what was tapped above the keyboard, which covers the page and does not resize it
    let tapped = 0;
    let lifted = 0;
    const lift = () => {
        const view = window.visualViewport;
        const over = view && document.activeElement === field ? Math.max(0, tapped + 96 - (view.offsetTop + view.height)) : 0;
        if (over !== lifted) { lifted = over; canvas.style.transform = over ? `translateY(${-over}px)` : ""; }
    };
    window.visualViewport?.addEventListener("resize", lift);
    field.addEventListener("blur", () => { tapped = 0; lift(); });

    return {
        field,
        active: () => document.activeElement === field,
        open(mode, x, y) {
            field.inputMode = mode === 2 ? "decimal" : "text";
            // where the tap was, before the canvas was moved
            tapped = y + lifted;
            field.style.left = `${x}px`;
            field.style.top = `${y}px`;
            rest();
            field.focus({ preventScroll: true });
            lift();
        },
        close() { if (document.activeElement === field) canvas.focus({ preventScroll: true }); },
        remove() { window.visualViewport?.removeEventListener("resize", lift); field.remove(); },
    };
}

export function mount(instance, canvasId) {
    const ex = instance.exports;
    const canvas = document.getElementById(canvasId);
    canvas.tabIndex = 0;
    const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

    const resize = () => {
        const r = canvas.getBoundingClientRect();
        ex.onResize(r.width, r.height, window.devicePixelRatio || 1);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const typing = ex.keyboard && ex.onText
        ? softKeyboard(canvas, (t) => { key = t; ex.onText(); }, (k) => { key = k; ex.onKey(0); }, (kind, e) => fromField(kind, e))
        : null;
    let down = [0, 0];
    let finger;
    const pointing = (e) => {
        if (!ex.onFinger) return;
        const f = e.pointerType === "touch" ? 1 : 0;
        if (f !== finger) { finger = f; ex.onFinger(f); }
    };
    // a phone or a tablet is said so before anything is drawn for it, so that what is shown does not change under the first touch
    if (matchMedia("(pointer: coarse)").matches) pointing({ pointerType: "touch" });
    const calm = ex.onReducedMotion && matchMedia("(prefers-reduced-motion: reduce)");
    const calmly = () => ex.onReducedMotion(calm.matches ? 1 : 0);
    if (calm) { calm.addEventListener("change", calmly); calmly(); }

    // kind: 0 down, 1 up, 2 move, 3 leave
    canvas.addEventListener("pointerdown", (e) => {
        // while the on-screen keyboard is open the focus stays where it types, or it would close and open with every tap
        if (typing?.active()) e.preventDefault(); else canvas.focus({ preventScroll: true });   // a scroll here would move the canvas under the pointer
        canvas.setPointerCapture(e.pointerId);
        down = [e.clientX, e.clientY];
        pointing(e); sync(e); const [x, y] = pos(e); ex.onPointer(0, x, y, e.button);
    });
    canvas.addEventListener("pointerup", (e) => {
        sync(e); const [x, y] = pos(e); ex.onPointer(1, x, y, e.button);
        // here, inside the gesture: a browser opens the keyboard for nothing later
        if (!typing || e.pointerType === "mouse" || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > TAP) return;
        const mode = ex.keyboard();
        if (mode) typing.open(mode, e.clientX, e.clientY); else typing.close();
    });
    canvas.addEventListener("pointermove", (e) => { pointing(e); sync(e); const [x, y] = pos(e); ex.onPointer(2, x, y, e.button); });
    canvas.addEventListener("pointerleave", (e) => { const [x, y] = pos(e); ex.onPointer(3, x, y, e.button); });
    // The module is told the wheel in notches, as the desktop hosts tell it (positive Y is up, positive X is right): a browser says pixels (about 100 to a notch), or lines (3 to
    // a notch), or pages, and its positive Y is down.  Raw pixels made a widget scroll by thousands of pixels a notch, and the wrong way.
    // An `onWheel` that returns 0 leaves the wheel to the page (a game has no use for it, and the page scrolls past it); one that returns nothing takes it, as it always did.
    canvas.addEventListener("wheel", (e) => {
        sync(e);
        const notch = e.deltaMode === 1 ? 3 : e.deltaMode === 2 ? 0.1 : 100;
        if (ex.onWheel(e.deltaX / notch, -e.deltaY / notch) !== 0) e.preventDefault();
    }, { passive: false });

    // The modifier keys, for a module that wants them (see the header): the state is read off every event that has it, and sent when it differs from the last one told.
    let mods = 0;
    let space = false;
    const sync = (e) => {
        if (!ex.onModifiers) return;
        const m = (e.shiftKey ? 1 : 0) | (e.ctrlKey || e.metaKey ? 2 : 0) | (e.altKey ? 4 : 0) | (space ? 8 : 0);
        if (m !== mods) { mods = m; ex.onModifiers(m); }
    };
    // A module that keeps what a person made (`onLeave`) is told when the page is hidden or closed: the last moment that it can still write.
    if (ex.onLeave) {
        addEventListener("pagehide", () => ex.onLeave());
        document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") ex.onLeave(); });
    }
    canvas.addEventListener("blur", (e) => { if (typing && e.relatedTarget === typing.field) return; space = false; ex.onBlur?.(); if (mods) { mods = 0; ex.onModifiers?.(0); } });
    // after a finger a browser makes up a mouse press, which would take the focus back from where the keyboard types
    if (typing) canvas.addEventListener("mousedown", (e) => { if (typing.active()) e.preventDefault(); });
    // A middle button is a pan, and the browser's own scrolling by it, and its menu on the right button, stay out of an editor's way.
    canvas.addEventListener("mousedown", (e) => { if (e.button === 1 && ex.onModifiers) e.preventDefault(); });
    canvas.addEventListener("contextmenu", (e) => { if (ex.onChord) e.preventDefault(); });

    // The editing shortcuts a module can own, under the toolkit's key names: Ctrl/Cmd+Z is "Undo", Ctrl/Cmd+Y and Ctrl/Cmd+Shift+Z are "Redo" (a key down only).  Every other chord
    // with Ctrl, Cmd or Alt is the browser's and is left alone.
    const shortcut = (e) => {
        if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
        const k = e.key.toLowerCase();
        return k === "z" ? (e.shiftKey ? "Redo" : "Undo") : k === "y" ? "Redo" : null;
    };
    // The chords of an editor, for a module that exports `onChord`: Ctrl or Cmd with a letter of the list, a digit of the zoom, plus or minus, and the keys that move a caret or take a word
    // away (Ctrl+Left, Ctrl+Backspace ...), under the toolkit's names for them.
    const caretKeys = { enter: "Enter", arrowleft: "Left", arrowright: "Right", home: "Home", end: "End", backspace: "Backspace", delete: "Delete" };
    const chord = (e) => {
        if (!ex.onChord || !(e.ctrlKey || e.metaKey) || e.altKey) return null;
        const k = e.key.toLowerCase();
        const name = k.length === 1 && "acdegkmosvx".includes(k) ? k.toUpperCase() : "012".includes(k) && k.length === 1 ? k : k === "+" || k === "=" ? "Plus" : k === "-" ? "Minus" : (caretKeys[k] ?? null);
        return name && `Ctrl+${e.shiftKey ? "Shift+" : ""}${name}`;
    };
    // Text is what a person typed, as the platform made it: the layout, Shift, Caps Lock, an accent or a dead key are applied in `e.key`, which is then one character ("H", "@", "ß", "é").
    // AltGr (Ctrl+Alt on Windows, which says so in AltGraph) and Option (macOS, with Alt alone) make characters too: on a German keyboard @ { } [ ] \\ | ~ and the euro sign.  Every other chord
    // with Ctrl, Cmd or Alt is a shortcut, and the browser's: Alt+F is not an "f".  The space is a key (it presses a button), and the module takes it as the key it was.
    const isText = (e) => {
        if ([...e.key].length !== 1 || e.key === " " || e.metaKey) return false;
        if (e.ctrlKey && e.altKey) return e.getModifierState("AltGraph");
        if (e.ctrlKey) return false;
        if (e.altKey) return !/[A-Za-z0-9]/.test(e.key);
        return true;
    };
    // The keys of the browser and of the system: F11 is its fullscreen, F5 its reload, F12 its tools, F1 its help; the media, volume and browser keys are the system's.  A module that answers nothing
    // is told them but does not take them; one that answers 1 for a function key takes it (a game that owns F5, an editor that owns F2).
    const browserKey = (e) => /^F([1-9]|1[0-9]|2[0-4])$/.test(e.key) || /^(Audio|Media|Browser|Launch|Volume)/.test(e.key) || e.key === "ContextMenu" || e.key === "PrintScreen";
    // kind: 0 down, 1 up.  A module that exports `onText` is sent the characters as text (a key down only, nothing on the way up) and the other keys as keys; one that does not,
    // gets every key as a key, as it always did.
    const onKey = (kind) => (e) => {
        if (e.code === "Space") space = kind === 0;
        sync(e);
        const name = shortcut(e);
        if (name) { if (kind === 0) { key = name; ex.onKey(0); e.preventDefault(); } return; }
        const c = chord(e);
        if (c) { if (kind === 0) { key = c; ex.onChord(); e.preventDefault(); } return; }
        if (ex.onText && isText(e)) { if (kind === 0) { key = e.key; ex.onText(); e.preventDefault(); } return; }
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        key = e.key;
        // a module that answers with a number says whether the key was its own; one that answers nothing takes every key, as it always did, except the keys that belong to the browser and the system
        const took = ex.onKey(kind);
        if (took === undefined ? !browserKey(e) : took !== 0) e.preventDefault();
    };
    canvas.addEventListener("keydown", onKey(0));
    canvas.addEventListener("keyup", onKey(1));
    // A hardware keyboard on a touch device (a tablet with a cover, a phone with a Bluetooth keyboard) types into the field of the on-screen keyboard while it has the focus: what is not typed
    // text (Tab, Escape, the arrows, shortcuts and chords) goes the way it goes from the canvas.  The text, Backspace and the space bar reach the module through the field's own `input` event,
    // composed and corrected as the platform made them, and Enter is told by the field.
    const fromField = (kind, e) => {
        const plain = !(e.ctrlKey || e.metaKey);
        if (e.isComposing || e.key === "Enter" || e.key === "Process" || e.key === "Unidentified" || (plain && (e.key === "Backspace" || e.key === " ")) || isText(e)) return;
        onKey(kind)(e);
        // the field holds one space and its caret stays at the end of it, or the next character would be told in the wrong place
        if (!e.defaultPrevented && /^(Arrow|Home$|End$|Delete$|Page)/.test(e.key)) e.preventDefault();
    };

    // the loop runs only while the canvas is on screen (a page may embed several of them, or scroll one out of view)
    let raf = 0;
    const loop = (t) => { ex.frame(t); raf = requestAnimationFrame(loop); };
    const io = new IntersectionObserver(([e]) => {
        if (e.isIntersecting && !raf) raf = requestAnimationFrame(loop);
        else if (!e.isIntersecting) { cancelAnimationFrame(raf); raf = 0; }
    });
    io.observe(canvas);
    return () => { cancelAnimationFrame(raf); raf = 0; io.disconnect(); ro.disconnect(); typing?.remove(); calm?.removeEventListener("change", calmly); };
}
