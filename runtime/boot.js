/**
 * boot.js — shared WASM loader for all fsharp-wasm-runtime demos.
 *
 * Usage (from a demo's index.html):
 *
 *   import { boot } from "../../runtime/boot.js";
 *   boot({ wasm: new URL("Counter.wasm", import.meta.url), entry: "start" });
 *
 * This module:
 *   1. Builds the full import object from all runtime JS glue modules, and from global.js the functions of the host that a module names itself.
 *   2. Instantiates the WASM module via WebAssembly.instantiateStreaming.
 *   3. Calls the named export (e.g. "start", "register") to kick off the demo.
 *   4. Updates #status (if present) with load state.
 */

import * as memoryModule    from "./memory.js";
import * as domModule       from "./dom.js";
import * as eventsModule    from "./events.js";
import * as canvasModule    from "./canvas.js";
import * as netModule       from "./net.js";
import * as cookiesModule   from "./cookies.js";
import * as pubsubModule    from "./pubsub.js";
import * as actorsModule    from "./actors.js";
import * as timingModule    from "./timing.js";
import * as indexeddbModule from "./indexeddb.js";
import * as storageModule   from "./storage.js";
import * as gpuModule       from "./gpu.js";
import * as clipboardModule from "./clipboard.js";
import * as channelModule   from "./channel.js";
import * as audioModule from "./audio.js";
import * as filesModule from "./files.js";
import * as locationModule  from "./location.js";
import * as vaultModule     from "./vault.js";
import * as offlineModule   from "./offline.js";
import * as pointerModule   from "./pointer.js";
import * as locksModule     from "./locks.js";
import * as componentsModule from "./components.js";
import * as gfxModule      from "./gfx.js";
import { globalImports }   from "./global.js";
import { login }           from "./lock.js";

/**
 * Build the WebAssembly import object.
 *
 * The fsharp-wasm compiler generates imports keyed as:
 *   { "runtime/<module>.js": { "<functionName>": <fn>, … }, … }
 * plus two modules of its own:
 *   "wasm:js-string" — the JS String Builtins (provided by the engine, see `builtins` below), through which every
 *                      F# string crosses the boundary as a native JS string;
 *   "fsharp:host"    — the marshalling helpers of the compiler's extern ABI: a function-typed argument arrives as
 *                      `callback(id)` (a JS function that re-enters the module through its `__cb` export), and
 *                      numbers are boxed into `externref` for those calls.
 *
 * Each JS glue module is mapped to its canonical import path.
 */
function buildImports(getInstance, replace = {}) {
    // when the JS function standing for a closure is garbage collected, the module frees the closure's table slot
    const released = new FinalizationRegistry((id) => getInstance().exports.__cbFree(id));
    return {
        ...imports(),
        // what needs no glue: a function of the host that the module names (`[<Import("localStorage.getItem", "global")>]`), see global.js
        global: globalImports(),
        ...replace,
        // `printfn`: the module passes an opaque string and exports `__str_len` / `__str_at` to read it
        "env": {
            consolePrint: (s) => {
                const { __str_len: len, __str_at: at } = getInstance().exports;
                let text = "";
                for (let i = 0, n = len(s); i < n; i++) text += String.fromCharCode(at(s, i));
                console.log(text);
            },
        },
        "fsharp:host": {
            callback: (id) => {
                const f = (...args) => getInstance().exports.__cb(id, ...args);
                released.register(f, id);
                return f;
            },
            i2x: (n) => n,
            f2x: (n) => n,
            x2i: (x) => Number(x) | 0,
            x2f: (x) => Number(x),
            arrLen: (a) => a.length,
            arrGet: (a, i) => a[i],
        },
    };
}

