#!/usr/bin/env bash
# Vérification complète : export des données, analyse des types (API Roblox), tests Lune, build du lieu.
set -euo pipefail
cd "$(dirname "$0")/.."
T=.tools
node tools/export-data.mjs
"$T/rojo" sourcemap default.project.json -o sourcemap.json
"$T/luau-lsp" analyze --definitions="$T/globalTypes.d.luau" --sourcemap=sourcemap.json src
"$T/lune" run tests/run
mkdir -p build && "$T/rojo" build default.project.json -o build/echofall.rbxlx
echo "✓ tout est vert ($(du -h build/echofall.rbxlx | cut -f1))"
