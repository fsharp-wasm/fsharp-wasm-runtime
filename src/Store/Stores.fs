namespace Browser

open FSharp.Wasm.Store

/// The stores of a browser, as the `Store` record of FSharp.Wasm.Store: what an application saves to is the same record under .NET (a directory of files), in memory and on a server (SurrealDB).
module Stores =

    /// `localStorage`: answers before the call returns, a few megabytes for the origin.  Fits a plan or a set of preferences; a document that grows past the quota answers an `Error` with the
    /// browser's words, and the autosave says so.
    let local : Store =
        { Name = "localStorage"
          Load = Storage.Try.get
          Save = Storage.Try.set
          Remove = Storage.Try.remove
          Keys = fun prefix k -> Storage.Try.keys (fun r -> k (r |> Result.map (fun keys -> keys |> List.filter (fun x -> x.StartsWith prefix) |> List.sort))) }

    /// The database is opened by the first operation; the ones that come while it opens wait for it.  A database that cannot be opened stays what it was: every operation answers its reason.
    type private Opening(name: string) =
        let mutable state : Result<IndexedDb.Database, string> option = None
        let mutable waiting : (Result<IndexedDb.Database, string> -> unit) list = []
        let mutable started = false

        member _.Then(k: Result<IndexedDb.Database, string> -> unit) : unit =
            match state with
            | Some r -> k r
            | None ->
                waiting <- k :: waiting
                if not started then
                    started <- true
                    IndexedDb.Try.openDb name 1 (fun r ->
                        state <- Some r
                        let queued = List.rev waiting
                        waiting <- []
                        queued |> List.iter (fun f -> f r))

    let private on (opening: Opening) (run: IndexedDb.Database -> (Result<'a, string> -> unit) -> unit) (k: Result<'a, string> -> unit) : unit =
        opening.Then(fun r -> match r with Ok db -> run db k | Error e -> k (Error e))

    /// IndexedDB, in the database `name`: asynchronous, and room for documents of many megabytes.  A write answers when its transaction has completed.
    let indexedDb (name: string) : Store =
        let opening = Opening name
        { Name = "IndexedDB " + name
          Load = fun key k -> on opening (fun db k -> IndexedDb.Try.get db key k) k
          Save = fun key text k -> on opening (fun db k -> IndexedDb.Try.put db key text k) k
          Remove = fun key k -> on opening (fun db k -> IndexedDb.Try.delete db key k) k
          Keys = fun prefix k ->
            on opening (fun db k -> IndexedDb.Try.keys db k) (fun r -> k (r |> Result.map (fun keys -> keys |> List.filter (fun x -> x.StartsWith prefix) |> List.sort))) }

    /// `fetch`, for `Surreal.store`: a server that cannot be reached (the network is down, CORS refuses) is an `Error`, any answer of the server is a status and a text.
    let http : Surreal.Http =
        fun httpMethod url headers body k ->
            Net.request httpMethod url body headers (fun status text ->
                if status = 0 then k (Error "no answer (the network is down, or the server does not allow this origin)") else k (Ok(status, text)))

    /// The store that the address of the page asks for: `?store=local` (the default), `?store=indexeddb`, or `?store=surreal` with the server in `surreal=http://host:8000` and the namespace and
    /// database in `ns` and `db` (`app` and `app` when they are not given).  `table` names the table (`doc`), `token` is a bearer token for the server.  The documents of an application are kept under
    /// `prefix`.  A token in an address is in the history and in the logs of every server it passes: it is for a development server, and a product asks the person for it in its own form.
    let ofLocation (prefix: string) : Store =
        let param (name: string) (fallback: string) = (match Location.queryParam name with "" -> fallback | v -> v)
        let inner =
            match param "store" "local" with
            | "indexeddb" -> indexedDb "fsharp-wasm"
            | "surreal" ->
                let url = param "surreal" ""
                if url = "" then Store.unavailable "?store=surreal needs the server in ?surreal=http://host:8000"
                else
                    let auth = (match param "token" "" with "" -> Surreal.NoAuth | t -> Surreal.Bearer t)
                    Surreal.store { Url = url; Namespace = param "ns" "app"; Database = param "db" "app"; Table = param "table" "doc"; Auth = auth } http
            | _ -> local
        Store.prefixed prefix inner
