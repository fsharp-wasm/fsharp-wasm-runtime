module Browser.Components

open Fable.Core
open Browser.Dom

[<Import("defineComponent", "runtime/components.js")>]
let jsDefineComponent (name: string) (factory: JsObj -> unit) : unit = nativeOnly

/// Register a native Web Component defined in F#.
let define (name: string) (render: Element -> unit) =
    jsDefineComponent name (fun element -> render (Element.ofObj element))
