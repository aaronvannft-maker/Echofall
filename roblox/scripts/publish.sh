#!/usr/bin/env bash
# Publie build/echofall.rbxlx sur l'expérience Roblox via Open Cloud.
# Usage : scripts/publish.sh [saved|published]   (saved = version enregistrée sans être mise en ligne)
# La clé API n'est jamais dans ce dépôt : le proxy de l'environnement l'ajoute à la requête (en-tête x-api-key).
set -euo pipefail
cd "$(dirname "$0")/.."
TYPE="${1:-saved}"
U=$(node -e "console.log(require('./place.json').universeId)")
P=$(node -e "console.log(require('./place.json').placeId)")
[ -f build/echofall.rbxlx ] || { echo "build manquant : lance scripts/check.sh"; exit 1; }
out=$(curl -sS -w '\n%{http_code}' -X POST \
  "https://apis.roblox.com/universes/v1/$U/places/$P/versions?versionType=${TYPE^}" \
  -H "x-api-key: proxy-injected" -H "Content-Type: application/xml" \
  --data-binary @build/echofall.rbxlx)
code=$(tail -n1 <<<"$out"); body=$(sed '$d' <<<"$out")
echo "HTTP $code : $body"
[ "$code" = 200 ] || exit 1
