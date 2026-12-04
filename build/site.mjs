#!/usr/bin/env node
/**
 * Publish the built demos into site/ — the folder GitHub Pages serves.
 *
 *   node build/build.js && node build/site.mjs
 *
 * site/ holds the landing page (index.html, hand-written) and the *prebuilt* demos, so deploying it needs no
 * compiler: the .wasm files are committed.  Only what a browser needs is copied — each demo's page, its .wasm and its
 * scripts, plus the shared runtime glue — never the compiler's side products (.wat, WIT, embedded components).  The modules are copied without their name section.
 */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const DIST = join(ROOT, "dist");
const SITE = join(ROOT, "site");

if (!existsSync(join(DIST, "demos"))) {
    console.error("✗ dist/ is empty — run: node build/build.js");
    process.exit(1);
}

// refuse to replace the published site with a broken build: every demo must have its .wasm
const incomplete = readdirSync(join(DIST, "demos"))
    .filter((demo) => !readdirSync(join(DIST, "demos", demo)).some((f) => f.endsWith(".wasm") && !/-(embedded|component)\.wasm$/.test(f)));
if (incomplete.length > 0) {
    console.error(`✗ no .wasm in dist/demos/${incomplete.join(", dist/demos/")} — the build failed; site/ was left as it is`);
    process.exit(1);
}

// pages (a demo's own, and the programs that WasmOS hosts: `probe.html`), scripts and modules
const deployable = (file) =>
    file.endsWith(".html") || file.endsWith(".js") || (file.endsWith(".wasm") && !/-(embedded|component)\.wasm$/.test(file));

// a demo this build skipped (its project is in another repository that was not checked out) keeps its committed files
const carried = existsSync(join(SITE, "demos"))
    ? readdirSync(join(SITE, "demos")).filter((demo) => !existsSync(join(DIST, "demos", demo)))
    : [];
const kept = new Map(carried.map((demo) => [demo, join(SITE, "demos", demo)]));
const stash = join(DIST, ".carried");
for (const [demo, dir] of kept) cpSync(dir, join(stash, demo), { recursive: true });
rmSync(join(SITE, "demos"), { recursive: true, force: true });
rmSync(join(SITE, "runtime"), { recursive: true, force: true });
cpSync(join(DIST, "runtime"), join(SITE, "runtime"), { recursive: true });

let wasm = 0;
for (const demo of readdirSync(join(DIST, "demos"))) {
    const from = join(DIST, "demos", demo), to = join(SITE, "demos", demo);
    mkdirSync(to, { recursive: true });
    for (const file of readdirSync(from).filter(deployable)) {
        cpSync(join(from, file), join(to, file));
        if (file.endsWith(".wasm")) {
            // The name section is for debuggers and profilers; a page does not need it, and it is a third to a half of a small module (measured 2026-11-22).  dist/ keeps it.
            execFileSync("wasm-tools", ["strip", "-d", "^name$", join(to, file), "-o", join(to, file)]);
            wasm++;
        }
    }
}
for (const demo of kept.keys()) {
    cpSync(join(stash, demo), join(SITE, "demos", demo), { recursive: true });
    console.log(`  kept the committed demos/${demo} (not built here)`);
}
rmSync(stash, { recursive: true, force: true });
console.log(`✔ site/ updated: ${wasm} wasm modules + runtime glue`);
