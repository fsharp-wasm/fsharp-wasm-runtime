module Browser.Canvas

open Fable.Core
open Browser.Core
open Browser.Dom

// A canvas context is a value of the host (`JsObj`) that the program holds as it is: every function below is a method or a property of it that the module names itself (the module "global", see
// runtime/global.js), so there is no JavaScript for it and no table of handles: a gradient is collected when nothing refers to it.  What is still glue: the element of a canvas, which the DOM
// holds as a handle (runtime/core.js `get`), and the dash pattern, an array.

[<Import("get", "runtime/core.js")>]
let jsElementOf (h: Handle) : JsObj = nativeOnly
[<Import(".getContext", "global")>]
let jsGetContext (canvas: JsObj) (kind: string) : JsObj = nativeOnly
[<Import(".fillRect", "global")>]
let jsFillRect (ctx: JsObj) (x: float) (y: float) (w: float) (h: float) : unit = nativeOnly
[<Import(".strokeRect", "global")>]
let jsStrokeRect (ctx: JsObj) (x: float) (y: float) (w: float) (h: float) : unit = nativeOnly
[<Import(".clearRect", "global")>]
let jsClearRect (ctx: JsObj) (x: float) (y: float) (w: float) (h: float) : unit = nativeOnly
[<Import(".set:fillStyle", "global")>]
let jsSetFillStyle (ctx: JsObj) (v: string) : unit = nativeOnly
[<Import(".set:strokeStyle", "global")>]
let jsSetStrokeStyle (ctx: JsObj) (v: string) : unit = nativeOnly
[<Import(".set:lineWidth", "global")>]
let jsSetLineWidth (ctx: JsObj) (v: float) : unit = nativeOnly
[<Import(".beginPath", "global")>]
let jsBeginPath (ctx: JsObj) : unit = nativeOnly
[<Import(".closePath", "global")>]
let jsClosePath (ctx: JsObj) : unit = nativeOnly
[<Import(".moveTo", "global")>]
let jsMoveTo (ctx: JsObj) (x: float) (y: float) : unit = nativeOnly
[<Import(".lineTo", "global")>]
let jsLineTo (ctx: JsObj) (x: float) (y: float) : unit = nativeOnly
[<Import(".arc", "global")>]
let jsArc (ctx: JsObj) (x: float) (y: float) (r: float) (s: float) (e: float) : unit = nativeOnly
[<Import(".fill", "global")>]
let jsFill (ctx: JsObj) : unit = nativeOnly
[<Import(".stroke", "global")>]
let jsStroke (ctx: JsObj) : unit = nativeOnly
[<Import(".fillText", "global")>]
let jsFillText (ctx: JsObj) (text: string) (x: float) (y: float) : unit = nativeOnly
[<Import(".set:font", "global")>]
let jsSetFont (ctx: JsObj) (v: string) : unit = nativeOnly

// ── state and transforms ─────────────────────────────────────────────────────
[<Import(".save", "global")>]
let jsSave (ctx: JsObj) : unit = nativeOnly
[<Import(".restore", "global")>]
let jsRestore (ctx: JsObj) : unit = nativeOnly
[<Import(".translate", "global")>]
let jsTranslate (ctx: JsObj) (x: float) (y: float) : unit = nativeOnly
[<Import(".rotate", "global")>]
let jsRotate (ctx: JsObj) (angle: float) : unit = nativeOnly
[<Import(".scale", "global")>]
let jsScale (ctx: JsObj) (x: float) (y: float) : unit = nativeOnly
[<Import(".setTransform", "global")>]
let jsSetTransform (ctx: JsObj) (a: float) (b: float) (c: float) (d: float) (e: float) (f: float) : unit = nativeOnly
[<Import(".resetTransform", "global")>]
let jsResetTransform (ctx: JsObj) : unit = nativeOnly

