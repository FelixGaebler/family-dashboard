#!/usr/bin/env bash
# Download pinned artifacts into downloads/ and verify SHA256. Fails on any mismatch.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p downloads
grep -v '^#' scripts/artifacts.sha256 | while read -r sum name url; do
  [ -n "$sum" ] || continue
  f="downloads/$name"
  if [ ! -f "$f" ]; then curl -fSL --retry 3 -o "$f.part" "$url"; mv "$f.part" "$f"; fi
  echo "$sum  $f" | shasum -a 256 -c -
done