/** The glue modules by the path the compiler imports them under (a page can replace one: see `boot`). */
function imports() {
    return {
        "runtime/dom.js":        domModule,
        "runtime/events.js":     eventsModule,
        "runtime/canvas.js":     canvasModule,
        "runtime/net.js":        netModule,
        "runtime/cookies.js":    cookiesModule,
        "runtime/pubsub.js":     pubsubModule,
        "runtime/actors.js":     actorsModule,
        "runtime/timing.js":     timingModule,
        "runtime/indexeddb.js":  indexeddbModule,
        "runtime/storage.js":    storageModule,
        "runtime/gpu.js":        gpuModule,
        "runtime/clipboard.js":  clipboardModule,
        "runtime/channel.js":    channelModule,
        "runtime/audio.js":      audioModule,
        "runtime/files.js":      filesModule,
        "runtime/location.js":   locationModule,
        "runtime/vault.js":      vaultModule,
        "runtime/offline.js":    offlineModule,
        "runtime/pointer.js":    pointerModule,
        "runtime/locks.js":      locksModule,
        "runtime/components.js": componentsModule,
        "runtime/gfx.js":       gfxModule,
    };
}

/** Engine-provided string functions: `wasm:js-string` is imported by name from the module, no glue object needed. */
const COMPILE_OPTIONS = { builtins: ["js-string"] };

/** The module as a response; a locked build (see lock.js) names it in the page and asks for the login first. */
async function load(wasm, status, opened) {
    const locked = document.querySelector('meta[name="fw-lock"]')?.content;
    if (!locked || !wasm.pathname.endsWith("/" + locked)) return fetch(wasm);
    const response = await fetch(new URL(locked + ".lock", wasm));
    if (!response.ok) return response;
    const sealed = new Uint8Array(await response.arrayBuffer());
    status.hidden = true;
    const bytes = await login(sealed, document.title, opened);
    status.hidden = false;
    return new Response(bytes, { headers: { "content-type": "application/wasm" } });
}

/**
 * Load and start a demo WASM module.
 *
 * @param {object} options
 * @param {URL}    options.wasm   - URL to the .wasm file (use `new URL("X.wasm", import.meta.url)`)
 * @param {string} options.entry  - name of the exported F# function to call after load
 * @param {object} [options.imports] - glue modules to use instead of the ones here, by import path: `{ "runtime/gfx.js": gpuHost }`
 * @param {(instance: WebAssembly.Instance, name: string, password: string) => void} [options.signedIn] - a locked build: called once, after the entry,
 *          with the login that opened the lock, so that an application with accounts of its own need not ask again.  Nothing keeps it.
 * @returns {Promise<WebAssembly.Instance|undefined>} the instance (undefined when loading failed), so a page can
 *          wire events to further exports
 */
export async function boot({ wasm, entry, imports: replace, signedIn }) {
    const statusEl = document.getElementById("status");
    function setStatus(html) { if (statusEl) statusEl.innerHTML = html; }

    setStatus("Loading F# → WasmGC module…");

    try {
        let instance;
        const imports  = buildImports(() => instance, replace);
        let gate;
        const response = await load(wasm, statusEl ?? {}, (...login) => (gate = login));

        if (!response.ok) {
            throw new Error(
                `WASM not found at ${wasm.pathname} — run: npm run build`
            );
        }

        ({ instance } = await WebAssembly.instantiateStreaming(response, imports, COMPILE_OPTIONS));
        memoryModule.setInstance(instance);

        const entryFn = instance.exports[entry];
        if (typeof entryFn !== "function") {
            throw new Error(
                `Export "${entry}" not found in ${wasm.pathname}. ` +
                `Available: ${Object.keys(instance.exports).join(", ")}`
            );
        }

        setStatus(`<strong>✓ Loaded.</strong>`);
        entryFn();
        if (gate) signedIn?.(instance, ...gate);
        return instance;

    } catch (err) {
        // an engine without WasmGC or without the JS String Builtins fails to compile the module
        const unsupported = err instanceof WebAssembly.CompileError || err instanceof WebAssembly.LinkError;
        setStatus(`<strong>✗ Error:</strong> ${err.message}` +
            (unsupported ? "<br><small>This module needs WebAssembly GC and the JS String Builtins: Chrome / Edge 130+ or Firefox 134+.</small>" : ""));
        console.error("[fsharp-wasm-runtime] boot failed:", err);
    }
}
