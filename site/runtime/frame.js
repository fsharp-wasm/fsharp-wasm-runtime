// frame.js — what a page of the platform starts with: the look of the site (theme.css) and its bar, so that a demo, an editor or a server page does not read as another place.
//
//   <script src="…/runtime/frame.js"></script>                           a page of its own: the bar, the look
//   <script src="…/runtime/frame.js" data-compact data-here="Widget Editor"></script>   an application: a slim bar that names it
//   <script src="…/runtime/frame.js" data-footer></script>                a document: the site's closing lines as well
//
// Inside an <iframe> (the demos embedded in a page, `?embed`) only the look is applied: the page around it has the bar.  The links are the ones in the header of the site
// (src/navigation.ts of fsharp-wasm.github.io); the site is where they lead, and the one place that says what the platform is.
(() => {
    const script = document.currentScript;
    const site = "https://fsharp-wasm.github.io";
    const own = new URL(".", script.src);
    const el = (tag, attrs = {}, ...kids) => {
        const node = Object.assign(document.createElement(tag), attrs);
        node.append(...kids);
        return node;
    };

    document.head.append(el("link", { rel: "stylesheet", href: new URL("theme.css", own).href }));

    // A page that WasmOS (fsharp-wasm-embedded) hosts as a process of its own (`?wasmos` in its address, inside a frame) is a small program with a contract: it says when it is up, answers the shell's
    // messages by their number (so that the kernel knows it is alive: a page whose event loop is blocked does not answer, and the watchdog ends it), hands over the state a page keeps in `window.wasmos.keep`,
    // and says when a module traps.  What a page does with a message (a `ping` is one: the shell asks whether it is alive) is its own business: `window.wasmos.onmessage`, which may return a promise.  The messages are JSON objects (`{ wasmos: 1, type, … }`); the page of the shell is the only one that is heard.
    if (new URLSearchParams(location.search).has("wasmos") && window.parent !== window) {
        const say = (m) => parent.postMessage({ wasmos: 1, ...m }, location.origin);
        const os = (window.wasmos = { keep: () => "", restore: (_state) => {}, onmessage: (_m) => {}, say });
        addEventListener("message", (e) => {
            const m = e.data;
            if (e.source !== parent || m?.wasmos !== 1) return;
            if (m.type === "ask") say({ type: "snapshot", state: String(os.keep()) });
            else if (m.type === "restore") os.restore(m.state);
            else if (m.type === "message") {
                // the shell numbers every message and hands out the next one when this is answered: a handler may be asynchronous, and one that never settles is a page that hangs (the watchdog ends it)
                Promise.resolve().then(() => os.onmessage(m)).then(() => say({ type: "handled", seq: m.seq }), (e) => say({ type: "crashed", why: String(e) }));
            }
        });
        const trapped = (why) => say({ type: "crashed", why: String(why) });
        addEventListener("error", (e) => { if (e.error instanceof WebAssembly.RuntimeError) trapped(e.error.message); });
        addEventListener("unhandledrejection", (e) => { if (e.reason instanceof WebAssembly.RuntimeError) trapped(e.reason.message); });
        addEventListener("load", () => say({ type: "up" }));
    }

    if (new URLSearchParams(location.search).has("embed") || window.top !== window.self) return;

    const links = [["Projects", "/projects"], ["Docs", "/docs"], ["Demos", "/demos"], ["Benchmarks", "/benchmarks"], ["Backend", "/backend"], ["Roadmap", "/docs/roadmap"]];
    const here = script.dataset.here;
    const bar = el("div", { className: "fw-bar" + ("compact" in script.dataset ? " fw-compact" : "") },
        el("a", { className: "fw-brand", href: site + "/", title: "fsharp-wasm.github.io" },
            el("img", { src: new URL("logo.png", own).href, alt: "", width: 28, height: 28 }),
            el("span", {}, el("b", {}, "F#"), el("i", {}, "⚡"), "WasmGC")),
        ...(here ? [el("span", { className: "fw-here" }, here)] : []),
        el("nav", { className: "fw-links", "aria-label": "fsharp-wasm" }, ...links.map(([text, path]) => el("a", { href: site + path }, text))),
        el("a", { className: "fw-gh", href: "https://github.com/fsharp-wasm", target: "_blank", rel: "noopener" }, "GitHub"));

    const foot = el("footer", { className: "fw-foot" },
        "Brought to you by the ", el("a", { href: "https://github.com/fsharp-wasm" }, "fsharp-wasm organization"), ". Apache-2.0. ",
        el("a", { href: site + "/" }, "fsharp-wasm.github.io"));

    const mount = () => {
        document.body.prepend(bar);
        if ("footer" in script.dataset) document.body.append(foot);
    };
    if (document.body) mount(); else addEventListener("DOMContentLoaded", mount, { once: true });
})();
