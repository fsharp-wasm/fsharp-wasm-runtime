#!/usr/bin/env node
// pwa.mjs <dir> — make the built application in <dir> work offline: write <dir>/sw.js, the worker of runtime/sw.js with the list of the
// files of <dir> and a hash of their contents, so that any change is a new worker.
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** Every file below `dir` that a page can ask for, as paths relative to it, sorted. */
export const files = async (dir) =>
    (await readdir(dir, { recursive: true, withFileTypes: true }))
        .filter((entry) => entry.isFile())
        .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join("/"))
        .filter((path) => path !== "sw.js" && !/\.(wat|wit|map)$/.test(path))
        .sort();

/** Is the module of `url` the program node was started with (also through the link of a package's bin)? */
export const isMain = (url) => Boolean(process.argv[1]) && url === pathToFileURL(realpathSync(process.argv[1])).href;

/** Writes the worker of <dir>.  `fresh`: the network first and the cache only without one; otherwise the cache first, and a new build takes over when the page asks. */
export const worker = async (dir, { fresh = false } = {}) => {
    const names = await files(dir);
    const hash = createHash("sha256");
    for (const name of names) hash.update(name).update("\0").update(await readFile(join(dir, name)));
    const listed = [...(names.includes("index.html") ? ["./"] : []), ...names];
    const template = await readFile(new URL("../runtime/sw.js", import.meta.url), "utf8");
    await writeFile(join(dir, "sw.js"), `const BUILD = "${hash.digest("hex").slice(0, 16)}";\nconst FRESH = ${fresh};\nconst FILES = ${JSON.stringify(listed)};\n${template}`);
    return listed;
};

if (isMain(import.meta.url)) {
    const dir = process.argv[2];
    if (!dir) { console.error("usage: pwa.mjs <dir>"); process.exit(1); }
    console.log(`sw.js: ${(await worker(dir)).length} files held offline`);
}
