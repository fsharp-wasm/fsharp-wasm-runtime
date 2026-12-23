module Browser.Events

open Fable.Core
open Browser.Dom

[<Import("on",       "runtime/events.js")>]
let jsOn (el: JsObj) (event: string) (cb: unit -> unit) : unit = nativeOnly

[<Import("off",      "runtime/events.js")>]
let jsOff (el: JsObj) (event: string) : unit = nativeOnly

[<Import("onInput",  "runtime/events.js")>]
let jsOnInput (el: JsObj) (cb: string -> unit) : unit = nativeOnly

[<Import("onChange",  "runtime/events.js")>]
let jsOnChange (el: JsObj) (cb: string -> unit) : unit = nativeOnly

[<Import("onPointerDown",   "runtime/events.js")>]
let jsOnPointerDown (el: JsObj) (cb: float -> float -> unit) : unit = nativeOnly

[<Import("onPointerMove",   "runtime/events.js")>]
let jsOnPointerMove (el: JsObj) (cb: float -> float -> unit) : unit = nativeOnly

[<Import("onPointerUp",     "runtime/events.js")>]
let jsOnPointerUp (el: JsObj) (cb: float -> float -> unit) : unit = nativeOnly

[<Import("onPointerCancel", "runtime/events.js")>]
let jsOnPointerCancel (el: JsObj) (cb: unit -> unit) : unit = nativeOnly

[<Import("onKeyDown",       "runtime/events.js")>]
let jsOnKeyDown (el: JsObj) (cb: string -> unit) : unit = nativeOnly

[<Import("onFrameMessage",  "runtime/events.js")>]
let jsOnFrameMessage (selector: string) (cb: string -> unit) : unit = nativeOnly

[<Import("postToFrame",     "runtime/events.js")>]
let jsPostToFrame (selector: string) (json: string) : unit = nativeOnly

[<Import("swallowClick",    "runtime/events.js")>]
let jsSwallowClick () : unit = nativeOnly

[<Import("measureSlots",    "runtime/events.js")>]
let jsMeasureSlots (cb: float -> float -> float -> float -> float -> float -> unit) : unit = nativeOnly

// ─── Click / Focus / Blur ────────────────────────────────────────────────────

let onClick    (el: Element) (f: unit -> unit)   = jsOn el.Value "click"    f
let onDblClick (el: Element) (f: unit -> unit)   = jsOn el.Value "dblclick" f
let onFocus    (el: Element) (f: unit -> unit)   = jsOn el.Value "focus"    f
let onBlur     (el: Element) (f: unit -> unit)   = jsOn el.Value "blur"     f
let onSubmit   (el: Element) (f: unit -> unit)   = jsOn el.Value "submit"   f

// ─── Input / Change ──────────────────────────────────────────────────────────

let onInput  (el: Element) (f: string -> unit) = jsOnInput el.Value f
let onChange (el: Element) (f: string -> unit) = jsOnChange el.Value f

// ─── Keyboard ────────────────────────────────────────────────────────────────

let onKeyDown  (el: Element) (f: unit -> unit) = jsOn el.Value "keydown"  f
let onKeyUp    (el: Element) (f: unit -> unit) = jsOn el.Value "keyup"    f
let onKeyPress (el: Element) (f: unit -> unit) = jsOn el.Value "keypress" f

// ─── Mouse ───────────────────────────────────────────────────────────────────

let onMouseDown  (el: Element) (f: unit -> unit) = jsOn el.Value "mousedown"  f
let onMouseUp    (el: Element) (f: unit -> unit) = jsOn el.Value "mouseup"    f
let onMouseMove  (el: Element) (f: unit -> unit) = jsOn el.Value "mousemove"  f
let onMouseOver  (el: Element) (f: unit -> unit) = jsOn el.Value "mouseover"  f
let onMouseOut   (el: Element) (f: unit -> unit) = jsOn el.Value "mouseout"   f
let onMouseEnter (el: Element) (f: unit -> unit) = jsOn el.Value "mouseenter" f
let onMouseLeave (el: Element) (f: unit -> unit) = jsOn el.Value "mouseleave" f

// ─── Scroll / Resize ─────────────────────────────────────────────────────────

let onScroll (el: Element) (f: unit -> unit) = jsOn el.Value "scroll" f
let onResize (el: Element) (f: unit -> unit) = jsOn el.Value "resize" f

// ─── Context menu / Drag ─────────────────────────────────────────────────────

let onContextMenu  (el: Element) (f: unit -> unit) = jsOn el.Value "contextmenu" f
let onDragStart    (el: Element) (f: unit -> unit) = jsOn el.Value "dragstart"   f
let onDragEnd      (el: Element) (f: unit -> unit) = jsOn el.Value "dragend"     f
let onDrop         (el: Element) (f: unit -> unit) = jsOn el.Value "drop"        f

// ─── Detach ───────────────────────────────────────────────────────────────────

let off (el: Element) event = jsOff el.Value event

// ─── Dragging ────────────────────────────────────────────────

/// A press on the element, with the pointer captured: the moves and the release come to the element wherever the pointer goes.  (x, y) in viewport pixels.
let onPointerDown   (el: Element) (f: float -> float -> unit) = jsOnPointerDown el.Value f
let onPointerMove   (el: Element) (f: float -> float -> unit) = jsOnPointerMove el.Value f
let onPointerUp     (el: Element) (f: float -> float -> unit) = jsOnPointerUp el.Value f
let onPointerCancel (el: Element) (f: unit -> unit)           = jsOnPointerCancel el.Value f
/// A key press on the element, with the key (`"Escape"`, `"ArrowDown"`, `"a"`); `onKeyDown` above says only that one happened.
let onKeyDownWith   (el: Element) (f: string -> unit)         = jsOnKeyDown el.Value f

/// Call it when the page knows a pointer sequence was a drag, from the release handler or, when Escape ends the drag, while the pointer is still down: the click that the
/// browser sends to the pressed element after a drag is not a click, and the next one is swallowed (it ends at that click, or at the next press or key).
let swallowClick () : unit = jsSwallowClick ()

/// What the iframe that `selector` finds says (`parent.postMessage` in the frame), as JSON text.  A preview in a sandboxed frame (`sandbox="allow-scripts"`) cannot touch the
/// page: this is how the two talk.  The frame is looked up at each message, and the messages of other windows are not heard.
let onFrameMessage (selector: string) (f: string -> unit) : unit = jsOnFrameMessage selector f

/// Say something to the iframe that `selector` finds, as JSON text (nothing happens when there is none).
let postToFrame (selector: string) (json: string) : unit = jsPostToFrame selector json

/// The places a drag can drop, measured now: every element with a `data-slot` number, as (slot, x, y, width, height, nests), in document order.
let measureSlots () : (int * float * float * float * float * bool) list =
    let found = ResizeArray<int * float * float * float * float * bool>()
    jsMeasureSlots (fun id x y w h nests -> found.Add((int id, x, y, w, h, nests > 0.5)))
    List.ofSeq found
