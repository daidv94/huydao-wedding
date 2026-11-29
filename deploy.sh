#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v npx >/dev/null 2>&1; then
  echo "npx not found. Install Node.js first." >&2
  exit 1
fi

if ! npx --yes wrangler whoami >/dev/null 2>&1; then
  npx --yes wrangler login
fi

npx --yes wrangler deploy
