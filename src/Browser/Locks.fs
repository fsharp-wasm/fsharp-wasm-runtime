/// Browser.Locks — what only one page of an origin may do at a time (writing one device's numbers, one outbox): the Web Locks API, see runtime/locks.js.
module Browser.Locks

open Fable.Core

/// `held` is called once this page has the lock `name`: at once, or when the page that has it is closed.  It is kept until this page is closed.
[<Import("hold", "runtime/locks.js")>]
let hold (name: string) (held: unit -> unit) : unit = nativeOnly
