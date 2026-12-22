// Minimal Fable.Core stubs for WasmGC compilation.
// We define these ourselves so we need no NuGet Fable.Core package.
// Fable's translator recognises [<Import>] by its qualified name "Fable.Core.ImportAttribute".
// Using `module Fable.Core` (not namespace) so we can also define `nativeOnly` here.
module Fable.Core

open System

/// Declares a Wasm import: [<Import("funcName", "moduleName")>].
/// Applied to an extern declaration — the WasmGC backend emits a
/// `(import "moduleName" "funcName" ...)` instruction.
[<AttributeUsage(AttributeTargets.Method ||| AttributeTargets.Property)>]
type ImportAttribute(selector: string, from: string) =
    inherit Attribute()
    member _.Selector = selector
    member _.From = from

/// Marks a function body as "host-provided"; replaced at compile time.
/// Use with [<Import>] to declare external Wasm imports.
let inline nativeOnly<'T> : 'T = failwith "nativeOnly: replaced by host Wasm import"

/// A value of the host that the program cannot look into: an element, a 2D context, an event.  It is the host's own value (an `externref`) and crosses the boundary as it is, with no table of handles
/// between: what is done with it is done by functions of the host that take it, usually named by the program (`[<Import(".fillRect", "global")>]`, runtime/global.js).
[<Sealed; AllowNullLiteral>]
type JsObj private () = class end