// ── paths ─────────────────────────────────────────────────────────────
[<Import(".rect", "global")>]
let jsRect (ctx: JsObj) (x: float) (y: float) (w: float) (h: float) : unit = nativeOnly
[<Import(".roundRect", "global")>]
let jsRoundRect (ctx: JsObj) (x: float) (y: float) (w: float) (h: float) (r: float) : unit = nativeOnly
[<Import(".ellipse", "global")>]
let jsEllipse (ctx: JsObj) (x: float) (y: float) (rx: float) (ry: float) (rot: float) (s: float) (e: float) : unit = nativeOnly
[<Import(".arcTo", "global")>]
let jsArcTo (ctx: JsObj) (x1: float) (y1: float) (x2: float) (y2: float) (r: float) : unit = nativeOnly
[<Import(".quadraticCurveTo", "global")>]
let jsQuadraticCurveTo (ctx: JsObj) (cx: float) (cy: float) (x: float) (y: float) : unit = nativeOnly
[<Import(".bezierCurveTo", "global")>]
let jsBezierCurveTo (ctx: JsObj) (c1x: float) (c1y: float) (c2x: float) (c2y: float) (x: float) (y: float) : unit = nativeOnly
/// `fill` and `clip` with a rule: "nonzero" or "evenodd".
[<Import(".fill#rule", "global")>]
let jsFillRule (ctx: JsObj) (rule: string) : unit = nativeOnly
[<Import(".clip", "global")>]
let jsClip (ctx: JsObj) (rule: string) : unit = nativeOnly

// ── stroke and fill style ────────────────────────────────────────────────────
[<Import(".set:globalAlpha", "global")>]
let jsSetGlobalAlpha (ctx: JsObj) (v: float) : unit = nativeOnly
[<Import(".set:lineCap", "global")>]
let jsSetLineCap (ctx: JsObj) (v: string) : unit = nativeOnly
[<Import(".set:lineJoin", "global")>]
let jsSetLineJoin (ctx: JsObj) (v: string) : unit = nativeOnly
[<Import(".set:miterLimit", "global")>]
let jsSetMiterLimit (ctx: JsObj) (v: float) : unit = nativeOnly
[<Import(".set:lineDashOffset", "global")>]
let jsSetLineDashOffset (ctx: JsObj) (v: float) : unit = nativeOnly
[<Import(".set:globalCompositeOperation", "global")>]
let jsSetCompositeOperation (ctx: JsObj) (v: string) : unit = nativeOnly
[<Import(".set:shadowColor", "global")>]
let jsSetShadowColor (ctx: JsObj) (v: string) : unit = nativeOnly
[<Import(".set:shadowBlur", "global")>]
let jsSetShadowBlur (ctx: JsObj) (v: float) : unit = nativeOnly
[<Import(".set:shadowOffsetX", "global")>]
let jsSetShadowOffsetX (ctx: JsObj) (v: float) : unit = nativeOnly
[<Import(".set:shadowOffsetY", "global")>]
let jsSetShadowOffsetY (ctx: JsObj) (v: float) : unit = nativeOnly
/// The dash lengths as text, "5,3" (`""` is a solid line): an array of the host is the one thing a program cannot make, so this one is a function of runtime/canvas.js.
[<Import("setLineDash", "runtime/canvas.js")>]
let jsSetLineDash (ctx: JsObj) (pattern: string) : unit = nativeOnly

// ── gradients ────────────────────────────────────────────────────────────
[<Import(".createLinearGradient", "global")>]
let jsCreateLinearGradient (ctx: JsObj) (x0: float) (y0: float) (x1: float) (y1: float) : JsObj = nativeOnly
[<Import(".createRadialGradient", "global")>]
let jsCreateRadialGradient (ctx: JsObj) (x0: float) (y0: float) (r0: float) (x1: float) (y1: float) (r1: float) : JsObj = nativeOnly
[<Import(".addColorStop", "global")>]
let jsAddColorStop (grad: JsObj) (offset: float) (color: string) : unit = nativeOnly
[<Import(".set:fillStyle#obj", "global")>]
let jsSetFillGradient (ctx: JsObj) (grad: JsObj) : unit = nativeOnly
[<Import(".set:strokeStyle#obj", "global")>]
let jsSetStrokeGradient (ctx: JsObj) (grad: JsObj) : unit = nativeOnly

// ── text and pictures ────────────────────────────────────────────────────────
[<Import(".strokeText", "global")>]
let jsStrokeText (ctx: JsObj) (text: string) (x: float) (y: float) : unit = nativeOnly
[<Import(".set:textAlign", "global")>]
let jsSetTextAlign (ctx: JsObj) (v: string) : unit = nativeOnly
[<Import(".set:textBaseline", "global")>]
let jsSetTextBaseline (ctx: JsObj) (v: string) : unit = nativeOnly
[<Import(".measureText", "global")>]
let jsMeasureText (ctx: JsObj) (text: string) : JsObj = nativeOnly
[<Import(".get:width#num", "global")>]
let jsWidthOf (o: JsObj) : float = nativeOnly
[<Import(".drawImage", "global")>]
let jsDrawCanvas (ctx: JsObj) (src: JsObj) (dx: float) (dy: float) (dw: float) (dh: float) : unit = nativeOnly

