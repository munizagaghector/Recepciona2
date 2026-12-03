#!/usr/bin/env bash
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Falta instalar Node.js (https://nodejs.org, version LTS)"; exit 1; }
[ -d node_modules ] || npm install --omit=dev
node --no-warnings server.js
