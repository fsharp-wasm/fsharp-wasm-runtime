#!/usr/bin/env node

/**
 * fsharp-wasm-runtime build script
 *
 * Compiles every demo project to its own WebAssembly module:
 *
 *   dist/
 *     runtime/          ← JS glue (copied from runtime/)
 *     demos/
 *       canvas-mandelbrot/  Mandelbrot.wasm + Mandelbrot.wat
 *       counter/            Counter.wasm + Counter.wat
 *       todo/               Todo.wasm + Todo.wat
 *       …
 *     index.html                  demo gallery
 *     demos/<name>/index.html    per-demo pages
 *
 * Each demo is a separate .fsproj that references the shared runtime via
 * <ProjectReference> — exactly how a real user would consume this library.
 *
 * Usage:
 *   node build/build.js [--demo <name>]
 *
 * Requires the fsharp-wasm compiler (see resolveFable below for how it is found).
 * Run `bash prerequisites.sh` to check your setup.
 */

import { execSync } from "child_process";
import { cpSync, mkdirSync, existsSync, rmSync, readdirSync, copyFileSync, readFileSync, writeFileSync, chmodSync } from "fs";
import { createHash } from "crypto";
import { resolve, join, dirname } from "path";

const ROOT    = resolve(import.meta.dirname, "..");
const DIST    = resolve(ROOT, "dist");
const RUNTIME = resolve(ROOT, "runtime");
const DEMOS   = resolve(ROOT, "demos");

// ── Compiler resolution ──────────────────────────────────────────────────────

const HOME = process.env.HOME || process.env.USERPROFILE || "";

/**
 * Resolve the fsharp-wasm compiler: `tools/FSharp.Wasm.Cli` of the fsharp-wasm repository.
 *
 * Resolution order (first hit wins):
 *  1. FSHARP_WASM_BIN   — the self-contained `fsharp-wasm` executable of a release
 *  2. FSHARP_WASM_VERSION (or a `.fsharp-wasm-version` file) — a release tag, e.g. v0.1.0-experimental: its binary is
 *     downloaded once from the fsharp-wasm releases into ~/.cache/fsharp-wasm and checked against SHA256SUMS
 *     (FSHARP_WASM_RELEASE_BASE overrides the download URL prefix)
 *  3. FSHARP_WASM_CLI   — a built FSharp.Wasm.Cli (fsharp-wasm.dll): fastest, no rebuild per demo
 *  4. FSHARP_WASM_DIR   — a fsharp-wasm checkout (`dotnet run` on its CLI project)
 *  5. a checkout found next to this repository (`../fsharp-wasm`)
 *  6. FSHARP_WASM_FABLE — an explicit `fable`-style binary
 *
 * There is deliberately NO fallback to a `fable` on PATH: that is whatever Fable happens to be installed — upstream
 * Fable and old builds of this backend report the same version — and its WasmGc output is not this compiler's.
 *
 * The CLI needs the patched F# compiler (vendor/fsharp of fsharp-wasm) as FSHARP_COMPILER; it is set here when the
 * checkout has it built.
 */

const CLI_PROJECT = ["tools", "FSharp.Wasm.Cli", "FSharp.Wasm.Cli.fsproj"];

function findCheckout() {
    const fromEnv = process.env.FSHARP_WASM_DIR;
    const candidates = [
        fromEnv,
        resolve(ROOT, ".."),
        resolve(ROOT, "..", ".."),
        resolve(ROOT, "..", "fsharp-wasm"),
    ].filter(Boolean);
    return candidates.find((dir) => existsSync(join(dir, ...CLI_PROJECT)));
}

const RELEASE_BASE = process.env.FSHARP_WASM_RELEASE_BASE ?? "https://github.com/fsharp-wasm/fsharp-wasm/releases/download";
const RID = { linux: { x64: "linux-x64" }, darwin: { x64: "osx-x64", arm64: "osx-arm64" }, win32: { x64: "win-x64" } }[process.platform]?.[process.arch];

