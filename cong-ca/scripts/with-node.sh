#!/usr/bin/env bash
set -e

cd "$(dirname "$0")/.."

# .nvmrc alone does not switch Node when a new terminal opens.
if ! node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(!((major === 22 && minor >= 12) || major === 24 || major >= 26))' 2>/dev/null; then
    export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
    if [ ! -s "$NVM_DIR/nvm.sh" ]; then
        echo "Node.js 24 is required. Install Node.js 24 or nvm, then retry." >&2
        exit 1
    fi
    . "$NVM_DIR/nvm.sh" --no-use
    nvm use --silent || { echo "Run 'nvm install' in cong-ca, then retry." >&2; exit 1; }
fi

exec "$@"
