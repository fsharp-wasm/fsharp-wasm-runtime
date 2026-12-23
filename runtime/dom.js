import { adoptHandlers } from "./events.js";

// The elements of the page are values of the module (`JsObj`, an externref): nothing here is looked up by a number, and what a module holds is collected when it lets go of it.  What is
// still a function of this file is what a program cannot name as a call of the host: an element made in the SVG namespace by its tag, a property whose name is data (`style[prop]`),
// a value that is `""` where the element has none, the options of `scrollIntoView` and `scrollBy`, and the merge of a rendered view into the page.

const SVG_NS = "http://www.w3.org/2000/svg";
/** The tags of SVG: such an element made by `createElement` is an unknown HTML element, which draws nothing, so it is created in the SVG namespace. */
const SVG_TAGS = new Set(["svg", "g", "path", "circle", "ellipse", "line", "polyline", "polygon", "rect", "defs", "use", "symbol", "clipPath", "linearGradient", "radialGradient", "stop", "text", "tspan"]);

export const createElement  = (tag)      => SVG_TAGS.has(tag) ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);
export const setStyle       = (el, prop, value) => { if (el) el.style[prop] = value; };
export const getValue       = (el)       => (el ? (el.value || "") : "");
export const scrollIntoView = (el)       => { if (el) el.scrollIntoView({ behavior: "smooth" }); };
/** Scroll the page by (dx, dy) CSS px at once, as a drag does that is near the edge of the window. */
export const scrollBy       = (dx, dy)   => { window.scrollBy({ left: dx, top: dy, behavior: "instant" }); };

// ─── Reconciliation ──────────────────────────────────────────────────────────

const isCheck = (el) => el.nodeName === "INPUT" && (el.type === "checkbox" || el.type === "radio");
const keyOf   = (n) => (n.nodeType === 1 ? n.getAttribute("data-key") : null);
const sameKind = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName;

const syncAttributes = (live, next) => {
    for (const { name } of [...live.attributes]) if (!next.hasAttribute(name)) live.removeAttribute(name);
    for (const { name, value } of next.attributes) if (live.getAttribute(name) !== value) live.setAttribute(name, value);
};

/** The live state of a form control is a property, not the attribute: what the user typed is not overwritten, only a
 *  value the view states (`value' …`) is applied, and only when it differs (so the caret stays where it is). */
const syncControl = (live, next) => {
    if (isCheck(next)) { if (live.checked !== next.checked) live.checked = next.checked; return; }
    if (!("value" in next) || !next.hasAttribute("value")) return;
    // the `value` property of a detached <textarea> is its (empty) text and that of a detached <select> is its first option:
    // what the view states is the `value` attribute
    const stated = next.nodeName === "TEXTAREA" || next.nodeName === "SELECT" ? next.getAttribute("value") : next.value;
    if (live.value !== stated) live.value = stated;
};

const morph = (live, next) => {
    if (live.nodeType !== 1) { if (live.data !== next.data) live.data = next.data; return; }
    syncAttributes(live, next);
    adoptHandlers(live, next);
    morphChildren(live, next);
    syncControl(live, next);    // after the children: a <select>'s value depends on its options
};

/**
 * Make the children of `live` equal to those of `next`, reusing the elements that are already there.
 * Children are matched by `data-key` when they have one, else by position and tag; a child that matches is updated in
 * place (so a focused input keeps focus, caret and selection), any other new child is adopted from `next`, and live
 * children nothing matched are removed.
 */
const morphChildren = (live, next) => {
    const keyed = new Map();
    for (const c of live.childNodes) { const k = keyOf(c); if (k !== null) keyed.set(k, c); }
    const kept = new Set();
    let prev = null;    // the child placed last: the next one belongs right after it
    // Re-inserting a node that is already in place would still detach it — and a detached input loses focus — so a
    // child is only moved when it is not where it belongs.
    const place = (node) => {
        const at = prev ? prev.nextSibling : live.firstChild;
        if (at !== node) live.insertBefore(node, at);
        prev = node;
        kept.add(node);
    };
    let cur = live.firstChild;    // the first live child that no earlier new child has taken (keyed ones only match by key)
    for (const n of [...next.childNodes]) {
        while (cur && (kept.has(cur) || keyOf(cur) !== null)) cur = cur.nextSibling;
        const k = keyOf(n);
        const match = k !== null ? (keyed.get(k) ?? null) : (cur && sameKind(cur, n) ? cur : null);
        if (match) {
            if (match === cur) cur = cur.nextSibling;
            place(match);
            morph(match, n);
        } else {
            place(n);
        }
    }
    for (const c of [...live.childNodes]) if (!kept.has(c)) live.removeChild(c);
};

/** Merge the view built under `next` into the children of `live`. */
export const morphChildrenOf = (live, next) => {
    if (!live || !next) return;
    morphChildren(live, next);
};
