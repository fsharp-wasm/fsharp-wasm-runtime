/// Browser.Channel — BroadcastChannel: messages between the tabs and workers of one origin.
module Browser.Channel

open Fable.Core

[<Import("open", "runtime/channel.js")>]
let private jsOpen (name: string) (onMessage: string -> unit) : JsObj = nativeOnly

[<Import("post", "runtime/channel.js")>]
let private jsPost (channel: JsObj) (message: string) : unit = nativeOnly

[<Import("close", "runtime/channel.js")>]
let private jsClose (channel: JsObj) : unit = nativeOnly

type Channel =
    { Post: string -> unit
      Close: unit -> unit }

/// Join the channel of a name: `onMessage` gets what the others post, later and in their order.
let join (name: string) (onMessage: string -> unit) : Channel =
    let channel = jsOpen name onMessage
    { Post = jsPost channel
      Close = fun () -> jsClose channel }
