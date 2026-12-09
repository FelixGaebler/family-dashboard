#!/usr/bin/env bash
# End-to-end test of rootfs-overlay/usr/local/sbin/daydock-update ON the device, with a throwaway key and file:// releases.
# Scenarios: install good 1.0, reject tampered manifest, roll back broken 1.1 + blacklist, ignore blacklisted, up to date.
# Restores the previous app binary and wipes updater state afterwards.
#   scripts/test-updater.sh
set -euo pipefail
cd "$(dirname "$0")/.."
(cd server && CGO_ENABLED=0 GOOS=linux GOARCH=arm GOARM=7 go build -trimpath -ldflags="-s -w -X main.version=1.0" -o ../build/test-daydock-1.0 .)
scp -q -i ~/.ssh/SSH-Key -o IdentitiesOnly=yes build/test-daydock-1.0 rootfs-overlay/usr/local/sbin/daydock-update daydock@daydock.local:/tmp/
cat > "${TMPDIR:-/tmp}/test-updater-remote.sh" <<'EOF'
set -u
T=/tmp/updtest; rm -rf $T; mkdir -p $T/r10 $T/r11
U="bash /tmp/daydock-update"
cp -a /usr/local/bin/daydock $T/orig-bin; rm -rf /var/lib/daydock-update
openssl genpkey -algorithm ed25519 -out $T/key.pem 2>/dev/null; openssl pkey -in $T/key.pem -pubout -out $T/pub.pem
rel(){ # dir version binary
  cp "$3" $1/daydock; s=$(sha256sum $1/daydock | cut -d' ' -f1)
  printf '{"version":"%s","url":"file://%s/daydock","sha256":"%s"}\n' "$2" "$1" "$s" > $1/manifest.json
  openssl pkeyutl -sign -inkey $T/key.pem -rawin -in $1/manifest.json -out $1/manifest.sig; }
conf(){ printf 'UPDATE_URL=file://%s\nUPDATE_PUBKEY=%s/pub.pem\n' "$1" "$T" > $T/conf; }
export DAYDOCK_UPDATE_CONF=$T/conf
pass=0; fail=0; check(){ if eval "$2"; then echo "PASS $1"; pass=$((pass+1)); else echo "FAIL $1"; echo "${out:-}" | sed 's/^/   | /'; ls -l /usr/local/bin/daydock; cat /var/lib/daydock-update/current /var/lib/daydock-update/blacklist 2>&1 | sed 's/^/   state: /'; fail=$((fail+1)); fi; }

rel $T/r10 1.0 /tmp/test-daydock-1.0; conf $T/r10
$U; check "1 install 1.0" '[ "$(cat /var/lib/daydock-update/current)" = 1.0 ] && curl -fs -H "Host: localhost" localhost:8080/api/version | grep -q 1.0'

cp -a $T/r10 $T/rbad; sed -i 's/1.0/9.9/' $T/rbad/manifest.json; conf $T/rbad
out=$($U 2>&1); check "2 tampered manifest refused" 'echo "$out" | grep -q "SIGNATURE INVALID" && [ "$(cat /var/lib/daydock-update/current)" = 1.0 ]'

printf '#!/bin/sh\nexit 1\n' > $T/broken; rel $T/r11 1.1 $T/broken; conf $T/r11
out=$($U 2>&1); check "3 broken 1.1 rolled back + blacklisted" 'grep -qx 1.1 /var/lib/daydock-update/blacklist && [ "$(cat /var/lib/daydock-update/current)" = 1.0 ] && curl -fs -H "Host: localhost" localhost:8080/healthz | grep -q ok'

out=$($U 2>&1); check "4 blacklisted ignored" 'echo "$out" | grep -q blacklisted'
conf $T/r10; out=$($U 2>&1); check "5 same version up to date" 'echo "$out" | grep -q "up to date"'

# restore pre-test state
rm -f /usr/local/bin/daydock; cp -a $T/orig-bin /usr/local/bin/daydock; rm -rf /var/lib/daydock-update $T /tmp/test-daydock-1.0 /tmp/daydock-update
systemctl restart daydock-app; sleep 2; curl -fs -H "Host: localhost" localhost:8080/healthz >/dev/null && echo "restored app ok"
echo "RESULT pass=$pass fail=$fail"; [ $fail = 0 ]
EOF
scripts/remote-root.sh "${TMPDIR:-/tmp}/test-updater-remote.sh"
