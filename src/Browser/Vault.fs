/// Browser.Vault — a text under a passphrase (PBKDF2-SHA-256, AES-256-GCM, in runtime/vault.js): what an application keeps on a device or
/// sends away without anyone else reading it.  The key never enters the module; a `Key` only names it.  Needs https or localhost.
///
/// Sealing protects stored and sent data.  It is not access control against whoever runs the page with the passphrase.
module Browser.Vault

open Fable.Core

[<Import("open", "runtime/vault.js")>]
let private jsOpen (passphrase: string) (``sealed``: string) (opened: int -> string -> unit) (failed: string -> unit) : unit = nativeOnly

[<Import("seal", "runtime/vault.js")>]
let private jsSeal (key: int) (text: string) (``sealed``: string -> unit) (failed: string -> unit) : unit = nativeOnly

[<Import("unseal", "runtime/vault.js")>]
let private jsUnseal (key: int) (``sealed``: string) (opened: string -> unit) (failed: string -> unit) : unit = nativeOnly

[<Import("lock", "runtime/vault.js")>]
let private jsLock (key: int) : unit = nativeOnly

type Key = Key of int

/// Open a sealed text with its passphrase: `opened key text`.  "" opens a new vault (the text is "").  A wrong passphrase is `failed`.
let openWith (passphrase: string) (``sealed``: string) (opened: Key -> string -> unit) (failed: string -> unit) : unit =
    jsOpen passphrase ``sealed`` (fun id text -> opened (Key id) text) failed

/// The text sealed with the open key, to be stored; `failed` once the key was locked.
let seal (Key id) (text: string) (``sealed``: string -> unit) (failed: string -> unit) : unit =
    jsSeal id text ``sealed`` failed

/// A further text sealed with the open key (what another device sealed under the same passphrase and vault); without deriving the key again.
let unseal (Key id) (``sealed``: string) (opened: string -> unit) (failed: string -> unit) : unit =
    jsUnseal id ``sealed`` opened failed

/// Forget the key.
let lock (Key id) : unit = jsLock id
