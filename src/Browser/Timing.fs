module Browser.Timing

open Fable.Core

[<Import("setTimeout",             "global")>]
let jsTimeout (cb: unit -> unit) (ms: int) : int = nativeOnly

[<Import("setInterval",            "global")>]
let jsInterval (cb: unit -> unit) (ms: int) : int = nativeOnly

[<Import("Date.now",               "global")>]
let jsNow () : float = nativeOnly

[<Import("performance.now",         "global")>]
let jsHighNow () : float = nativeOnly

[<Import("localMinutes",           "runtime/timing.js")>]
let jsLocalMinutes () : int = nativeOnly

[<Import("clearTimeout",           "global")>]
let jsClearTimeout (id: int) : unit = nativeOnly

[<Import("clearInterval",          "global")>]
let jsClearInterval (id: int) : unit = nativeOnly

[<Import("requestAnimationFrame",  "global")>]
let jsRequestAnimationFrame (cb: unit -> unit) : int = nativeOnly

[<Import("cancelAnimationFrame",   "global")>]
let jsCancelAnimationFrame (id: int) : unit = nativeOnly

let setTimeout ms cb = jsTimeout cb ms
let setInterval ms cb = jsInterval cb ms
let clearTimeout id = jsClearTimeout id
let clearInterval id = jsClearInterval id
let requestAnimationFrame cb = jsRequestAnimationFrame cb
let cancelAnimationFrame id = jsCancelAnimationFrame id
/// Milliseconds since the epoch (UTC).
let now () : float = jsNow ()
/// Minutes since midnight, in the time zone of the browser: the hour and the minute of a clock face.
let localMinutes () : int = jsLocalMinutes ()
/// Milliseconds with fractions since the page started (`performance.now()`): for timing a computation.
let highNow () : float = jsHighNow ()
