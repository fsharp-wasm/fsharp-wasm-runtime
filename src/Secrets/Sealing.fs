/// Browser.Sealing — `FSharp.Wasm.Secrets` in a page: its `Cipher` under the key of an open `Browser.Vault`, in the format that .NET and the module
/// hosts read too.  It protects what a browser keeps or sends away, not against script in the page while the vault is open; a key that belongs to
/// a server (a provider's) is sent there once and sealed there, never kept here.
module Browser.Sealing

open Fable.Core
open FSharp.Wasm.Secrets

[<Import("sealNamed", "runtime/vault.js")>]
let private jsSeal (key: int) (name: string) (plain: string) (``sealed``: string -> unit) (failed: string -> unit) : unit = nativeOnly

[<Import("openNamed", "runtime/vault.js")>]
let private jsOpen (key: int) (name: string) (``sealed``: string) (opened: string -> unit) (failed: string -> unit) : unit = nativeOnly

/// `Error` once the vault is locked, under another name, or for what another vault sealed.
let cipher (Vault.Key key) : Cipher =
    { Seal = fun name plain answer -> jsSeal key name plain (Ok >> answer) (Error >> answer)
      Open = fun name ``sealed`` answer -> jsOpen key name ``sealed`` (Ok >> answer) (Error >> answer) }
