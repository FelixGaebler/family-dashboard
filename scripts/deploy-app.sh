#!/usr/bin/env bash
# Deploy the app binary to the Surface and restart app + kiosk.
#   scripts/deploy-app.sh [dist/daydock-linux-armv7]
# Device config (weather, calendars): /etc/daydock/daydock.env on the device (WEATHER_LAT=.. WEATHER_LON=.. CALENDAR_URLS=..).
set -euo pipefail
cd "$(dirname "$0")/.."
bin=${1:-dist/daydock-linux-armv7}
file "$bin" | grep -q 'ARM, EABI5' || { echo "not an armv7 binary: $bin"; exit 1; }
scp -q -i ~/.ssh/SSH-Key -o IdentitiesOnly=yes "$bin" daydock@daydock.local:/tmp/daydock.new
printf '%s\n' 'install -m 755 /tmp/daydock.new /usr/local/bin/daydock && rm -f /tmp/daydock.new' \
  'systemctl daemon-reload; systemctl enable --now daydock-app; systemctl restart daydock-app; sleep 2' \
  'systemctl is-active daydock-app; curl -s -o /dev/null -w "local http %{http_code}\n" -H "Host: localhost" http://127.0.0.1:8080/' \
  'mkdir -p /etc/daydock; echo http://localhost:8080 > /etc/daydock/kiosk-url; systemctl restart daydock-kiosk' > "${TMPDIR:-/tmp}/deploy-app.sh"
scripts/remote-root.sh "${TMPDIR:-/tmp}/deploy-app.sh"