/** The binary of release `version`, downloaded once and verified against the release's SHA256SUMS. */
async function releaseBinary(version) {
    if (!RID) { console.error(`✗ no fsharp-wasm release binary for ${process.platform}/${process.arch}`); process.exit(1); }
    const dir = join(HOME, ".cache", "fsharp-wasm", version, RID);
    const exe = join(dir, process.platform === "win32" ? "fsharp-wasm.exe" : "fsharp-wasm");
    if (existsSync(exe)) return exe;

    const archive = `fsharp-wasm-${RID}.${process.platform === "win32" ? "zip" : "tar.gz"}`;
    const get = async (name) => {
        const res = await fetch(`${RELEASE_BASE}/${version}/${name}`);
        if (!res.ok) throw new Error(`${RELEASE_BASE}/${version}/${name}: HTTP ${res.status}`);
        return Buffer.from(await res.arrayBuffer());
    };
    console.log(`  downloading fsharp-wasm ${version} (${RID})…`);
    const bytes = await get(archive);
    const sums = (await get("SHA256SUMS")).toString().split("\n").map((l) => l.trim().split(/\s+/));
    const expected = sums.find(([, name]) => name?.replace(/^\*/, "") === archive)?.[0];
    const actual = createHash("sha256").update(bytes).digest("hex");
    if (expected !== actual) { console.error(`✗ ${archive}: SHA-256 ${actual} does not match the release's ${expected ?? "(no entry)"}`); process.exit(1); }

    mkdirSync(dir, { recursive: true });
    const file = join(dir, archive);
    writeFileSync(file, bytes);
    execSync(`tar -xf "${file}" -C "${dir}"`, { stdio: "inherit" });
    rmSync(file);
    if (process.platform !== "win32") chmodSync(exe, 0o755);
    return exe;
}

async function resolveFable() {
    const bin = process.env.FSHARP_WASM_BIN;
    if (bin) {
        if (!existsSync(bin)) { console.error(`✗ FSHARP_WASM_BIN does not exist: ${bin}`); process.exit(1); }
        console.log(`  fsharp-wasm (release binary)  [${bin}]`);
        return { mode: "bin", exe: bin };
    }
    const pinned = join(ROOT, ".fsharp-wasm-version");
    const version = process.env.FSHARP_WASM_VERSION ?? (existsSync(pinned) ? readFileSync(pinned, "utf8").trim() : "");
    if (version) {
        const exe = await releaseBinary(version);
        console.log(`  fsharp-wasm ${version}  [${exe}]`);
        return { mode: "bin", exe };
    }

    const cliDll = process.env.FSHARP_WASM_CLI;
    if (cliDll) {
        if (!existsSync(cliDll)) { console.error(`✗ FSHARP_WASM_CLI does not exist: ${cliDll}`); process.exit(1); }
        console.log(`  fsharp-wasm CLI (prebuilt)  [${cliDll}]`);
        return { mode: "dll", cliDll };
    }

    const checkout = findCheckout();
    if (checkout) {
        const cliProj = join(checkout, "tools", "FSharp.Wasm.Cli");
        const fsc = join(checkout, "vendor", "fsharp", "artifacts", "bin", "fsc", "Release", "net10.0", "fsc.dll");
        if (!process.env.FSHARP_COMPILER && existsSync(fsc)) process.env.FSHARP_COMPILER = fsc;
        console.log(`  fsharp-wasm CLI (dotnet run)  [${cliProj}]`);
        if (!process.env.FSHARP_COMPILER)
            console.warn("  ⚠  FSHARP_COMPILER is not set: the CLI needs the patched F# compiler (vendor/fsharp/artifacts/bin/fsc/Release/net10.0/fsc.dll)");
        return { mode: "dotnet", cliProj };
    }

    const explicit = process.env.FSHARP_WASM_FABLE;
    if (explicit) {
        const r = tryFable(explicit);
        if (r) { console.log(`  fable ${r.ver}  [${r.bin}]`); return r; }
    }

    console.error("\n✗ the fsharp-wasm compiler was not found.");
    console.error("  Use a release of https://github.com/fsharp-wasm/fsharp-wasm:");
    console.error("    export FSHARP_WASM_VERSION=v0.1.0-experimental         # downloaded once, checked against SHA256SUMS");
    console.error("    export FSHARP_WASM_BIN=/path/to/fsharp-wasm            # or an unpacked release");
    console.error("  or a checkout:");
    console.error("    export FSHARP_WASM_DIR=/path/to/fsharp-wasm            # runs tools/FSharp.Wasm.Cli");
    console.error("  (a `fable` on PATH is NOT used: it is not necessarily this compiler)");
    process.exit(1);
}

// ── Demo registry ────────────────────────────────────────────────────────────
//
// Each entry describes one demo:
//   fsproj   — path to the .fsproj (relative to ROOT)
//   outDir   — where the .wasm lands in dist/
//   title    — display name for the gallery
//   desc     — one-sentence description

