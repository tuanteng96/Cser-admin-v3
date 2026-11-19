#!/usr/bin/env bash
set -e

cd "$(dirname "$0")/.."

if ! node -e 'const major = Number(process.versions.node.split(".")[0]); process.exit(!((major === 18 || major >= 20) && typeof require("node:crypto").getRandomValues === "function"))' 2>/dev/null; then
    export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
    if [ ! -s "$NVM_DIR/nvm.sh" ]; then
        echo "Install Node.js 24 or install nvm and run 'nvm install' in points-admin." >&2
        exit 1
    fi
    # npm run can export the prefix of the old Node installation.
    unset npm_config_prefix
    . "$NVM_DIR/nvm.sh" --no-use
    nvm use --silent || { echo "Run 'nvm install' in points-admin, then retry." >&2; exit 1; }
fi

exec node node_modules/vite/bin/vite.js "$@"