/// Typed wrapper for a Canvas 2D context.
type Context2D = private Ctx of JsObj

let getContext (El canvasId) = Ctx (jsGetContext (jsElementOf canvasId) "2d")

let fillRect (Ctx ctx) x y w h     = jsFillRect ctx x y w h
let strokeRect (Ctx ctx) x y w h   = jsStrokeRect ctx x y w h
let clearRect (Ctx ctx) x y w h    = jsClearRect ctx x y w h
let setFillStyle (Ctx ctx) style    = jsSetFillStyle ctx style
let setStrokeStyle (Ctx ctx) style  = jsSetStrokeStyle ctx style
let setLineWidth (Ctx ctx) width    = jsSetLineWidth ctx width
let beginPath (Ctx ctx)             = jsBeginPath ctx
let closePath (Ctx ctx)             = jsClosePath ctx
let moveTo (Ctx ctx) x y           = jsMoveTo ctx x y
let lineTo (Ctx ctx) x y           = jsLineTo ctx x y
let arc (Ctx ctx) x y r s e        = jsArc ctx x y r s e
let fill (Ctx ctx)                  = jsFill ctx
let stroke (Ctx ctx)                = jsStroke ctx
let fillText (Ctx ctx) text x y    = jsFillText ctx text x y
let setFont (Ctx ctx) font          = jsSetFont ctx font

