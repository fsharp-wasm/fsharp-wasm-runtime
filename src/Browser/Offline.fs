/// Browser.Offline — an application that keeps working without a network (runtime/offline.js, runtime/sw.js, tools/pwa.mjs).
module Browser.Offline

open Fable.Core

[<Import("watch", "runtime/offline.js")>]
let private jsWatch (changed: string -> unit) : unit = nativeOnly

[<Import("install", "runtime/offline.js")>]
let private jsInstall (url: string) (state: string -> unit) : unit = nativeOnly

[<Import("update", "runtime/offline.js")>]
let private jsUpdate () : unit = nativeOnly

type State =
    /// the files are held: the application starts without a network
    | Ready
    /// a newer build is held and waits for `update`
    | UpdateWaiting
    | Unsupported
    | Failed

/// Whether there is a network, now and on every change.
let watch (changed: bool -> unit) : unit =
    jsWatch (fun s -> changed (s = "online"))

/// Register the service worker that tools/pwa.mjs wrote beside the page ("sw.js").
let install (url: string) (changed: State -> unit) : unit =
    jsInstall url (fun s ->
        changed (
            match s with
            | "ready" -> Ready
            | "update" -> UpdateWaiting
            | "unsupported" -> Unsupported
            | _ -> Failed))

/// Let the waiting build take over and load it.
let update () : unit = jsUpdate ()