const ALL_DEMOS = [
    {
        name:   "canvas-mandelbrot",
        fsproj: "demos/canvas-mandelbrot/Mandelbrot.fsproj",
        title:  "Mandelbrot — Canvas",
        desc:   "Pure F# escape-time algorithm compiled to WasmGC, rendering to a 2D canvas.",
    },
    {
        // The F# projects live in fsharp-wasm-scada (the HMI library, the alarms, the soft PLC); this repo holds the pages.  Built when a checkout is found next to this one (or FSHARP_WASM_SCADA_DIR).
        name:   "scada",
        repo:   "fsharp-wasm-scada",
        repoEnv: "FSHARP_WASM_SCADA_DIR",
        project: "demos/Scada",
        coreDir: "lib/fsharp-wasm-core",
        title:  "SCADA — four plants",
        desc:   "A control room drawn from F#: an ore crushing circuit, a corrugated board line, a bottle washing and filling line and a sand sorting plant, with animated process pictures, limits, and ISA-18.2 alarms.",
    },
    {
        // The second control room of the same repository: one plant, many pages (an overview, five areas, alarms, trends, a simulator), the menu of the gui library's shell around them.
        name:   "mining",
        repo:   "fsharp-wasm-scada",
        repoEnv: "FSHARP_WASM_SCADA_DIR",
        project: "demos/Mining",
        coreDir: "lib/fsharp-wasm-core",
        title:  "Mining control room — fsharp-wasm-scada",
        desc:   "The control room of a copper concentrator on one canvas: an overview of the whole plant, a page for each area with its process picture and drive faceplates, the ISA-18.2 alarm summary, trends and a simulator, switched from a menu that shows where alarms wait.",
    },
    {
        name:   "plc",
        repo:   "fsharp-wasm-scada",
        repoEnv: "FSHARP_WASM_SCADA_DIR",
        project: "demos/Plc",
        coreDir: "lib/fsharp-wasm-core",
        title:  "PLC — Structured Text",
        desc:   "A soft PLC for IEC 61131-3 Structured Text, compiled to WasmGC with the page: scan cycles, standard function blocks, process image, forcing, online change, and a supervisor that restarts a task that faults. It drives a sand sorting plant.",
    },
    {
        name:   "canvas-draw",
        fsproj: "demos/canvas-draw/CanvasDraw.fsproj",
        title:  "Canvas 2D from F#",
        desc:   "The whole of Browser.Canvas: a gradient, transforms, shadow, clip, even-odd fill, curves, dashes, text and a second canvas.",
    },
    {
        name:   "webgpu-direct",
        fsproj: "demos/webgpu-direct/WebGpuDirect.fsproj",
        title:  "WebGPU from F#",
        desc:   "Direct WebGPU through Browser.Gpu: a WGSL render pipeline with a vertex buffer and a uniform, and compute jobs read back as text and through linear memory.",
    },
    {
        name:   "counter",
        fsproj: "demos/counter/Counter.fsproj",
        title:  "Counter — Elmish MVU",
        desc:   "Classic increment / decrement counter using the Browser.Elmish.Core MVU loop.",
    },
    {
        name:   "todo",
        fsproj: "demos/todo/Todo.fsproj",
        title:  "Todo List — Elmish MVU",
        desc:   "Add, complete and remove todos. Full Elmish model-update-view cycle in F#.",
    },
    {
        name:   "realtime-pubsub",
        fsproj: "demos/realtime-pubsub/RealtimePubSub.fsproj",
        title:  "Realtime PubSub",
        desc:   "Publish/subscribe message bus over a BroadcastChannel, all wired from F#.",
    },
    {
        name:   "indexeddb-crud",
        fsproj: "demos/indexeddb-crud/IndexedDbCrud.fsproj",
        title:  "IndexedDB CRUD",
        desc:   "Create, read, update and delete records in the browser's IndexedDB from F#.",
    },
    {
        name:   "worker-actor",
        fsproj: "demos/worker-actor/WorkerActor.fsproj",
        title:  "Worker Actor",
        desc:   "F# actor pattern running inside a Web Worker, communicating via message passing.",
    },
    {
        name:   "actor-orchestra",
        fsproj: "demos/actor-orchestra/ActorOrchestra.fsproj",
        title:  "Actor Orchestra",
        desc:   "An Erlang-style orchestra for data scientists: a supervised pool of Web Workers, mailboxes, a pure orchestrator and an Elmish loop; kill a worker mid-run and every chunk is still counted once.",
    },
    {
        name:   "web-component",
        fsproj: "demos/web-component/WebComponent.fsproj",
        title:  "Web Component",
        desc:   "A custom element <fs-counter> defined entirely in F# via Browser.Components.",
    },
    {
        name:   "webgpu-basic",
        fsproj: "demos/webgpu-basic/WebGpuBasic.fsproj",
        title:  "WebGPU Basic",
        desc:   "GPU compute pipeline bootstrapped from F# using the Browser.Gpu bindings.",
    },
    {
        name:   "bench",
        fsproj: "demos/bench/Bench.fsproj",
        title:  "Benchmark — F# vs JavaScript",
        desc:   "Thirteen compute kernels, once as F# compiled to WasmGC and once as JavaScript, timed in your browser with a chart, spreads and a JSON export.",
    },
    {
        name:   "full-dashboard",
        fsproj: "demos/full-dashboard/Dashboard.fsproj",
        title:  "Full Dashboard",
        desc:   "All demos combined in one tabbed dashboard to stress-test the complete runtime.",
    },
    {
        // The F# project lives in ANOTHER repository (fsharp-wasm-ide); this repo holds its page and the glue (runtime/gfx.js).
        // Built when a checkout is found next to this one (or FSHARP_WASM_IDE_DIR); otherwise skipped, and the committed
        // site/ keeps the prebuilt module.  coreDir: where that checkout keeps FSharp.Wasm.Core (FSHARP_WASM_CORE_DIR).
        name:   "widget-editor",
        repo:   "fsharp-wasm-ide",
        repoEnv: "FSHARP_WASM_IDE_DIR",
        project: "src/WidgetEditor.Browser",
        coreDir: "lib/fsharp-wasm-core",
        title:  "Widget Editor — fsharp-wasm-ide",
        desc:   "A visual editor for FSharp.Graphics widget layouts, written in F# and drawn by the module onto one canvas.",
    },
    {
        // The F# project lives in fsharp-wasm-accounting; this repo holds its page.  Built when a checkout is found next to this one (or FSHARP_WASM_ACCOUNTING_DIR).
        name:   "accounting-grid",
        repo:   "fsharp-wasm-accounting",
        repoEnv: "FSHARP_WASM_ACCOUNTING_DIR",
        project: "src/Accounting.Browser",
        coreDir: "lib/fsharp-wasm-core",
        title:  "Accounting grid — fsharp-wasm-accounting",
        desc:   "A ledger of a million journal lines as a pivot table that folds to its totals, turns, and opens the lines behind a cell as a tab; the budget is written with numbers and formulas, every step is on a tape; drawn onto one canvas.",
    },
    {
        // The second application of fsharp-wasm-accounting.  It goes into site/ (with its card and its count in tests/e2e/site.mjs) once the release it is built on is out.
        name:   "forecast",
        repo:   "fsharp-wasm-accounting",
        repoEnv: "FSHARP_WASM_ACCOUNTING_DIR",
        project: "src/Forecast.Browser",
        title:  "Forecast — fsharp-wasm-accounting",
        desc:   "Three years of profit, balance sheet and cash from a few drivers: scenarios, a budget that is reviewed and approved, actuals against it; drawn onto one canvas, made for a phone.",
    },
    {
        // The F# project lives in fsharp-wasm-saas; this repo holds its page.  Built when a checkout is found next to this one (or FSHARP_WASM_SAAS_DIR).
        name:   "saas",
        repo:   "fsharp-wasm-saas",
        repoEnv: "FSHARP_WASM_SAAS_DIR",
        project: "src/Saas.Browser",
        coreDir: "lib/fsharp-wasm-core",
        title:  "SaaS boilerplate — fsharp-wasm-saas",
        desc:   "Sign-in with roles, a workspace shell, a dashboard, a data view of 1 800 customers (sort, filter, CSV export), plans and settings: a product written in F# on the gui library and drawn onto one canvas.",
    },
    {
        // The F# project lives in fsharp-wasm-ecommerce; this repo holds its page.  Built when a checkout is found next to this one (or FSHARP_WASM_ECOMMERCE_DIR).
        name:   "storefront",
        repo:   "fsharp-wasm-ecommerce",
        repoEnv: "FSHARP_WASM_ECOMMERCE_DIR",
        project: "src/Storefront.Browser",
        coreDir: "lib/fsharp-wasm-core",
        title:  "Storefront and cockpit — fsharp-wasm-ecommerce",
        desc:   "A shop whose furniture is configured (rules between the choices, a price that follows), a cart with promotion codes, the order, and the cockpit that lists the orders and moves them on.",
    },
    {
        // The F# project lives in fsharp-wasm-embedded (the universal shell); this repo holds its page.  Built when a checkout is found next to this one (or FSHARP_WASM_EMBEDDED_DIR).
        name:   "wasmos",
        repo:   "fsharp-wasm-embedded",
        repoEnv: "FSHARP_WASM_EMBEDDED_DIR",
        project: "demos/wasmos/Browser",
        title:  "WasmOS — fsharp-wasm-embedded",
        desc:   "One F# program, four systems: a small desktop with windows, a launcher and five apps that looks like Windows, macOS, Android or a Linux desktop.",
    },
    {
        // The second module of the same repository: the scenes of FSharp.Graphics.Scenes, selected from the page.
        name:   "graphics-gallery",
        repo:   "fsharp-wasm-graphics",
        repoEnv: "FSHARP_WASM_GRAPHICS_DIR",
        project: "demo/FSharp.Graphics.Browser.Gallery",
        title:  "Scene Gallery — fsharp-wasm-graphics",
        desc:   "Thirteen scenes of the FSharp.Graphics library — shapes, gradients, shadows, text, animation, interaction — drawn onto one canvas.",
    },
    {
        // The chart components of FSharp.Graphics.Charts: eight charts on one canvas (four of them the science charts, one on the data graph), with the benchmark of the pyramid on the page.
        name:   "charts",
        repo:   "fsharp-wasm-graphics",
        repoEnv: "FSHARP_WASM_GRAPHICS_DIR",
        project: "demo/FSharp.Graphics.Browser.Charts",
        title:  "Charts — fsharp-wasm-graphics",
        desc:   "Ten million samples, a live stream, five million points as a density map and 200 000 candles, and the science charts: a scatter by value, a live histogram on the data graph, a field with contours and the data graph as a diagram. A frame costs the pixels, not the points.",
    },
    {
        // The charts of FSharp.Graphics.Plot on the data graph: nine charts and six figures on one canvas; new data, an undo and a stream slide the marks to their new places.
        name:   "plot",
        repo:   "fsharp-wasm-graphics",
        repoEnv: "FSHARP_WASM_GRAPHICS_DIR",
        project: "demo/FSharp.Graphics.Browser.Plot",
        title:  "Plot — fsharp-wasm-graphics",
        desc:   "Bars, lines, areas, scatter, bubbles, pie, donut, radar, gauges, funnel, treemap and waterfall from one declarative value, on the data graph: new data, an undo or a sample that arrives makes the chart slide to the new data. Networks, flows, hierarchies, distributions and maps share the same behaviour.",
    },
];

