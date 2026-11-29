#!/usr/bin/env bash
# sync-tokens.sh — runtime/tokens.css is the output of FSharp.Wasm.Design (fsharp-wasm-core), copied as it is.
#
#   bash build/sync-tokens.sh            # copy it from a checkout of fsharp-wasm-core (FSHARP_WASM_CORE_DIR, default ../fsharp-wasm-core)
#   bash build/sync-tokens.sh --check    # exit 1 when runtime/tokens.css is not what the checkout has
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="${FSHARP_WASM_CORE_DIR:-$ROOT/../fsharp-wasm-core}/design/tokens.css"
[[ -f "$SRC" ]] || { echo "no $SRC: set FSHARP_WASM_CORE_DIR to a checkout of fsharp-wasm-core" >&2; exit 2; }
if [[ "${1:-}" == "--check" ]]; then
  cmp -s "$SRC" "$ROOT/runtime/tokens.css" || { echo "runtime/tokens.css is not what $SRC has: run build/sync-tokens.sh" >&2; exit 1; }
else
  cp "$SRC" "$ROOT/runtime/tokens.css"; echo "runtime/tokens.css <- $SRC"
fi
