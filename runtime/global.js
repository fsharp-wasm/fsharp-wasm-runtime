/**
 * runtime/global.js — the glue that needs no glue: a module that imports ("global", "localStorage.getItem") is wired to that very function of the host.
 *
 * The F# program names the function it wants, `[<Import("localStorage.getItem", "global")>]`, and the loader looks it up when the module asks for it, so a Web API that takes numbers and strings
 * (and a callback) needs no line of JavaScript here.  The field of the import is
 *
 *   a.b.c       the function `c` of the object `a.b`, called with `a.b` as `this`  (`setTimeout`, `localStorage.getItem`, `Date.now`, `performance.now`)
 *   get:a.b     the property `b` of `a`                                             (`get:location.href`)
 *   set:a.b     assigns to it, one argument                                         (`set:location.href`)
 *
 * It is looked up on first use, not at link time, so a module that imports `localStorage.getItem` still runs where there is no `localStorage` until it calls it (then the error says what is missing).
 * Strings cross as JS strings (the JS String Builtins), a callback as a JS function (`fsharp:host.callback`): that is the marshalling of the compiler, not of this file.
 */

const walk = (path, root) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), root);

/** The function that stands for one import of the module "global". */
function importOf(name, root) {
    const kind = name.startsWith("get:") ? "get" : name.startsWith("set:") ? "set" : "call";
    const path = kind === "call" ? name : name.slice(4);
    const cut = path.lastIndexOf(".");
    const ownerPath = cut < 0 ? "" : path.slice(0, cut);
    const key = path.slice(cut + 1);
    let owner;
    const own = () => {
        owner ??= ownerPath ? walk(ownerPath, root) : root;
        if (owner == null) throw new Error(`import "global" "${name}": ${ownerPath} does not exist here`);
        return owner;
    };
    switch (kind) {
        case "get": return () => own()[key];
        case "set": return (value) => { own()[key] = value; };
        default: return (...args) => {
            const o = own(), f = o[key];
            if (typeof f !== "function") throw new Error(`import "global" "${name}": ${path} is not a function here`);
            return f.apply(o, args);
        };
    }
}

/** The import object of the module "global": a name asked for is made once. */
export function globalImports(root = globalThis) {
    const made = new Map();
    return new Proxy({}, {
        get: (_, name) => typeof name !== "string" ? undefined : (made.get(name) ?? (made.set(name, importOf(name, root)), made.get(name))),
        has: () => true,
    });
}
