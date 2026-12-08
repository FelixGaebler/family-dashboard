#!/usr/bin/env bash
# Dev: Next dev server (hot reload) behind the Go backend. Open http://localhost:8080
set -euo pipefail
cd "$(dirname "$0")/.."
(cd web && bun run dev --port 3000) &
trap 'kill 0' EXIT
cd server && go run . -addr :8080 -dev-proxy http://localhost:3000
