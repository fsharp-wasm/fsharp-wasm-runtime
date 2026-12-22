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
