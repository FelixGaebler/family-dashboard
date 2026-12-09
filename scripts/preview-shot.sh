#!/usr/bin/env bash
# Screenshot the real display showing the dashboard at a preview date: scripts/preview-shot.sh 2026-12-24 out.png
# Temporarily points the kiosk at /?date=..., takes a grim screenshot, restores the normal URL.
set -euo pipefail
cd "$(dirname "$0")/.."
d=$1; out=$2
cat > "${TMPDIR:-/tmp}/preview.sh" <<SH
set -e
command -v grim >/dev/null || DEBIAN_FRONTEND=noninteractive apt-get install -y -qq grim >/dev/null
echo "http://localhost:8080/?date=$d" > /etc/daydock/kiosk-url
systemctl restart daydock-kiosk
for i in \$(seq 30); do sleep 3; sudo -u daydock env XDG_RUNTIME_DIR=/run/user/1000 WAYLAND_DISPLAY=wayland-0 grim /tmp/preview.png 2>/dev/null || continue; [ \$(stat -c %s /tmp/preview.png) -gt 100000 ] && break; done
sleep 12; sudo -u daydock env XDG_RUNTIME_DIR=/run/user/1000 WAYLAND_DISPLAY=wayland-0 grim /tmp/preview.png
echo "http://localhost:8080" > /etc/daydock/kiosk-url
SH
scripts/remote-root.sh "${TMPDIR:-/tmp}/preview.sh" >/dev/null 2>&1
scp -q -i ~/.ssh/SSH-Key -o IdentitiesOnly=yes daydock@daydock.local:/tmp/preview.png "$out"
