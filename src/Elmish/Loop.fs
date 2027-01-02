/// The Elmish loop of the browser, for a program of `FSharp.Wasm.Elmish` (the one loop of the platform: `Program`, `Cmd`, `Sub`, see the core's docs/elmish.md).  What is here is the renderer and the host: it draws
/// the DOM tree of the view after every message, and carries out what the update asked (`Cmd`), so that the program itself is a value that a test runs under no host (`Program.step`).
module Browser.Elmish.Loop

open FSharp.Wasm.Elmish
open Browser.Dom
open Browser.Html.Elements

/// The named services of the page that a `Call` asks for (`"http"`, `"storage"` ...): the request as text, and what answers later with the reply as text.  A page gives the ones it has.
type Services = string -> string -> (string -> unit) -> unit

/// The services of a page that has none: asking for one is a fault that says which, not silence.
let noServices : Services = fun name _ _ -> failwithf "Browser.Elmish.Loop: no service '%s' (a Call asks for one the page has not given)" name

/// Carries out what an update asked, answering through `dispatch`: an `Emit` is a message now, `After` a message when the timer `after` says, `Call` a message with the reply of a service, `Run` whatever the function does.
/// `after` is a parameter so that a test gives a clock of its own; the loop gives the browser's timer.
let perform (after: int -> (unit -> unit) -> unit) (services: Services) (dispatch: 'Msg -> unit) (cmd: Cmd<'Msg>) : unit =
    for c in Cmd.flatten cmd do
        match c with
        | Emit m -> dispatch m
        | After(ms, m) -> after ms (fun () -> dispatch m)
        | Call(name, request, reply) -> services name request (fun r -> dispatch (reply r))
        | Run f -> f dispatch
        | _ -> ()

type private State<'Model, 'Msg> =
    { mutable Model: 'Model
      mutable Dispatch: 'Msg -> unit }

/// Runs a program mounted at the DOM element `mountId`: Init, View, and after every message Update, View and what the update asked.  Subscriptions are not carried out yet: a program that names one is refused,
/// because silence would look like a timer that never fires.
let runWith (mountId: string) (services: Services) (program: Program<'Model, 'Msg>) (view: 'Model -> ('Msg -> unit) -> Node) : unit =
    let container = Element.ofId mountId
    let initial, initialCmd = program.Init()
    if not (List.isEmpty (program.Subscribe initial)) then failwith "Browser.Elmish.Loop: subscriptions are not carried out yet"
    let state = { Model = initial; Dispatch = ignore }
    let render () = render container [ view state.Model state.Dispatch ]
    let after ms f = Browser.Timing.setTimeout ms f |> ignore
    state.Dispatch <-
        fun msg ->
            let model, cmd = program.Update state.Model msg
            state.Model <- model
            render ()
            perform after services state.Dispatch cmd
    render ()
    perform after services state.Dispatch initialCmd

/// `runWith` for a page that asks for no service.
let run (mountId: string) (program: Program<'Model, 'Msg>) (view: 'Model -> ('Msg -> unit) -> Node) : unit =
    runWith mountId noServices program view
