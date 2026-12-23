module Browser.Workers

open Fable.Core

// A Web Worker is the host's own object: every function is a call of the host that the module names itself (runtime/global.js), so there is no JavaScript for it.
[<Import("new:Worker", "global")>]
let private jsCreateWorker (url: string) : JsObj = nativeOnly
[<Import(".postMessage", "global")>]
let private jsPostMessage (w: JsObj) (msg: string) : unit = nativeOnly
[<Import(".terminate", "global")>]
let private jsTerminate (w: JsObj) : unit = nativeOnly
[<Import(".set:onmessage", "global")>]
let private jsSetOnMessage (w: JsObj) (cb: JsObj -> unit) : unit = nativeOnly
[<Import(".set:onerror", "global")>]
let private jsSetOnError (w: JsObj) (cb: JsObj -> unit) : unit = nativeOnly
[<Import(".get:data", "global")>]
let private jsEventData (event: JsObj) : string = nativeOnly
[<Import(".get:message", "global")>]
let private jsEventMessage (event: JsObj) : string = nativeOnly

/// Typed wrapper for a Web Worker.
type Worker = private Wk of JsObj

let create url = Wk (jsCreateWorker url)
let postMessage (Wk w) msg = jsPostMessage w msg
let onMessage (Wk w) (cb: string -> unit) = jsSetOnMessage w (fun e -> cb (jsEventData e))
let onError (Wk w) (cb: string -> unit) = jsSetOnError w (fun e -> cb (jsEventMessage e))
let terminate (Wk w) = jsTerminate w
