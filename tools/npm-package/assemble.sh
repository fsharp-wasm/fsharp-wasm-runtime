#!/usr/bin/env bash
# assemble.sh <dir> — the npm package @fsharp-wasm/runtime, made of this checkout in <dir> (replaced).  The one place that says what is in it: release.yml packs
# the folder, and tools/fw/latest.sh of fsharp-wasm-core puts it in an application's node_modules in place of the published one.
set -euo pipefail
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEST="${1:?usage: assemble.sh <dir>}"
rm -rf "$DEST"; mkdir -p "$DEST/testing" "$DEST/tools"
cp "$SRC"/tools/npm-package/{package.json,index.js,README.md} "$SRC"/{LICENSE,NOTICE} "$DEST/"
cp -r "$SRC/runtime" "$DEST/runtime"
cp "$SRC/tests/e2e/lib.mjs" "$DEST/testing/lib.mjs"   # the server and the browser of the end-to-end tests: an application's tests use them
cp "$SRC"/tools/{pwa,site,lock}.mjs "$DEST/tools/"    # an application's build writes its service worker, its whole offline site, or a locked build of it, with them
