module Tests.ElmishTests

open FSharp.Wasm.Elmish
open Browser.Elmish

/// A page's clock for a test: what `after` is asked for is kept, and run when the test says.
type private Clock() =
    let pending = ResizeArray<int * (unit -> unit)>()
    member _.After (ms: int) (f: unit -> unit) = pending.Add((ms, f))
    member _.Asked = pending |> Seq.map fst |> List.ofSeq
    member _.Fire() =
        let now = List.ofSeq pending
        pending.Clear()
        for _, f in now do f ()

let private counter : Program<int, int> =
    { Init = fun () -> 0, Cmd.none
      Update = fun m msg -> m + msg, Cmd.none
      Subscribe = fun _ -> [] }

/// An `Emit` is a message now, in the order it was asked.
let testEmitIsNow () =
    let seen = ResizeArray<int>()
    Loop.perform (fun _ _ -> ()) Loop.noServices seen.Add (Cmd.batch [ Cmd.emit 1; Cmd.emit 2 ])
    List.ofSeq seen = [ 1; 2 ]

/// `After` asks the page's timer for that many milliseconds and is a message only when it fires.
let testAfterWaitsForTheClock () =
    let clock = Clock()
    let seen = ResizeArray<int>()
    Loop.perform clock.After Loop.noServices seen.Add (Cmd.after 250 7)
    let before = seen.Count
    clock.Fire()
    clock.Asked = [] && before = 0 && List.ofSeq seen = [ 7 ]

/// A `Call` reaches the service of that name with its request, and its reply becomes the message.
let testCallReachesItsService () =
    let asked = ResizeArray<string>()
    let services : Loop.Services = fun name request reply -> asked.Add(name + ":" + request); reply "ok"
    let seen = ResizeArray<string>()
    Loop.perform (fun _ _ -> ()) services seen.Add (Cmd.call "storage" "key" (fun r -> "got " + r))
    List.ofSeq asked = [ "storage:key" ] && List.ofSeq seen = [ "got ok" ]

/// A `Run` is whatever the function does, with the loop's dispatch.
let testRunDispatches () =
    let seen = ResizeArray<int>()
    Loop.perform (fun _ _ -> ()) Loop.noServices seen.Add (Cmd.ofFunction (fun dispatch -> dispatch 5; dispatch 6))
    List.ofSeq seen = [ 5; 6 ]

/// A page that has no service for a `Call` fails and says which: silence would look like a reply that never comes.
let testMissingServiceIsAFault () =
    try
        Loop.perform (fun _ _ -> ()) Loop.noServices ignore (Cmd.call "http" "/x" id)
        false
    with _ -> true

/// A program is a value: the same messages give the same model under no host (what the loop does is this, and then draw).
let testProgramRunsUnderNoHost () =
    let model, left = Program.step counter 0 [ 1; 2; 3 ]
    model = 6 && List.isEmpty left

/// The commands an update asked that only a host can carry out come back from `step`, in order; an `Emit` is taken before them (its own timer comes after).
let testStepKeepsTheHostsCommands () =
    let program = { counter with Update = fun m msg -> m + msg, Cmd.batch [ Cmd.after 10 msg; (if msg = 1 then Cmd.emit 0 else Cmd.none) ] }
    let model, left = Program.step program 0 [ 1 ]
    model = 1 && (left |> List.collect (fun c -> Cmd.asked c)) = [ AskedAfter(10, 1); AskedAfter(10, 0) ]

/// Run all Elmish tests.
let runAll () =
    let results = [
        ("Emit is a message now", testEmitIsNow ())
        ("After waits for the clock", testAfterWaitsForTheClock ())
        ("Call reaches its service", testCallReachesItsService ())
        ("Run dispatches", testRunDispatches ())
        ("A missing service is a fault", testMissingServiceIsAFault ())
        ("A program runs under no host", testProgramRunsUnderNoHost ())
        ("Step keeps the host's commands", testStepKeepsTheHostsCommands ())
    ]
    let passed = results |> List.filter snd |> List.length
    let total = List.length results
    sprintf "ElmishTests: %d/%d passed" passed total
