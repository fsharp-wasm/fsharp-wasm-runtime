module ElmishTests.Program

/// "Name: n/m passed" of every unit test module of tests/Unit; the exit code is the number of tests that did not.
[<EntryPoint>]
let main _ =
    let lines = [ Tests.CssTests.runAll (); Tests.HtmlTests.runAll (); Tests.PubSubTests.runAll (); Tests.ElmishTests.runAll () ]
    for line in lines do printfn "%s" line
    let failed (line: string) =
        let parts = line.Substring(line.IndexOf ':' + 1).Trim().Split([| '/'; ' ' |])
        int parts.[1] - int parts.[0]
    lines |> List.sumBy failed
