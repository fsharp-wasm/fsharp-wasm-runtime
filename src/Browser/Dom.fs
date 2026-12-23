module Browser.Dom

open Fable.Core

// The elements of the page are values of the host that the program holds (`JsObj`): what is a call of the host is named here (the module "global", runtime/global.js), and what is more than
// one (an element made in the SVG namespace, a property whose name is data, the merge of a rendered view into the page) is a function of runtime/dom.js that takes the element itself.

// ─── Calls of the host ────────────────────────────────────────────────────────────────────────────
[<Import("document.createTextNode", "global")>]
let private jsCreateTextNode (text: string) : JsObj = nativeOnly
[<Import(".set:textContent", "global")>]
let private jsSetTextContent (el: JsObj) (text: string) : unit = nativeOnly
[<Import(".set:innerHTML", "global")>]
let private jsSetInnerHtml (el: JsObj) (html: string) : unit = nativeOnly
[<Import(".appendChild", "global")>]
let private jsAppendChild (parent: JsObj) (child: JsObj) : unit = nativeOnly
[<Import(".removeChild", "global")>]
let private jsRemoveChild (parent: JsObj) (child: JsObj) : unit = nativeOnly
[<Import(".remove", "global")>]
let private jsRemove (el: JsObj) : unit = nativeOnly
[<Import(".setAttribute", "global")>]
let private jsSetAttribute (el: JsObj) (key: string) (v: string) : unit = nativeOnly
[<Import(".removeAttribute", "global")>]
let private jsRemoveAttribute (el: JsObj) (key: string) : unit = nativeOnly
[<Import(".querySelector", "global")>]
let private jsQuerySelector (el: JsObj) (sel: string) : JsObj = nativeOnly
[<Import("document.getElementById", "global")>]
let private jsGetById (id: string) : JsObj = nativeOnly
[<Import("get:document.body", "global")>]
let private jsBody () : JsObj = nativeOnly
[<Import("get:document.documentElement", "global")>]
let private jsRoot () : JsObj = nativeOnly
[<Import("getComputedStyle", "global")>]
let private jsComputedStyle (el: JsObj) : JsObj = nativeOnly
[<Import(".getPropertyValue", "global")>]
let private jsPropertyValue (style: JsObj) (name: string) : string = nativeOnly
[<Import(".set:value", "global")>]
let private jsSetValue (el: JsObj) (value: string) : unit = nativeOnly
[<Import(".focus", "global")>]
let private jsFocus (el: JsObj) : unit = nativeOnly
[<Import("get:innerHeight", "global")>]
let private jsViewportHeight () : float = nativeOnly

// ─── What is a function of runtime/dom.js ────────────────────────────────────────────────────────
[<Import("createElement",   "runtime/dom.js")>]
let private jsCreateElement (tag: string) : JsObj = nativeOnly
[<Import("setStyle",        "runtime/dom.js")>]
let private jsSetStyle (el: JsObj) (prop: string) (value: string) : unit = nativeOnly
[<Import("getValue",        "runtime/dom.js")>]
let private jsGetValue (el: JsObj) : string = nativeOnly
[<Import("scrollIntoView",  "runtime/dom.js")>]
let private jsScrollIntoView (el: JsObj) : unit = nativeOnly
[<Import("scrollBy",        "runtime/dom.js")>]
let private jsScrollBy (dx: float) (dy: float) : unit = nativeOnly
[<Import("morphChildrenOf", "runtime/dom.js")>]
let private jsMorphChildren (parent: JsObj) (scratch: JsObj) : unit = nativeOnly

// ─── Typed Element wrapper ─────────────────────────────────────────────

/// Typed wrapper around a DOM element: the host's own value, held as it is.
type Element = El of JsObj with
    member e.Value = let (El o) = e in o

module Element =
    let create tag       = El (jsCreateElement tag)
    let text s           = El (jsCreateTextNode s)
    let ofId domId       = El (jsGetById domId)
    /// The element that a host callback hands over (a web component's own element).
    let ofObj (o: JsObj) = El o
    let nil              = El null
    let isValid (El o)   = not (isNull o)
    let body ()          = El (jsBody ())

/// The value of a CSS custom property of the page (`cssVar "--fw-primary"`): the colours of the brand as the page has them, in its theme (light or dark).
let cssVar (name: string) : string = (jsPropertyValue (jsComputedStyle (jsRoot ())) name).Trim()

// ─── DOM operations ───────────────────────────────────────────────────────────

let append (El parent) (El child) = if not (isNull child) then jsAppendChild parent child
let removeFrom (El parent) (El child) = if not (isNull child) then jsRemoveChild parent child
let remove (El el) = jsRemove el

let setText  (El el) text         = jsSetTextContent el text
let setHtml  (El el) html         = jsSetInnerHtml el html
/// An empty name is "no attribute" (`disabled false` yields one), not an error.
let setAttr  (El el) key value    = if key <> "" then jsSetAttribute el key value
let removeAttr (El el) key        = jsRemoveAttribute el key
/// The attribute, not `className`: that of an SVG element is not a string.
let setClass (El el) cls          = jsSetAttribute el "class" cls
let setStyle (El el) prop value   = jsSetStyle el prop value
let clear    (El el)              = jsSetInnerHtml el ""

let querySelector (El el) sel     = El (jsQuerySelector el sel)

let getValue (El el)              = jsGetValue el
let setValue (El el) value        = jsSetValue el value
let focus    (El el)              = jsFocus el
let scrollIntoView (El el)        = jsScrollIntoView el
/// Scroll the page by (dx, dy) CSS px at once.
let scrollBy (dx: float) (dy: float) = jsScrollBy dx dy
/// The height of the window's viewport in CSS px.
let viewportHeight () : float = jsViewportHeight ()

/// Make the children of `parent` equal to those of `scratch` (a tree built off-document), reusing the elements that are already on the page.  See `morphChildren` in runtime/dom.js.
let morphChildren (El parent) (El scratch) = jsMorphChildren parent scratch
