#!/usr/bin/env bash
# Installe les outils épinglés dans roblox/.tools (Linux x86_64).
set -euo pipefail
cd "$(dirname "$0")/.."
T=.tools; mkdir -p "$T"; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
ROJO=7.8.1; LUAU=0.751; LUNE=0.11.2; LSP=1.71.0
get() { curl -sSfL -o "$tmp/$1.zip" "$2" && unzip -oq "$tmp/$1.zip" -d "$tmp/$1"; }
[ -x "$T/rojo" ] || { get rojo "https://github.com/rojo-rbx/rojo/releases/download/v$ROJO/rojo-$ROJO-linux-x86_64.zip"; cp "$tmp/rojo/rojo" "$T/"; }
[ -x "$T/luau-analyze" ] || { get luau "https://github.com/luau-lang/luau/releases/download/$LUAU/luau-ubuntu.zip"; cp "$tmp/luau/luau" "$tmp/luau/luau-analyze" "$T/"; }
[ -x "$T/lune" ] || { get lune "https://github.com/lune-org/lune/releases/download/v$LUNE/lune-$LUNE-linux-x86_64.zip"; cp "$tmp/lune/lune" "$T/"; }
[ -x "$T/luau-lsp" ] || { get lsp "https://github.com/JohnnyMorganz/luau-lsp/releases/download/$LSP/luau-lsp-linux-x86_64.zip"; cp "$tmp/lsp/luau-lsp" "$T/"; }
[ -f "$T/globalTypes.d.luau" ] || curl -sSfL -o "$T/globalTypes.d.luau" "https://raw.githubusercontent.com/JohnnyMorganz/luau-lsp/$LSP/scripts/globalTypes.d.luau"
chmod +x "$T"/rojo "$T"/luau* "$T"/lune
echo "outils prêts : $("$T/rojo" --version), $("$T/lune" --version), luau-lsp $("$T/luau-lsp" --version)"
