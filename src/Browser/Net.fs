module Browser.Net

open Fable.Core

[<Import("request",   "runtime/net.js")>]
let private jsRequest (httpMethod: string) (url: string) (body: string) (headers: string) (cb: int -> string -> unit) : unit = nativeOnly
[<Import("fetchText", "runtime/net.js")>]
let private jsFetchText (url: string) (cb: string -> unit) : unit = nativeOnly
[<Import("fetchJson", "runtime/net.js")>]
let private jsFetchJson (url: string) (cb: JsObj -> unit) : unit = nativeOnly
[<Import("postJson",  "runtime/net.js")>]
let private jsPostJson (url: string) (body: string) (cb: JsObj -> unit) : unit = nativeOnly

// A WebSocket is the host's own object: what a program does to it is a call of the host that the module names itself (runtime/global.js).
[<Import("new:WebSocket", "global")>]
let private jsWsOpen (url: string) : JsObj = nativeOnly
[<Import("wsSend",    "runtime/net.js")>]
let private jsWsSend (ws: JsObj) (msg: string) : unit = nativeOnly
[<Import(".close", "global")>]
let private jsWsClose (ws: JsObj) : unit = nativeOnly
[<Import(".set:onmessage", "global")>]
let private jsWsOnMessage (ws: JsObj) (cb: JsObj -> unit) : unit = nativeOnly
[<Import(".set:onopen", "global")>]
let private jsWsOnOpen (ws: JsObj) (cb: unit -> unit) : unit = nativeOnly
[<Import(".set:onclose", "global")>]
let private jsWsOnClose (ws: JsObj) (cb: unit -> unit) : unit = nativeOnly
[<Import(".get:data", "global")>]
let private jsEventData (event: JsObj) : string = nativeOnly

/// Typed wrapper for a WebSocket connection.
type WebSocket = private WS of JsObj

/// One HTTP request.  The callback gets the status and the body as text; the status is 0 when no answer arrived at all (the network failed), so a failure is a value to match on.
/// A module cannot wait for a promise: the callback is where the program continues (in Elmish: it dispatches a message).
let request (httpMethod: string) (url: string) (body: string) (headers: (string * string) list) (cb: int -> string -> unit) : unit =
    jsRequest httpMethod url body (headers |> List.map (fun (k, v) -> k + ": " + v) |> String.concat "\n") cb

let get (url: string) (cb: int -> string -> unit) : unit = request "GET" url "" [] cb
let post (url: string) (body: string) (cb: int -> string -> unit) : unit = request "POST" url body [ "content-type", "application/json" ] cb

let fetchText (url: string) (cb: string -> unit) : unit = jsFetchText url cb
/// The parsed body, the host's own value (null when it is not JSON).
let fetchJson (url: string) (cb: JsObj -> unit) : unit = jsFetchJson url cb
/// `body` is JSON text already; the answer is parsed as in `fetchJson`.
let postJson (url: string) (body: string) (cb: JsObj -> unit) : unit = jsPostJson url body cb

let wsOpen url = WS (jsWsOpen url)
let wsSend (WS ws) msg = jsWsSend ws msg
let wsOnMessage (WS ws) (cb: string -> unit) = jsWsOnMessage ws (fun e -> cb (jsEventData e))
let wsOnOpen (WS ws) (cb: unit -> unit) = jsWsOnOpen ws cb
let wsOnClose (WS ws) (cb: unit -> unit) = jsWsOnClose ws cb
let wsClose (WS ws) = jsWsClose ws
