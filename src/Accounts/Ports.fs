namespace Browser

open FSharp.Wasm.Accounts

/// The accounts of an application in a browser.
module Accounts =

    let private crypto : Crypto =
        let opened (k: int -> unit) (Vault.Key id) = k id
        { Random = Vault.random
          Adopt = fun secret key failed -> Vault.adopt secret (opened key) failed
          Seal = fun key text sealed' failed -> Vault.seal (Vault.Key key) text sealed' failed
          Unseal = fun key blob plain failed -> Vault.unseal (Vault.Key key) blob plain failed
          Lock = fun key -> Vault.lock (Vault.Key key)
          SealUnder =
            fun password text sealed' failed ->
                Vault.openWith password "" (fun key _ -> Vault.seal key text (fun blob -> Vault.lock key; sealed' blob) failed) failed
          OpenUnder = fun password blob plain failed -> Vault.openWith password blob (fun key text -> Vault.lock key; plain text) failed
          Derive = Vault.derive }

    /// Web Crypto and `fetch`; `url` is where `Wire.Path` answers, seen from the page ("api/sync" beside it).
    let ports (url: string) : Ports =
        { Crypto = crypto
          Post = fun headers body answered -> Net.request "POST" url body (("content-type", "application/json") :: headers) answered }
