#!/usr/bin/env bash
# assemble.sh <dir> — the npm package @fsharp-wasm/runtime, put together in <dir>: the glue (runtime/), the server and browser of the end-to-end tests (testing/) and the site tools (tools/).
# The release packs what this makes; `latest.sh link` of fsharp-wasm-core puts it in an application's node_modules, so that both see the same layout.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
mkdir -p "${1:?usage: assemble.sh <dir>}"
OUT="$(cd "$1" && pwd)"
mkdir -p "$OUT/testing" "$OUT/tools"
cp "$ROOT"/tools/npm-package/{package.json,index.js,README.md} "$ROOT"/{LICENSE,NOTICE} "$OUT/"
cp -r "$ROOT/runtime/." "$OUT/runtime"
cp "$ROOT/tests/e2e/lib.mjs" "$OUT/testing/lib.mjs"
cp "$ROOT"/tools/{pwa,site}.mjs "$OUT/tools/"
