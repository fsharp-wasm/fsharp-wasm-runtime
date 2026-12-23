/// Browser.Pointer — Pointer event bindings (mouse, touch, stylus).
///
/// Pointer events unify mouse/touch/pen input in a single event model.
/// Use these instead of separate mouse and touch handlers.
module Browser.Pointer

open Fable.Core
open Browser.Dom

[<Import("onPointer",             "runtime/pointer.js")>]
let jsOnPointer (el: JsObj) (event: string) (cb: float -> float -> int -> unit) : unit = nativeOnly

[<Import("offPointer",            "runtime/pointer.js")>]
let jsOffPointer (el: JsObj) (event: string) : unit = nativeOnly

[<Import(".setPointerCapture", "global")>]
let jsSetPointerCapture (el: JsObj) (pointerId: int) : unit = nativeOnly

[<Import(".releasePointerCapture", "global")>]
let jsReleasePointerCapture (el: JsObj) (pointerId: int) : unit = nativeOnly

/// Payload delivered to every pointer callback.
type PointerArgs = { X: float; Y: float; PointerId: int }

let private mkCb (f: PointerArgs -> unit) =
    fun x y pid -> f { X = x; Y = y; PointerId = pid }

// ─── Attach helpers ───────────────────────────────────────────────────────────

let onPointerDown   (El el) f = jsOnPointer el "pointerdown"   (mkCb f)
let onPointerMove   (El el) f = jsOnPointer el "pointermove"   (mkCb f)
let onPointerUp     (El el) f = jsOnPointer el "pointerup"     (mkCb f)
let onPointerCancel (El el) f = jsOnPointer el "pointercancel" (mkCb f)
let onPointerEnter  (El el) f = jsOnPointer el "pointerenter"  (mkCb f)
let onPointerLeave  (El el) f = jsOnPointer el "pointerleave"  (mkCb f)

// ─── Detach ───────────────────────────────────────────────────────────────────

let offPointerDown   (El el) = jsOffPointer el "pointerdown"
let offPointerMove   (El el) = jsOffPointer el "pointermove"
let offPointerUp     (El el) = jsOffPointer el "pointerup"
let offPointerCancel (El el) = jsOffPointer el "pointercancel"

// ─── Pointer capture ──────────────────────────────────────────────────────────

/// Capture all pointer events for the given pointer ID, even outside the element.
let setCapture   (El el) pointerId = jsSetPointerCapture el pointerId
let releaseCapture (El el) pointerId = jsReleasePointerCapture el pointerId
