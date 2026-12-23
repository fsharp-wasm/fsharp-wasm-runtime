/**
 * runtime/pointer.js — Pointer event bindings (mouse, touch, stylus).
 *
 * Provides a superset of mouse events: works with a mouse, touch screen,
 * and stylus without needing separate touch/mouse handlers.
 */

const listeners = new WeakMap();    // element → event → handler

/**
 * Attach a pointer event handler to an element.
 * @param {Element} el
 * @param {string} event    - One of: pointerdown, pointermove, pointerup,
 *                            pointercancel, pointerenter, pointerleave,
 *                            pointerover, pointerout
 * @param {function} cb     - (x: number, y: number, pointerId: number) => void
 */
export const onPointer = (el, event, cb) => {
    if (!el) return;
    const handler = (e) => {
        cb(e.clientX, e.clientY, e.pointerId);
    };
    el.addEventListener(event, handler);
    if (!listeners.has(el)) listeners.set(el, new Map());
    listeners.get(el).set(event, handler);
};

/** Remove a previously attached pointer handler. */
export const offPointer = (el, event) => {
    if (!el || !listeners.has(el)) return;
    const handler = listeners.get(el).get(event);
    if (handler) {
        el.removeEventListener(event, handler);
        listeners.get(el).delete(event);
    }
};
