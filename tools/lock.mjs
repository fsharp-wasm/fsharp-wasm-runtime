#!/usr/bin/env node
// lock.mjs <dir> <module.wasm> — put the built application in <dir> behind a login: <module> is replaced by <module>.lock (runtime/lock.js)
// and index.html says so.  The logins come from the environment, one `name:password` a line in SITE_LOGINS, so that they are in no file
// and in no command line.  Run it before pwa.mjs, which holds what is in <dir>.
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { lock } from "../runtime/lock.js";

/** A password can be tried offline against the file, as often as anyone likes: short ones are refused. */
export const SHORTEST = 12;

export const loginsOf = (text) => {
    const logins = text.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
        const at = line.indexOf(":");
        return { name: line.slice(0, Math.max(at, 0)).trim(), password: line.slice(at + 1) };
    });
    // the message names the line, never what is on it
    logins.forEach(({ name, password }, i) => {
        if (!name) throw new Error(`login ${i + 1}: not of the form name:password`);
        if (password.length < SHORTEST) throw new Error(`login ${i + 1}: the password is shorter than ${SHORTEST} characters`);
    });
    if (logins.length === 0) throw new Error("SITE_LOGINS holds no login");
    return logins;
};

export const lockSite = async (dir, module, logins) => {
    const page = join(dir, "index.html");
    const html = await readFile(page, "utf8");
    if (!html.includes("</head>")) throw new Error(`${page} has no </head>`);
    await writeFile(join(dir, `${module}.lock`), await lock(new Uint8Array(await readFile(join(dir, module))), logins));
    await rm(join(dir, module));
    await writeFile(page, html.replace("</head>", `  <meta name="fw-lock" content="${module}">\n</head>`));
};

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
    const [dir, module] = process.argv.slice(2);
    if (!dir || !module) { console.error("usage: SITE_LOGINS='name:password' lock.mjs <dir> <module.wasm>"); process.exit(1); }
    try {
        const logins = loginsOf(process.env.SITE_LOGINS ?? "");
        await lockSite(dir, module, logins);
        console.log(`${module}: behind ${logins.length} login(s)`);
    } catch (error) {
        console.error(`lock: ${error.message}`);
        process.exit(1);
    }
}
