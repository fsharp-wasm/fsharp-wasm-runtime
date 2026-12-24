/// Browser.Storage — `localStorage` and `sessionStorage`.  Every function here is a function of the host that the module names itself ("global", see runtime/global.js): there is no JavaScript for it.
module Browser.Storage

open Fable.Core

[<Import("localStorage.getItem", "global")>]
let jsGetLocal (key: string) : string = nativeOnly
[<Import("localStorage.setItem", "global")>]
let jsSetLocal (key: string) (value: string) : unit = nativeOnly
[<Import("localStorage.removeItem", "global")>]
let jsRemoveLocal (key: string) : unit = nativeOnly
[<Import("localStorage.clear", "global")>]
let jsClearLocal () : unit = nativeOnly
[<Import("sessionStorage.getItem", "global")>]
let jsGetSession (key: string) : string = nativeOnly
[<Import("sessionStorage.setItem", "global")>]
let jsSetSession (key: string) (value: string) : unit = nativeOnly
[<Import("sessionStorage.removeItem", "global")>]
let jsRemoveSession (key: string) : unit = nativeOnly
[<Import("sessionStorage.clear", "global")>]
let jsClearSession () : unit = nativeOnly

module Local =
    let get key = jsGetLocal key
    let set key value = jsSetLocal key value
    let remove key = jsRemoveLocal key
    let clear () = jsClearLocal ()

module Session =
    let get key = jsGetSession key
    let set key value = jsSetSession key value
    let remove key = jsRemoveSession key
    let clear () = jsClearSession ()

/// `localStorage` with its failures as values: a page may be refused the storage and a quota can be spent, and an exception of the host cannot be caught by a module.
/// Every answer comes to a callback (a `Result`); the answer of `localStorage` is there before the call returns, so a program that wants a value at once has it.
module Try =
    [<Import("tryGet", "runtime/storage.js")>]
    let private jsGet (key: string) (found: string -> unit) (missing: unit -> unit) (fail: string -> unit) : unit = nativeOnly
    [<Import("trySet", "runtime/storage.js")>]
    let private jsSet (key: string) (value: string) (ok: unit -> unit) (fail: string -> unit) : unit = nativeOnly
    [<Import("tryRemove", "runtime/storage.js")>]
    let private jsRemove (key: string) (ok: unit -> unit) (fail: string -> unit) : unit = nativeOnly
    [<Import("tryKeys", "runtime/storage.js")>]
    let private jsKeys (ok: string array -> unit) (fail: string -> unit) : unit = nativeOnly

    /// The text under `key`: `Ok None` when there is none (an empty text is a text).
    let get (key: string) (k: Result<string option, string> -> unit) : unit = jsGet key (fun v -> k (Ok(Some v))) (fun () -> k (Ok None)) (fun e -> k (Error e))
    let set (key: string) (value: string) (k: Result<unit, string> -> unit) : unit = jsSet key value (fun () -> k (Ok())) (fun e -> k (Error e))
    let remove (key: string) (k: Result<unit, string> -> unit) : unit = jsRemove key (fun () -> k (Ok())) (fun e -> k (Error e))
    let keys (k: Result<string list, string> -> unit) : unit = jsKeys (fun ks -> k (Ok(List.ofArray ks))) (fun e -> k (Error e))
