# Changelog

All notable changes to this project will be documented in this file.

*The sections per release were cut on 2027-01-01 from one long `[Unreleased]`: an entry stands under the first release whose `CHANGELOG.md` already contained it; a release that wrote nothing here has no section (its changes stand under the next).  The dates are those of the tagged commit.  From 0.2.8 on the section is cut when the release is made (AGENTS.md of the compiler, 7).*

## [Unreleased]

### Added

- 2027-01-02: **`onReducedMotion`** (fsharp-wasm-graphics#29): a canvas module that exports it is told whether the person asked the system for less motion, at once and when they
  change it (`tests/e2e/keys.mjs`).

## [0.2.13-preview] - 2027-01-02

### Added

- 2027-01-02: **`FSharpWasmRuntime.Secrets`** (fsharp-wasm-core#57): `Browser.Sealing.cipher key` is the `Cipher` of `FSharp.Wasm.Secrets` under the key of an open `Browser.Vault`; `vault.js` has `sealNamed` and
  `openNamed`, in the format that .NET and the module hosts read (`tests/e2e/secrets.mjs`).

### Fixed

- A press on a canvas that reaches below the window no longer scrolls it into view: the module was told another place than the one pressed, and the first click was lost (#32).

## [0.2.11-preview] - 2027-01-02

### Changed

- 2027-01-01: **the Elmish loop is the core's** (`FSharp.Wasm.Elmish`): `Browser.Elmish.Loop` (`run`, `runWith`, `perform`) draws the DOM after every message and carries out what an update asked (`Emit`, `After`, `Call` through the page's services, `Run`); a page that asks for a service it has not is refused, saying which. The eight demos that used `Browser.Elmish.Core` (counter, todo, indexeddb-crud, realtime-pubsub, worker-actor, actor-orchestra, full-dashboard, webgpu-basic) run on it with their page tests unchanged (44 and 10 checks of the page tests, identical output before and after). `Browser.Elmish.Core` stays for whoever names it. The actor-orchestra demo takes FSharp.Wasm.Actors as a package, no longer by a path into the core's checkout (a second copy of the base library was a compile error). `tests/ElmishTests` runs the tests of the loop (7) that need no browser: the tests of `tests/Unit` never had a runner.

## [0.2.5-preview] - 2026-12-29

### Added

- `Browser.Files.pickWithin accept most onFile` (2026-12-28): `pickBytes` for a place that takes only so much; a picture larger than `most` bytes is drawn smaller and becomes a JPEG that fits, so that the photo of a
  paper can be filed (`tests/e2e/files.mjs`, 3 checks more). First user: the documents of fsharp-wasm-teach.
- `runtime/gfx.js` (`mount`): a module that exports `onFinger` is told what points, a finger (1) or a mouse or pen (0), when that changes and before the pointer event of it, and at once where the screen's own pointer is a finger (`pointer: coarse`), so that a tablet draws for a finger from the first frame (2026-12-25; `tests/e2e/keys.mjs`, 2 checks more, which fail without the change).  Opt-in by the export.  First user: the accounting grid, where a finger drags the table and a mouse selects a range.
- **`tools/site.mjs`** (2026-12-26): a static site that works offline, with a content security policy; it was `tools/fw/site.mjs` of fsharp-wasm-core, merged with `tools/pwa.mjs` (one worker, with the
  strategy as an option). Both tools are in the npm package.

## [0.2.0-preview] - 2026-12-25

### Added

- **`FSharpWasmRuntime.Accounts`** (2026-12-25): `Browser.Accounts.ports url`, the browser's Web Crypto and `fetch` behind `FSharp.Wasm.Accounts`.
- **NuGet packages** (2026-12-25): `FSharpWasmRuntime` and `FSharpWasmRuntime.Store` are packable (`build/pack.sh`), with their sources under `fable/` as the other libraries; the host-interop attributes are the package `FSharp.Wasm.Interop` (the project of a checkout of fsharp-wasm-core when `FSHARP_WASM_CORE_DIR` names one) and no longer a copy of `Interop.fs` in this repository (removed).  The release workflow pushes them to nuget.org beside the npm package.  Measured 2026-12-25: the counter demo compiles to the same 34 364 bytes against a core checkout and against the package restored into an empty packages folder.
- The npm package ships the server and the browser of the end-to-end tests as `@fsharp-wasm/runtime/testing`, so that an application's tests need no checkout of this repository.
- `runtime/gfx.js` (`mount`): an **on-screen keyboard** for a canvas application (2026-12-25). A module that exports `keyboard` (0 no, 1 text, 2 a number; asked after a tap of a finger or a pen) gets a field the page does not show, which a phone types into; what is typed arrives as `onText` and `onKey`, composed and corrected words as they stand, and the canvas is moved up when the keyboard covers what was tapped. Opt-in by the export; a mouse changes nothing (`tests/e2e/keys.mjs`, 2 checks more). Checked in Chromium with made events, not yet on a phone.
- `Browser.Channel.join name onMessage` (`runtime/channel.js`, also `@fsharp-wasm/runtime/channel`): a `BroadcastChannel`, messages of text between the tabs and workers of one origin. First user: fsharp-wasm-plan-editor, which keeps two tabs of a document in step over the Ghost protocol.
- `runtime/gfx.js` (`mount`): a module that exports `onChord` also gets the keys that move a caret or take a word away, with Ctrl or Cmd: `Ctrl+Left`, `Ctrl+Right`, `Ctrl+Home`, `Ctrl+End`, `Ctrl+Backspace`, `Ctrl+Delete` (with `Shift+` after `Ctrl+` when Shift is held), under the toolkit's names; a module that does not export it gets nothing, as before. What `FSharp.Wasm.Edit.TextBuf` reads.
- `runtime/gfx.js` (`mount`): an `onKey` that returns a number says whether it took the key (0 leaves it to the browser, so Tab moves the focus on and the canvas is no keyboard trap; anything else takes it), the same for `onWheel` (a page scrolls past a game), and one that returns nothing takes every key and the wheel as before; a module that exports `onBlur` is told when the canvas loses the focus, so that a game lets go of the keys that were held. Both are opt-in by what the module returns or exports (`tests/e2e/keys.mjs`, 4 checks more, 2026-12-19; the three that matter fail without the change). Lumen is the first user.
- `site/demos/widget-editor`: the **widget editor as a design tool** (fsharp-wasm-ide at d8cfb73, graphics at 8fba4b0; `WidgetEditor.wasm`, 423 551 bytes without its names, 192 646 before; measured 2026-12-17): one list of commands that every action is reachable by in several ways (pointer, keys, the toolbar, the context menu, the command palette with its shortcuts shown, `?` for help), rulers and guides, a grid, zoom, align and distribute, layers with an eye and a lock, and the F# it generates. `site/runtime` has the glue it needs (`gfx.js` modifier keys, `files.js` `Browser.Files.pick`). `tests/e2e/demos.mjs` drives it at the coordinates of the new layout (the old ones hit other buttons).
- `Browser.Files.pickBytes accept onFile`: the same for a file that is not text (a DOCX), its bytes (2026-12-24).
- `Browser.Files.pick accept onFile` (`runtime/files.js`): the browser's file dialog, and the chosen file read as UTF-8 text (`onFile fileName text`; nothing is called when the dialog is cancelled). The widget editor opens a document with it. `tests/e2e/files.mjs` chooses a file in Chromium.
- `runtime/gfx.js` (`mount`): a module that exports `onModifiers(mask)` is told which of Shift (1), Ctrl or Cmd (2), Alt (4) and the space bar (8) are held, whenever that changes and before the pointer, wheel or key event that carries it; a module that exports `onChord` gets the chords of an editor (Ctrl or Cmd with A, C, D, G, K, O, S, V, X, 0, 1, 2, plus and minus, with Shift too) as keys named `Ctrl+C`, `Ctrl+Shift+A`, `Ctrl+Plus`, and its right-click menu and middle-button scrolling stay out of the way. Both are opt-in by the export, so no other module changes (`tests/e2e/keys.mjs`, 5 checks, 2026-12-07). An editor needs them for Shift-click, Alt-drag, Ctrl-wheel and the clipboard; a pointer event of the platform says none of it.
- `demos/mining`: the **mining control room** of fsharp-wasm-scada (`Mining.wasm`, 587 KB without its names, 886 KB with them, measured 2026-12-05): one copper concentrator on one canvas, nine pages behind the menu of the gui library's shell (an overview of the whole plant, the five areas with their process pictures and drive faceplates, the ISA-18.2 alarm summary, trends, a simulator), opened with the keys 1 to 9 or a click; `tests/e2e/mining.mjs` (13 checks: boot, the nine pages by key and by click, the plant's clock, a fault injected and its alarm acknowledged) runs in CI. The gallery and the landing page also list `scada` and `plc`, which had no card; `tests/e2e/site.mjs` counts twenty-two demos.
- `demos/plot`: **Plot**, the charts of fsharp-wasm-graphics (`FSharp.Graphics.Plot` on the data graph; `PlotDemo.wasm`, 224 KB without its names, 354 KB with them, measured 2026-12-05): nine charts on one canvas (revenue with a target line and an annotation, visitors as lines, areas and steps, two axes, bubbles, a donut with a legend, a radar, rings of utilisation, a cash flow as a waterfall, a stream), the pointer lights the mark under it and shows its card, a click on the legend switches a series off, a variant is another chart of the same data, new data and its undo make the marks slide (the inverse patch of the data graph), and a stream appends a sample every 0.8 seconds. `tests/e2e/plot.mjs` drives it in Chromium (35 checks, 3 runs, 0 failed on 2026-12-05): a chart that has arrived makes no canvas call at all in a second, a frame takes 0.4 to 0.5 ms; "the same picture" after a switch or an undo is judged with a tolerance, because a frame that repaints a region is clipped and this Chromium rasterises an antialiased polygon on the edge of a clip a little differently (333 of 720 000 pixels, none far apart; `?fullframes` is identical). Run in CI (`E2E_ROOT=site`).
- `Browser.Canvas.fillLinear`, `strokeLinear`, `fillRadial` and `releaseGradient` (`runtime/canvas.js` `dropGradient`, `runtime/core.js` `handleCount`): a gradient is a handle of the runtime and `linearGradient` never gave it back, so a picture that makes its gradients in every frame leaked one handle per gradient per frame. The three `fill…`/`stroke…` helpers set the style and give the handle back at once (the style keeps the gradient itself); `releaseGradient` is for a gradient that is used more than once. `handleCount` makes a leak measurable: `tests/e2e/demos.mjs` (plc and scada) asserts that the count is steady over 1.5 s of animation.
- `demos/plc`: **PLC — Structured Text**, a programmable controller in the language of CODESYS: `FSharp.Wasm.Plc` (lexer, parser with positions, the types of the standard, scan cycles, the standard function blocks, the process image, forcing, online change) compiled to WasmGC with the page, a text editor with the mistakes underlined by line and column, a watch table with write and force, a trend of the last minute, and a sand sorting plant that the program drives through its outputs. The task runs under the supervisor of `FSharp.Wasm.Actors`: insert a fault and watch it restart and give up. The page is here; the module is built from fsharp-wasm-scada.
- `demos/charts` has four tabs more, the science charts of fsharp-wasm-graphics (`ChartDemo.wasm` is 194 KB without its names now, measured 2026-11-27, with the data graph engine and the layout in it): a scatter coloured by value (400 000 points: a density map, markers and a colour bar when zoomed in), a **live histogram** of a column of a document that grows by 4 000 samples a second (the counts, the bars and the chart are calcs of the data graph; 200 000 samples are appended and counted in 8 ms), a field of 480 x 360 values with its contour lines and a colour bar, and the **data graph of a document as a diagram** (16 nodes, 42 links, laid out in 3 ms; panned and zoomed like a chart). `tests/e2e/charts.mjs` drives all eight tabs in Chromium.
- `runtime/frame.js`: the **page agent of WasmOS** (`window.wasmos`, active only when a page is opened with `?wasmos` inside a frame): it says `up`, answers the shell's numbered messages (a `ping` is one, and a page whose event loop is blocked does not answer), hands over the state in `keep`, gives `restore` back after a restart and reports a trapped module (`crashed`). `demos/wasmos/probe.html` is the Process lab, a page that can trap and hang. `tests/e2e/wasmos.mjs` drives a trap, a hung page (ended by the watchdog after 4.2 s for a budget of 3 s, measured 2026-12-04), a restart and the end of a task (55 checks)

### Changed

- **The handle table is gone** (2026-12-23). Every object of the host that a program holds is a `JsObj` (an externref), as it already was for the canvas: the elements of the page (`Browser.Dom.Element` is `El of JsObj`; `Element.ofObj` wraps one that a callback hands over), the handlers of `Browser.Events` and `Browser.Pointer`, web components, WebSocket, Worker, IndexedDB, the actor processes, the WebGPU device and everything made with it. What a module lets go of is collected by the host, so `Browser.Gpu.releaseShader`, `releaseRenderPipeline`, `releaseComputePipeline` and `releaseBindGroup` are removed (`destroyBuffer` and `destroyTexture` stay: they free the GPU's memory), as are `Browser.Core` (`Handle`, `nil`), `runtime/core.js` (what is left of it, the module's linear memory, is `runtime/memory.js`) and `runtime/workers.js` (a Worker is `new:Worker` and `.postMessage` of the module "global"). `Net.fetchJson` and `postJson` give the parsed value itself (null when the body is not JSON); `Net.wsSend` is the one WebSocket call with JavaScript left, because a send before the connection is open throws in the host. The dom.js functions that were a call of the host (`appendChild`, `setAttribute`, `setTextContent` and the like) are `[<Import(".appendChild", "global")>]` in `Browser.Dom`; `createElement` (SVG namespace), `getValue`, `setStyle`, `scrollIntoView`, `scrollBy` and `morphChildrenOf` remain. The receiver forms of `runtime/global.js` answer `null` where there is nothing. Needs the compiler with the null of a `JsObj` (fsharp-wasm, 2026-12-23).
- `build/build.js` and `build/site.mjs` also publish the further pages of a demo (`probe.html`), not only `index.html`
- The sources of the `scada` and `plc` demos moved to fsharp-wasm-scada (`demos/Scada`, `demos/Plc`, with the drawing code as `FSharp.Wasm.Scada.Hmi`); `build/build.js` compiles them from that checkout (`FSHARP_WASM_SCADA_DIR`, else `../fsharp-wasm-scada`). The pages stay here.
- `build/build.js` fails when a demo does not compile, and removes the half-written module: the compiler writes what it can for a program that does not type check (a `throw` in place of the faulty expression), and the build used to go on with "Build complete" and serve a module that the browser then refused (found 2026-12-04, when a pin lacked `fillLinear`).
- `tests/e2e/demos.mjs` (plc, scada): the number of handles of the runtime is steady over 1.5 s of animation. Measured 2026-12-04: a picture that made its gradients without giving them back left 1 440 handles more in 1.5 s, and two canvases looked up in every frame 375.

## [0.1.0-preview] - 2026-11-27 (and every entry before it)

### Added

- `Browser.Files.download fileName mimeType text` (`runtime/files.js`, also `@fsharp-wasm/runtime/files`): a text handed to the person as a file. The newsletter designer had a click handler for it in its page (`data-download`); a module calls this now. `tests/e2e/files.mjs` takes the download in Chromium: the name, the text as UTF-8, an empty mime type, an empty text.
- `demos/charts`: **Charts**, the chart components of fsharp-wasm-graphics (`ChartDemo.wasm`, 90 KB without its names): a line of ten million samples with spikes one sample wide, a stream of two series at 100 000 samples a second, a density map of five million points and two hundred thousand candles, drawn by the scene graph onto one canvas; zoom about the pointer, drag, a crosshair that reads the data, keys. The page shows what a frame costs and has the benchmark of the pyramid against reading every sample (one frame of a line of ten million samples: 123 to 150 µs, against 12.5 to 14.3 ms, measured 2026-11-26 in headless Chromium without a GPU). `tests/e2e/charts.mjs` drives it (zoom keeps the point under the pointer, a drag moves the data by the distance of the pointer, the spike is on the screen at the widest zoom, a stream grows and is followed, the pyramid and a pass over every sample agree exactly). The sixteenth demo.
- `demos/wasmos`: **WasmOS**, a small desktop that is Windows, macOS, Android or a Linux desktop from one F# program (`WasmOs.wasm`): windows that are dragged, resized, minimised, maximised and closed, a launcher, a menu, and five apps (Notes, Todo, Primes, Task Manager, Settings). The model is pure (`WasmOs.Core`, also run and tested under .NET) and names its effects as data; the module states the DOM and the class of the screen, and the CSS of the page is what makes each system look as it does. The F# project is in [fsharp-wasm-embedded](https://github.com/fsharp-wasm/fsharp-wasm-embedded) (build with `FSHARP_WASM_EMBEDDED_DIR`, or a checkout next to this repository); `tests/e2e/wasmos.mjs` drives it in Chromium (46 checks). The fifteenth demo.
- `Browser.Timing.localMinutes ()` (minutes since midnight in the browser's time zone, for a clock face) and `highNow ()` (`performance.now()`, for timing a computation: `now ()` has whole milliseconds).
- `Browser.Actors` (`runtime/actors.js`): processes as module Web Workers that run the same compiled module as the page. `spawn url onReady onReply onExit` starts one (each callback gets `performance.now()` last), `send` puts a job in its mailbox, `crash` makes it fail by itself (it says that it is exiting and closes), `kill` ends it from outside and nothing more is heard of it. The supervision is not here: it is `FSharp.Wasm.Actors` of fsharp-wasm-core, a pure state machine that the program drives with these effects.
- `demos/actor-orchestra`: an orchestra of four supervised workers for a Monte Carlo estimate of π in 48 chunks, for data scientists: the orchestrator is a pure `FSharp.Wasm.Actors.Pool` (one-for-one, 5 restarts in 10 s, a prefetch of 2 jobs per mailbox, at-least-once with idempotent completion), the GUI is the Elmish loop, the kernel `piHits` is exported by the module the page and every worker run. A worker can be killed or crashed while a run is under way; `tests/e2e/orchestra.mjs` does both and checks that the total of hits equals that of the same chunks computed in order (each counted exactly once), then runs again. The fourteenth demo.
- `runtime/gfx-gpu.js`: the drawing surface of fsharp-wasm-graphics on WebGPU, in place of `gfx.js` and with the same imports (rects and ellipses as signed distances, shadows, a glyph atlas for text, clips in the instance so a frame is one draw call, a texture that stays between frames for partial redraws); what it cannot draw is counted in `gpuStats().unsupported`. `ready(id, { present: false })` and `readPixels()` draw without presenting. `boot` takes `imports` to replace a glue module. `gfx.js` exports `attach` and `FONT`. `?renderer=webgpu` on the accounting demo. `tests/e2e/gpu.mjs` (every feature against Canvas 2D, pixel ratio 1 and 2) and `tests/e2e/gpu-grid.mjs` (the accounting grid on both hosts) run on SwiftShader; docs/webgpu.md says what was measured and what was not.
- `demos/accounting-grid`: the accounting grid of fsharp-wasm-accounting, a million journal lines as a pivot table that folds to its totals, turns and opens the lines behind a cell as a tab (`AccountingGrid.wasm`, 213 KB; build with `FSHARP_WASM_ACCOUNTING_DIR`, or a checkout next to this repository). The thirteenth demo.
- `gfx.js`: `now()`, a clock with fractions of a millisecond (`performance.now()`), for a module that measures what a message or a build costs.
- `Browser.Net.request method url body headers cb` (`runtime/net.js`): one HTTP request of any method, with headers and a body; the answer is the callback's `status` and `body` as text, and a status of 0 when no answer arrived at all (the network failed, CORS refused), so a failure is a value to match on. `get` and `post` are the short forms. `tests/e2e/net.mjs` drives it in Chromium without a compiled module (method, headers, body, an error status, no answer, JSON).
- `gfx.js`: a canvas module gets the editing shortcuts as keys of the toolkit: Ctrl/Cmd+Z arrives as `Undo`, Ctrl/Cmd+Y and Ctrl/Cmd+Shift+Z as `Redo` (the browser's default is prevented for these only; every other chord with Ctrl, Cmd or Alt stays the browser's).
- A sandboxed iframe and the page talk through `Browser.Events.onFrameMessage selector cb` (what the frame says, as JSON text, from that frame only, looked up at each message) and `postToFrame selector json`; `tests/e2e/frames.mjs` drives it in Chromium without a compiled module.
- SVG in the `Browser.Html` DSL: `createElement` makes `svg`, `g`, `path`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `rect` (and a few more) in the SVG namespace, so `el "svg" { … }` draws; the reconciler keeps such an element through a render and updates its attributes (`viewBox` keeps its case), and a class is set as the attribute (an SVG element's `className` is not a string). `tests/e2e/dom.mjs` drives it in Chromium without a compiled module.
- Dragging (`runtime/events.js`, `Browser.Events`, the `Browser.Html` DSL): `onPointerDown` captures the pointer on the element the page has and focuses it, so the moves, the
  release and a key (Escape) come to it wherever the pointer goes; `onPointerMove`, `onPointerUp`, `onPointerCancel`, `onKeyDown` (with the key), `measureSlots`
  (where the `data-slot` elements are now) and `swallowClick` (the browser clicks the pressed element after a drag, also after Escape has ended it: the page swallows that one click).
  `tests/e2e/events.mjs` drives it in Chromium without a compiled module.
- Public benchmarks page (`site/benchmarks/`, [live](https://fsharp-wasm.github.io/fsharp-wasm-runtime/benchmarks/)): the recorded speed reports of Node, Deno, Bun and
  Chromium (table, chart), the size of every module (raw, gzip, brotli) and of every page's first load, the time to download and compile every module under four
  emulated networks (Wi-Fi, 4G, Slow 4G, 3G) and three encodings, the real GitHub Pages host measured with curl (it sends gzip, no brotli), and a button that
  measures the reader's own connection. `tests/e2e/network.mjs` records size.json and network.json (the server of `tests/e2e/lib.mjs` can answer gzip or brotli,
  `E2E_ENCODING`), `demos/bench/report-size.mjs` prints the tables of `docs/benchmarks.md`, `build/benchmarks.mjs` publishes the reports and the manifest
  (`npm run site` runs it). The site test checks the page.
- Benchmarks, rebuilt (`demos/bench`, [`docs/benchmarks.md`](docs/benchmarks.md)): thirteen kernels (Mandelbrot, N-body, spectral norm, matrix
  product, sieve, fannkuch-redux, CRC-32, Collatz, Fibonacci, binary trees, word count, quicksort, list pipeline) in F# and in JavaScript
  with equal results (bit for bit, also for the doubles) before any time counts. The harness (`harness.js`, shared by the page, a worker, Node, Deno
  and Bun) takes a cold call, a warm-up, then samples in alternation until a time budget is spent, and reports median and interquartile range,
  environment, and the module's size, digest, compile and instantiate time. The page (`index.html`, `render.js`) runs it in a worker and draws a
  ranked log-scale bar chart (tooltips, keyboard focus, light and dark, phone width), the table and a JSON download; `run.mjs` is the same from a
  terminal (`--profile quick|standard`, `--only`, `--out`); `report.mjs` turns recorded reports into the tables of the docs.
  `tests/e2e/bench.mjs` drives the page in Chromium. Measured results for Node 24, Deno 2, Bun 1 and Chromium 153 are in `docs/benchmarks/`.
- Scene Gallery demo (`demos/graphics-gallery`): the thirteen scenes of `FSharp.Graphics.Scenes` (shapes, strokes, gradients,
  shadows, transforms, layout, clipping, layers, text, animation, interaction, a dashboard, a stress test) compiled to WasmGC
  from fsharp-wasm-graphics (`demo/FSharp.Graphics.Browser.Gallery`) and drawn onto one canvas. The module announces its
  scenes to the page (`announce` in `runtime/gfx.js` raises a `gfx` event on the canvas), which builds the tabs from them;
  ← → Home End and `#<scene>` links select a scene. It is embedded live on the landing page.
- `runtime/gfx.js`: colour matrices (`matrixBegin` / `matrixValue` / `matrixUse`, an SVG `feColorMatrix` per distinct matrix,
  computed in sRGB) for the grayscale / sepia / invert layers; the frame loop of `mount` pauses while the canvas is off screen.
  Known limit: layer alpha, blur and matrix apply to each drawn shape, not to the composed group (overlapping children of a
  group show through each other).
- GUI Builder demo (now `demos/widget-editor`): the F# project of fsharp-wasm-graphics (a visual editor on the `FSharp.Graphics`
  widget library) compiled to WasmGC and drawn onto one canvas through `runtime/gfx.js`, which also forwards pointer, wheel,
  key and size events to the module. The build compiles it when a checkout of fsharp-wasm-graphics is next to this
  repository (`FSHARP_WASM_GRAPHICS_DIR`), else the committed `site/` module is kept.
- Complete `Browser.*` module set (Core, Dom, Events, Canvas, Components, Net, PubSub, Storage, IndexedDb, Workers, Timing, Gpu, Css, Quotations)
- HTML DSL with computation expressions (F# 10)
- CSS DSL with active patterns
- Minimal Elmish MVU engine
- 9 demo applications (Counter, Todo, Mandelbrot, Web Component, Pub/Sub, IndexedDB, Worker, WebGPU, Dashboard)
- Unit tests (HTML, Elmish, CSS, PubSub)
- Playwright integration tests
- CI/CD pipelines (GitHub Actions)
- Build & release scripts
- Full documentation set
- PicoCSS-styled demo page
- Native Web Components support

### Fixed

- `gfx.js` told the module the wheel in the browser's raw pixels (about 100 to a notch, positive for down); the widgets take notches with positive Y up, as the desktop hosts give them, and move 36 px a notch, so a notch down moved a `ScrollView` or a grid by thousands of pixels and the wrong way. The host converts pixels, lines and pages to notches. Found by measuring the scrolling of the accounting grid.
- Elmish views no longer rebuild the page on every message: the view is built off-document and merged into the live DOM
  (`morphChildrenOf` in `runtime/dom.js`), so a text field keeps focus, caret and selection while typing; children match
  by `data-key` (`key'`) or by position and tag. Event handlers live in per-element slots (`runtime/events.js`) that a
  render updates, and the handles of a merged view are released (they leaked on every render).
- Demo layout: shared `runtime/ui.css` — input and button of a row share height and centre line, action rows are spaced and
  centred, the dashboard's tab bar is no longer spread over the page (its `class'` was dropped by an explicit `yield`).

### Changed

- `src/FSharpWasmRuntime.fsproj` takes the `Fable.Core` stubs of `FSharp.Wasm.Core` when `FSHARP_WASM_CORE_DIR` points at a checkout of fsharp-wasm-core, and keeps its own copy of `Interop.fs` otherwise. A program that uses the runtime and another library of the platform (the canvas client of the Ghost Todo: widgets, the protocol and `Browser.Net`) had two modules named `Fable.Core` and did not compile; the core's copy has everything of this one and the `Export` attribute.
- **`Browser.Net.fetchText`, `fetchJson` and `postJson` take a callback** (`fetchText url (fun text -> …)`). They returned a promise where the F# type promised a value (a module cannot wait for a promise), so no program could have used them, and `postJson` encoded its body a second time. `fetchJson` gives the callback a handle to the parsed value, the nil handle when the body is not JSON.
- The GUI builder demo is the **Widget Editor** of [fsharp-wasm-ide](https://github.com/fsharp-wasm/fsharp-wasm-ide) now
  (`demos/widget-editor`, `WidgetEditor.wasm`; build with `FSHARP_WASM_IDE_DIR`, or a checkout next to this repository); the old
  address `demos/graphics-editor/` forwards to it. `build.js` takes `coreDir` per external demo (where its checkout keeps
  FSharp.Wasm.Core). The scene gallery module is rebuilt on `FSharp.Graphics.Canvas` of fsharp-wasm-graphics. `serve()` of
  `tests/e2e/lib.mjs` takes an optional port.
