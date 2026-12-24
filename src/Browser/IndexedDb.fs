module Browser.IndexedDb

open Fable.Core

// IndexedDB is asynchronous.  A WasmGC module cannot block on a JS promise, so every operation takes the callback
// that continues the program; in an Elmish program that callback dispatches a message.

[<Import("openDb",     "runtime/indexeddb.js")>]
let jsOpenDb (name: string) (version: int) (cb: JsObj -> unit) : unit = nativeOnly
[<Import("put",        "runtime/indexeddb.js")>]
let jsPut (db: JsObj) (key: string) (v: string) (cb: unit -> unit) : unit = nativeOnly
[<Import("getItem",    "runtime/indexeddb.js")>]
let jsGetItem (db: JsObj) (key: string) (cb: string -> unit) : unit = nativeOnly
[<Import("deleteItem", "runtime/indexeddb.js")>]
let jsDeleteItem (db: JsObj) (key: string) (cb: unit -> unit) : unit = nativeOnly
[<Import("getAllKeys", "runtime/indexeddb.js")>]
let jsGetAllKeys (db: JsObj) (cb: string array -> unit) : unit = nativeOnly

/// Typed wrapper for an IndexedDB database.
type Database = private DB of JsObj

/// Open (or create) a database; `onOpen` receives it.
let openDb name version (onOpen: Database -> unit) = jsOpenDb name version (fun db -> onOpen (DB db))
let put (DB db) key value (onDone: unit -> unit) = jsPut db key value onDone
/// `onValue` receives the stored value ("" when the key does not exist).
[<CompiledName("indexedDbGet")>]
let get (DB db) key (onValue: string -> unit) = jsGetItem db key onValue
[<CompiledName("indexedDbDelete")>]
let delete (DB db) key (onDone: unit -> unit) = jsDeleteItem db key onDone
let getAllKeys (DB db) (onKeys: string array -> unit) = jsGetAllKeys db onKeys

/// The operations above with their failures as values (the database cannot be opened, the quota is spent): every answer comes to the callback as a `Result`, a write when its transaction
/// has completed.  A store that is saved to needs this: the functions above never answer when something goes wrong.
module Try =
    [<Import("tryOpen", "runtime/indexeddb.js")>]
    let private jsOpen (name: string) (version: int) (ok: JsObj -> unit) (fail: string -> unit) : unit = nativeOnly
    [<Import("tryPut", "runtime/indexeddb.js")>]
    let private jsPut (db: JsObj) (key: string) (v: string) (ok: unit -> unit) (fail: string -> unit) : unit = nativeOnly
    [<Import("tryDelete", "runtime/indexeddb.js")>]
    let private jsDelete (db: JsObj) (key: string) (ok: unit -> unit) (fail: string -> unit) : unit = nativeOnly
    [<Import("tryGet", "runtime/indexeddb.js")>]
    let private jsGet (db: JsObj) (key: string) (found: string -> unit) (missing: unit -> unit) (fail: string -> unit) : unit = nativeOnly
    [<Import("tryKeys", "runtime/indexeddb.js")>]
    let private jsKeys (db: JsObj) (ok: string array -> unit) (fail: string -> unit) : unit = nativeOnly

    let openDb (name: string) (version: int) (k: Result<Database, string> -> unit) : unit = jsOpen name version (fun db -> k (Ok(DB db))) (fun e -> k (Error e))
    let put (DB db) (key: string) (value: string) (k: Result<unit, string> -> unit) : unit = jsPut db key value (fun () -> k (Ok())) (fun e -> k (Error e))
    let delete (DB db) (key: string) (k: Result<unit, string> -> unit) : unit = jsDelete db key (fun () -> k (Ok())) (fun e -> k (Error e))
    /// `Ok None` when there is no such key (an empty text is a text).
    let get (DB db) (key: string) (k: Result<string option, string> -> unit) : unit = jsGet db key (fun v -> k (Ok(Some v))) (fun () -> k (Ok None)) (fun e -> k (Error e))
    let keys (DB db) (k: Result<string list, string> -> unit) : unit = jsKeys db (fun ks -> k (Ok(List.ofArray ks))) (fun e -> k (Error e))
