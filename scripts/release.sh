#!/usr/bin/env bash
# Publish a release: tags vX.Y on main and pushes the tag; GitHub Actions builds, signs and publishes it (ADR 0004).
# Devices install it during the next nightly update window. Every fix needs a new number (failed versions are blacklisted).
#   scripts/release.sh 1.2
set -euo pipefail
cd "$(dirname "$0")/.."
V=${1:?usage: scripts/release.sh X.Y}
[[ $V =~ ^[0-9]+\.[0-9]+$ ]] || { echo "version must be X.Y"; exit 1; }
[ "$(git branch --show-current)" = main ] || { echo "not on main"; exit 1; }
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "uncommitted changes"; exit 1; }
git fetch -q origin
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || { echo "main not pushed / not up to date"; exit 1; }
git rev-parse -q --verify "refs/tags/v$V" >/dev/null && { echo "tag v$V exists"; exit 1; }
git tag -a "v$V" -m "DayDock $V"
git push origin "v$V"
echo "tagged v$V; watch: gh run watch \$(gh run list -w release -L1 --json databaseId -q '.[0].databaseId')"
