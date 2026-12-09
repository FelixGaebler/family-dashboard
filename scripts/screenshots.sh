#!/usr/bin/env bash
# Screenshots of the real app (display + phone views) without the device: app (linux/arm64) + Chromium in a container,
# with sample data (pairing, list items, a local test calendar). Output: build/shots/*.png
#   scripts/screenshots.sh   (after scripts/build-app.sh, which embeds the current web build)
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build/shots
(cd server && CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -trimpath -ldflags="-X main.version=preview" -o ../build/shots/daydock .)
docker run --rm -v "$PWD":/w -w /w node:22-bookworm-slim bash -euc '
  apt-get update -qq >/dev/null && apt-get install -y -qq chromium curl >/dev/null 2>&1
  # fake NetworkManager for the Wi-Fi setup screen
  printf "%s\n" "#!/bin/sh" "case \"\$*\" in *connectivity*) echo full;; *\"wifi list\"*) printf \"*:FRITZ!Box 7590 HS:82:WPA2\\n :Nachbar-WLAN:58:WPA2\\n :Telekom_FON:41:\\n :Gast-Netz:24:WPA2 WPA3\\n\";; esac" > /usr/local/bin/nmcli
  chmod +x /usr/local/bin/nmcli
  T=$(date +%Y%m%d); M=$(date -d tomorrow +%Y%m%d)
  printf "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//t//EN\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART;TZID=Europe/Berlin:${T}T150000\r\nDTEND;TZID=Europe/Berlin:${T}T160000\r\nSUMMARY:Kaffee bei Inge\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:2\r\nDTSTART;TZID=Europe/Berlin:${M}T101500\r\nDTEND;TZID=Europe/Berlin:${M}T110000\r\nSUMMARY:Zahnarzt Dr. Behrens\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n" > /tmp/cal.ics
  node -e "require(\"http\").createServer((q,r)=>r.end(require(\"fs\").readFileSync(\"/tmp/cal.ics\"))).listen(8091)" &
  WEATHER_LAT=52.41 WEATHER_LON=10.41 DATA_DIR=/tmp/data build/shots/daydock -addr 127.0.0.1:8085 >/tmp/app.log 2>&1 &
  sleep 1
  B=http://127.0.0.1:8085; J=(-H "Content-Type: application/json")
  CODE=$(curl -s $B/api/pairing | sed -nE "s/.*code=([A-Z0-9]+).*/\1/p")
  TOKEN=$(curl -s -D - "${J[@]}" -d "{\"code\":\"$CODE\"}" $B/api/pair | sed -nE "s/^Set-Cookie: dd_session=([0-9a-f]+).*/\1/p")
  C=(-b "dd_session=$TOKEN")
  for t in Milch "Brot vom Bäcker" Kaffee; do curl -s -o /dev/null "${C[@]}" "${J[@]}" -d "{\"text\":\"$t\"}" $B/api/lists/shopping; done
  for t in "Rezept abholen" "Holger anrufen"; do curl -s -o /dev/null "${C[@]}" "${J[@]}" -d "{\"text\":\"$t\"}" $B/api/lists/todos; done
  ID=$(curl -s $B/api/lists | sed -nE "s/.*\"id\":\"([0-9a-f]+)\",\"text\":\"Kaffee\".*/\1/p"); curl -s -o /dev/null "${C[@]}" "${J[@]}" -X POST $B/api/lists/shopping/$ID/toggle
  curl -s -o /dev/null "${C[@]}" "${J[@]}" -X PUT -d "{\"calendarUrls\":[\"http://127.0.0.1:8091/cal.ics\",\"https://example.invalid/kaputt.ics\"],\"theme\":{\"mode\":\"light\",\"darkFrom\":\"20:00\",\"darkTo\":\"07:00\"}}" $B/api/admin/settings
  chromium --headless=new --no-sandbox --disable-gpu --hide-scrollbars --remote-debugging-port=9222 about:blank >/dev/null 2>&1 &
  sleep 3
  node scripts/screenshots.mjs "$TOKEN" build/shots
'
ls build/shots/*.png
