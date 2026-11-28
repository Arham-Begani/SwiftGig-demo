#!/usr/bin/env bash
# Runs SwiftGig with demo data, entirely on this machine: the app and the Firebase
# emulators answer on one port (default 4300). Needs Node 20+ and Java 21+.
#   bash demo/start.sh            then open http://localhost:4300
#   PORT=8000 bash demo/start.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${PORT:-4300}"
export VITE_USE_EMULATORS=true VITE_EMULATOR_HOST=same-origin VITE_BACKEND_URL=

up() { [ "$(curl -s -o /dev/null -w '%{http_code}' "$1" || true)" != "000" ]; }

cd "$ROOT/frontend"
[ -d node_modules ] || npm ci
npx vite build --outDir "$ROOT/demo/.dist" --emptyOutDir

cd "$ROOT"
npx -y firebase-tools@15 emulators:start --project demo-swiftgig --only auth,firestore,storage > "$ROOT/demo/.emulators.log" 2>&1 &
EMULATORS=$!
trap 'kill $EMULATORS 2>/dev/null || true' EXIT
echo "Starting Firebase emulators…"
for _ in $(seq 1 120); do
  up http://127.0.0.1:8080/ && up http://127.0.0.1:9099/ && up http://127.0.0.1:9199/ && break
  kill -0 $EMULATORS 2>/dev/null || { cat "$ROOT/demo/.emulators.log"; exit 1; }
  sleep 1
done
node "$ROOT/demo/seed.mjs"

cd "$ROOT/frontend"
echo "SwiftGig demo on http://localhost:$PORT"
npx vite preview --outDir "$ROOT/demo/.dist" --host 0.0.0.0 --port "$PORT" --strictPort