// ── state and transforms ─────────────────────────────────────────────────────
/// Saves the drawing state (transform, clip, styles); `restore` brings it back.  Pairs nest.
let save (Ctx ctx)                      = jsSave ctx
let restore (Ctx ctx)                   = jsRestore ctx
/// `save`, run `draw`, `restore`: the state cannot be left unrestored by a missing call.  What `draw` returns is returned.
let withState (c: Context2D) (draw: unit -> 'T) : 'T =
    save c
    let result = draw ()
    restore c
    result
let translate (Ctx ctx) x y             = jsTranslate ctx x y
/// Rotates by `angle` radians, clockwise on the screen.
let rotate (Ctx ctx) angle              = jsRotate ctx angle
let scale (Ctx ctx) x y                 = jsScale ctx x y
/// The matrix [a c e; b d f; 0 0 1] replaces the transform.
let setTransform (Ctx ctx) a b c d e f  = jsSetTransform ctx a b c d e f
let resetTransform (Ctx ctx)            = jsResetTransform ctx

// ── paths ────────────────────────────────────────────────────────────────────
let rect (Ctx ctx) x y w h              = jsRect ctx x y w h
let roundRect (Ctx ctx) x y w h r       = jsRoundRect ctx x y w h r
let ellipse (Ctx ctx) x y rx ry rot s e = jsEllipse ctx x y rx ry rot s e
let arcTo (Ctx ctx) x1 y1 x2 y2 r       = jsArcTo ctx x1 y1 x2 y2 r
let quadraticCurveTo (Ctx ctx) cx cy x y = jsQuadraticCurveTo ctx cx cy x y
let bezierCurveTo (Ctx ctx) c1x c1y c2x c2y x y = jsBezierCurveTo ctx c1x c1y c2x c2y x y
/// Fills with the even-odd rule: a region inside an odd number of outlines is filled (a hole stays a hole).
let fillEvenOdd (Ctx ctx)               = jsFillRule ctx "evenodd"
/// Clips what is drawn next to the current path (non-zero rule); `save` before and `restore` after to undo it.
let clip (Ctx ctx)                      = jsClip ctx "nonzero"
let clipEvenOdd (Ctx ctx)               = jsClip ctx "evenodd"

// ── stroke and fill style ────────────────────────────────────────────────────
/// 0 is invisible, 1 opaque; it multiplies what is drawn.
let setGlobalAlpha (Ctx ctx) alpha      = jsSetGlobalAlpha ctx alpha
/// "butt", "round" or "square".
let setLineCap (Ctx ctx) cap            = jsSetLineCap ctx cap
/// "miter", "round" or "bevel".
let setLineJoin (Ctx ctx) join          = jsSetLineJoin ctx join
let setMiterLimit (Ctx ctx) limit       = jsSetMiterLimit ctx limit
/// Dash and gap lengths in turn, `[ 5.0; 3.0 ]`; `[]` is a solid line.
let setLineDash (Ctx ctx) (pattern: float list) =
    jsSetLineDash ctx (pattern |> List.map string |> String.concat ",")
/// Where in the pattern the dashes start: moving it from frame to frame makes a line that runs (a web of paper, a chain).
let setLineDashOffset (Ctx ctx) (offset: float) = jsSetLineDashOffset ctx offset
/// A blurred shadow behind what is drawn; a transparent colour (or `clearShadow`) switches it off.
let setShadow (Ctx ctx) color blur dx dy =
    jsSetShadowColor ctx color
    jsSetShadowBlur ctx blur
    jsSetShadowOffsetX ctx dx
    jsSetShadowOffsetY ctx dy
let clearShadow (c: Context2D)          = setShadow c "rgba(0,0,0,0)" 0.0 0.0 0.0
/// "source-over" (the default), "multiply", "lighter", "destination-out", …
let setCompositeOperation (Ctx ctx) op  = jsSetCompositeOperation ctx op

// ── gradients ────────────────────────────────────────────────────────────────
/// A gradient, to be given colour stops and then used as a fill or stroke.
type Gradient = private Grad of JsObj

let createLinearGradient (Ctx ctx) x0 y0 x1 y1 = Grad (jsCreateLinearGradient ctx x0 y0 x1 y1)
/// From the circle (x0, y0, r0) to the circle (x1, y1, r1).
let createRadialGradient (Ctx ctx) x0 y0 r0 x1 y1 r1 = Grad (jsCreateRadialGradient ctx x0 y0 r0 x1 y1 r1)
/// `offset` is 0 at the start of the gradient and 1 at its end.
let addColorStop (Grad g) offset color  = jsAddColorStop g offset color
let setFillGradient (Ctx ctx) (Grad g)   = jsSetFillGradient ctx g
let setStrokeGradient (Ctx ctx) (Grad g) = jsSetStrokeGradient ctx g
/// A linear gradient with its stops: `linearGradient c 0.0 0.0 0.0 100.0 [ 0.0, "#fff"; 1.0, "#06c" ]`.
let linearGradient (c: Context2D) x0 y0 x1 y1 (stops: (float * string) list) =
    let g = createLinearGradient c x0 y0 x1 y1
    for (offset, color) in stops do addColorStop g offset color
    g
/// A gradient is a value of the host that is collected when nothing refers to it, so there is nothing to give back: this is kept for the programs that call it, and does nothing.
let releaseGradient (_: Gradient) = ()
/// The fill becomes a linear gradient with these stops (`[ 0.0, "#fff"; 1.0, "#06c" ]`) from (x0, y0) to (x1, y1).
let fillLinear (c: Context2D) x0 y0 x1 y1 (stops: (float * string) list) =
    let g = linearGradient c x0 y0 x1 y1 stops
    setFillGradient c g
    releaseGradient g
/// The stroke becomes a linear gradient; as `fillLinear`.
let strokeLinear (c: Context2D) x0 y0 x1 y1 (stops: (float * string) list) =
    let g = linearGradient c x0 y0 x1 y1 stops
    setStrokeGradient c g
    releaseGradient g
/// The fill becomes a radial gradient from the circle (x0, y0, r0) to the circle (x1, y1, r1); as `fillLinear`.
let fillRadial (c: Context2D) x0 y0 r0 x1 y1 r1 (stops: (float * string) list) =
    let g = createRadialGradient c x0 y0 r0 x1 y1 r1
    for (offset, color) in stops do addColorStop g offset color
    setFillGradient c g
    releaseGradient g

// ── text and pictures ────────────────────────────────────────────────────────
let strokeText (Ctx ctx) text x y       = jsStrokeText ctx text x y
/// "start", "end", "left", "right" or "center".
let setTextAlign (Ctx ctx) align        = jsSetTextAlign ctx align
/// "top", "hanging", "middle", "alphabetic", "ideographic" or "bottom".
let setTextBaseline (Ctx ctx) baseline  = jsSetTextBaseline ctx baseline
/// The width of `text` in the current font, in CSS pixels.
let measureText (Ctx ctx) text : float  = jsWidthOf (jsMeasureText ctx text)
/// Draws another canvas, scaled to (dw, dh), with its top left at (dx, dy).
let drawCanvas (Ctx ctx) (El src) dx dy dw dh = jsDrawCanvas ctx (jsElementOf src) dx dy dw dh