/** The project directory of a demo: in this repository, or in the checkout of the repository it belongs to. */
function demoProjectDir(demo) {
    if (!demo.repo) return dirname(join(ROOT, demo.fsproj));
    const dir = join(demoCheckout(demo), demo.project);
    return existsSync(dir) ? dir : null;
}

/** The checkout of the repository an external demo belongs to. */
function demoCheckout(demo) {
    return process.env[demo.repoEnv] ?? resolve(ROOT, "..", demo.repo);
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function run(cmd, label) {
    console.log(`\n▸ ${label || cmd}`);
    try {
        execSync(cmd, { cwd: ROOT, stdio: "inherit" });
    } catch {
        console.error(`\n✗ Failed: ${cmd}`);
        process.exit(1);
    }
}

function clean() {
    if (existsSync(DIST)) rmSync(DIST, { recursive: true });
    mkdirSync(DIST, { recursive: true });
}

// ── Build steps ──────────────────────────────────────────────────────────────

function copyGlue() {
    console.log("\n▸ Copying JS runtime glue...");
    // runtime/ → dist/runtime/
    cpSync(RUNTIME, join(DIST, "runtime"), { recursive: true });
}

function compileDemos(compiler, demos) {
    const failed = [];
    for (const demo of demos) {
        const projectDir = demoProjectDir(demo);
        if (!projectDir) {
            console.log(`\n▸ F# → WasmGC  [${demo.name}]  skipped: no checkout of ${demo.repo} next to this repository (set ${demo.repoEnv})`);
            continue;
        }
        const outDir = join(DIST, "demos", demo.name);
        mkdirSync(outDir, { recursive: true });
        console.log(`\n▸ F# → WasmGC  [${demo.name}]`);
        const cmd =
            compiler.mode === "bin"    ? `"${compiler.exe}" "${projectDir}" --outDir "${outDir}" --noCache`
          : compiler.mode === "dll"    ? `dotnet "${compiler.cliDll}" "${projectDir}" --outDir "${outDir}" --noCache`
          : compiler.mode === "dotnet" ? `dotnet run -c Release --project "${compiler.cliProj}" -- "${projectDir}" --outDir "${outDir}" --noCache`
          :                              `"${compiler.bin}" "${join(projectDir, "*.fsproj")}" --lang wasmgc -o "${outDir}"`;
        // The layers of the checkout the demo belongs to, unless the caller chose them: one copy of each is built (the variables of tools/fw/env.sh of the core), never the demo's and
        // another one that a library below it carries along as a nested checkout (two Scene types, and the compiler answers a Throw where one meets the other).
        const env = { ...process.env };
        if (demo.repo) {
            const checkout = demoCheckout(demo);
            const layers = { FSHARP_WASM_CORE_DIR: demo.coreDir && join(checkout, demo.coreDir), FSHARP_GRAPHICS_DIR: join(checkout, "lib/graphics") };
            for (const [name, dir] of Object.entries(layers)) if (dir && existsSync(dir)) env[name] ??= dir;
        }
        // a demo that names the core by a project reference (../../../fsharp-wasm-core) gets that same copy from the compiler too, not the one beside the compiler: two of it do not link
        const beside = resolve(ROOT, "..", "fsharp-wasm-core");
        if (existsSync(beside)) env.FSHARP_WASM_CORE_DIR ??= beside;
        try {
            execSync(cmd, { cwd: ROOT, stdio: "inherit", env });
        } catch {
            // the compiler writes what it can even when the program does not type check (a throw in place of the faulty expression): a module that is only half there is not served
            rmSync(outDir, { recursive: true, force: true });
            console.error(`  ✗ ${demo.name} did not compile — see above`);
            failed.push(demo.name);
        }
    }
    if (failed.length > 0) {
        console.error(`\n✗ ${failed.length} demo(s) did not compile: ${failed.join(", ")}`);
        process.exit(1);
    }
}

function copyDemoPages(demos) {
    console.log("\n▸ Copying demo HTML pages...");
    for (const demo of demos) {
        const srcPage = join(DEMOS, demo.name, "index.html");
        const dstDir  = join(DIST, "demos", demo.name);
        if (demo.repo && !demoProjectDir(demo)) continue;      // not built: its page would have no module
        mkdirSync(dstDir, { recursive: true });
        if (existsSync(srcPage)) {
            copyFileSync(srcPage, join(dstDir, "index.html"));
        }
        // scripts that belong to the demo (a Web Worker's source) and further pages (a program that WasmOS hosts, `probe.html`) are served next to its page
        for (const f of readdirSync(join(DEMOS, demo.name)).filter((f) => f.endsWith(".js") || (f.endsWith(".html") && f !== "index.html"))) {
            copyFileSync(join(DEMOS, demo.name, f), join(dstDir, f));
        }
    }
}

function copyGallery() {
    console.log("\n▸ Copying gallery page...");
    const src = resolve(ROOT, "index.html");
    if (existsSync(src)) cpSync(src, join(DIST, "index.html"));
}

// ── CLI arg parsing ──────────────────────────────────────────────────────────

const args  = process.argv.slice(2);
const dFlag = args.indexOf("--demo");
const selectedName = dFlag !== -1 ? args[dFlag + 1] : null;

const demos = selectedName
    ? ALL_DEMOS.filter(d => d.name === selectedName)
    : ALL_DEMOS;

if (selectedName && demos.length === 0) {
    console.error(`✗ Unknown demo: ${selectedName}`);
    console.error(`  Available: ${ALL_DEMOS.map(d => d.name).join(", ")}`);
    process.exit(1);
}

// ── Main ─────────────────────────────────────────────────────────────────────

console.log("═══════════════════════════════════════════════════");
console.log("  fsharp-wasm-runtime — Build");
if (selectedName) console.log(`  (demo filter: ${selectedName})`);
console.log("═══════════════════════════════════════════════════");

const compiler = await resolveFable();

if (!selectedName) clean();
copyGlue();
compileDemos(compiler, demos);
copyDemoPages(demos);
if (!selectedName) copyGallery();

console.log("\n✔ Build complete → dist/");
