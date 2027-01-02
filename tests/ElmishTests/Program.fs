module ElmishTests.Program

[<EntryPoint>]
let main _ =
    let line = Tests.ElmishTests.runAll ()
    printfn "%s" line
    // "n/m passed": the exit code is the number that did not
    let parts = line.Substring(line.IndexOf ':' + 1).Trim().Split([| '/'; ' ' |])
    int parts.[1] - int parts.[0]
