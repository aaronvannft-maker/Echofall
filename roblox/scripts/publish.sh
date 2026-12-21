#!/usr/bin/env bash
# Publie build/echofall.rbxl (format binaire) sur l'expérience Roblox via Open Cloud.
# Usage : scripts/publish.sh [saved|published]   (saved = version enregistrée sans être mise en ligne)
# La clé API n'est jamais dans ce dépôt : le proxy de l'environnement l'ajoute à la requête (en-tête x-api-key).
set -euo pipefail
cd "$(dirname "$0")/.."
TYPE="${1:-saved}"
U=$(node -e "console.log(require('./place.json').universeId)")
P=$(node -e "console.log(require('./place.json').placeId)")
"./.tools/rojo" build default.project.json -o build/echofall.rbxl >/dev/null
# « Server is busy » : le lieu est ouvert dans Studio (édition collaborative) → fermer Studio, ou réessayer.
out=""
for i in 1 2 3; do
  out=$(curl -sS -w '\n%{http_code}' -X POST \
    "https://apis.roblox.com/universes/v1/$U/places/$P/versions?versionType=${TYPE^}" \
    -H "x-api-key: proxy-injected" -H "Content-Type: application/octet-stream" \
    --data-binary @build/echofall.rbxl)
  code=$(tail -n1 <<<"$out"); body=$(sed '$d' <<<"$out")
  [ "$code" = 200 ] && break
  grep -q "busy" <<<"$body" || break
  echo "serveur occupé, nouvel essai dans 60 s…"; sleep 60
done
echo "HTTP $code : $body"
[ "$code" = 200 ] || exit 1
