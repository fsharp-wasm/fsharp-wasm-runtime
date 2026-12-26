#!/usr/bin/env node
// site.mjs <out> <source[=name]>… — assembles a static site that works offline, for a host that sends no headers of ours (GitHub Pages): files and directories (their *.js, *.wasm, *.css …), copied
// under <out>.
//
// The page (<out>/index.html) gets a content security policy as a <meta> (everything from its own origin: what is typed cannot leave the browser) and the service worker of pwa.mjs over exactly these
// files, network first: a new release is seen at once, the cache answers when there is no network.
import { cp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { isMain, worker } from "./pwa.mjs";

const POLICY = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'";

// sources and documentation beside a module are not part of the site
const skipped = /\.(md|map|ts|fs|fsproj)$/;

export const site = async (out, sources) => {
    await rm(out, { recursive: true, force: true });
    await mkdir(out, { recursive: true });
    for (const source of sources) {
        const [from, named] = source.split("=");
        const name = named ?? ((await stat(from)).isDirectory() ? "." : basename(from));
        await cp(from, join(out, name), { recursive: true, filter: (path) => !skipped.test(path) });
    }
    const page = join(out, "index.html");
    const html = await readFile(page, "utf8").catch(() => { throw new Error(`no index.html among: ${sources.join(" ")}`); });
    if (!/<head[^>]*>/i.test(html) || !html.includes("</body>")) throw new Error("index.html needs a <head> and a </body>");
    await writeFile(page, html
        .replace(/<head[^>]*>/i, (open) => `${open}\n  <meta http-equiv="Content-Security-Policy" content="${POLICY}">`)
        .replace("</body>", '  <script src="./register-sw.js"></script>\n</body>'));
    await writeFile(join(out, "register-sw.js"), "navigator.serviceWorker?.register('./sw.js');\n");
    return worker(out, { fresh: true });
};

if (isMain(import.meta.url)) {
    const [out, ...sources] = process.argv.slice(2);
    if (!out || !sources.length) { console.error("usage: site.mjs <out> <source[=name]>…"); process.exit(1); }
    console.log(`site: ${out} (${(await site(out, sources)).length} entries)`);
}
