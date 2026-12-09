#!/usr/bin/env bash
# Builds the DayDock app: static web export embedded into one Go binary.
# Output: dist/daydock-linux-armv7 (Surface 2) and dist/daydock-<host> (local testing).
set -euo pipefail
cd "$(dirname "$0")/.."

(cd web && bun install --frozen-lockfile && bun run build)
find server/web -mindepth 1 ! -name .gitkeep -delete
cp -R web/out/. server/web/

mkdir -p dist
cd server
go test ./...
# CGO off: pure-Go SQLite, so cross-compiling needs no ARM toolchain. -trimpath for reproducible builds.
CGO_ENABLED=0 GOOS=linux GOARCH=arm GOARM=7 go build -trimpath -ldflags="-s -w -X main.version=${VERSION:-dev}" -o ../dist/daydock-linux-armv7 .
CGO_ENABLED=0 go build -trimpath -o "../dist/daydock-$(go env GOOS)-$(go env GOARCH)" .
ls -lh ../dist
