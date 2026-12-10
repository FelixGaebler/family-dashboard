#!/usr/bin/env bash
# End-to-end test of rootfs-overlay/usr/local/sbin/daydock-update ON the device, with a throwaway key and file:// releases.
# Scenarios: install good 1.0, reject tampered manifest, roll back broken 1.1 + blacklist, ignore blacklisted, up to date.
# Restores the previous app binary and wipes updater state afterwards.
#   scripts/test-updater.sh
set -euo pipefail
cd "$(dirname "$0")/.."
# TARGET=docker runs the same scenarios in a local container (fake systemctl, real app binary) when the device is away.
if [ "${TARGET:-device}" = docker ]; then
  (cd server && CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -trimpath -ldflags="-s -w -X main.version=1.0" -o ../build/test-daydock-1.0 .)
else
  (cd server && CGO_ENABLED=0 GOOS=linux GOARCH=arm GOARM=7 go build -trimpath -ldflags="-s -w -X main.version=1.0" -o ../build/test-daydock-1.0 .)
  scp -q -i ~/.ssh/SSH-Key -o IdentitiesOnly=yes build/test-daydock-1.0 rootfs-overlay/usr/local/sbin/daydock-update daydock@daydock.local:/tmp/
fi
cat > "${TMPDIR:-/tmp}/test-updater-remote.sh" <<'EOF'
set -u
T=/tmp/updtest; rm -rf $T; mkdir -p $T/r10 $T/r11
U="bash /tmp/daydock-update"
cp -a /usr/local/bin/daydock $T/orig-bin; rm -rf /tmp/updstate; [ -d /var/lib/daydock-update ] && cp -a /var/lib/daydock-update /tmp/updstate; rm -rf /var/lib/daydock-update   # real state is restored at the end
openssl genpkey -algorithm ed25519 -out $T/key.pem 2>/dev/null; openssl pkey -in $T/key.pem -pubout -out $T/pub.pem
rel(){ # dir version binary  (+ overlay with etc/marker = version; 1.1 also adds etc/new11)
  cp "$3" $1/daydock; s=$(sha256sum $1/daydock | cut -d' ' -f1)
  mkdir -p $1/ov/etc; echo "$2" > $1/ov/etc/marker; [ "$2" = 1.1 ] && touch $1/ov/etc/new11
  tar -C $1/ov -czf $1/overlay.tgz .; o=$(sha256sum $1/overlay.tgz | cut -d' ' -f1)
  printf '{"version":"%s","url":"file://%s/daydock","sha256":"%s","overlay_url":"file://%s/overlay.tgz","overlay_sha256":"%s"}\n' "$2" "$1" "$s" "$1" "$o" > $1/manifest.json
  openssl pkeyutl -sign -inkey $T/key.pem -rawin -in $1/manifest.json -out $1/manifest.sig; }
conf(){ printf 'UPDATE_URL=file://%s\nUPDATE_PUBKEY=%s/pub.pem\n' "$1" "$T" > $T/conf; }
export DAYDOCK_UPDATE_CONF=$T/conf DAYDOCK_ROOT=$T/root; mkdir -p $T/root/etc   # overlay goes to a scratch root
pass=0; fail=0; check(){ if eval "$2"; then echo "PASS $1"; pass=$((pass+1)); else echo "FAIL $1"; echo "${out:-}" | sed 's/^/   | /'; ls -l /usr/local/bin/daydock; cat /var/lib/daydock-update/current /var/lib/daydock-update/blacklist 2>&1 | sed 's/^/   state: /'; fail=$((fail+1)); fi; }

rel $T/r10 1.0 /tmp/test-daydock-1.0; conf $T/r10
$U; check "1 install 1.0 + overlay" '[ "$(cat /var/lib/daydock-update/current)" = 1.0 ] && curl -fs -H "Host: localhost" localhost:8080/api/version | grep -q 1.0 && [ "$(cat $T/root/etc/marker)" = 1.0 ] && grep -q "installiert" /var/lib/daydock-update/status.json'

cp -a $T/r10 $T/rbad; sed -i 's/1.0/9.9/' $T/rbad/manifest.json; conf $T/rbad
out=$($U 2>&1); check "2 tampered manifest refused" 'echo "$out" | grep -q "SIGNATURE INVALID" && [ "$(cat /var/lib/daydock-update/current)" = 1.0 ]'

printf '#!/bin/sh\nexit 1\n' > $T/broken; rel $T/r11 1.1 $T/broken; conf $T/r11
out=$($U 2>&1); check "3 broken 1.1 rolled back (app + overlay) + blacklisted" 'grep -qx 1.1 /var/lib/daydock-update/blacklist && [ "$(cat /var/lib/daydock-update/current)" = 1.0 ] && curl -fs -H "Host: localhost" localhost:8080/healthz | grep -q ok && [ "$(cat $T/root/etc/marker)" = 1.0 ] && [ ! -e $T/root/etc/new11 ] && grep -q zurückgerollt /var/lib/daydock-update/status.json'

out=$($U 2>&1); check "4 blacklisted ignored" 'echo "$out" | grep -q blacklisted'
conf $T/r10; out=$($U 2>&1); check "5 same version up to date" 'echo "$out" | grep -q "up to date"'

# restore pre-test state
rm -f /usr/local/bin/daydock; cp -a $T/orig-bin /usr/local/bin/daydock; rm -rf /var/lib/daydock-update $T /tmp/test-daydock-1.0 /tmp/daydock-update; [ -d /tmp/updstate ] && mv /tmp/updstate /var/lib/daydock-update
systemctl restart daydock-app; sleep 2; curl -fs -H "Host: localhost" localhost:8080/healthz >/dev/null && echo "restored app ok"
echo "RESULT pass=$pass fail=$fail"; [ $fail = 0 ]
EOF
if [ "${TARGET:-device}" = docker ]; then
  cp "${TMPDIR:-/tmp}/test-updater-remote.sh" build/test-updater-remote.sh
  docker run --rm -v "$PWD":/w -w /w debian:trixie-slim bash -c '
    apt-get update -qq >/dev/null && apt-get install -y -qq curl openssl procps >/dev/null 2>&1
    cp build/test-daydock-1.0 /tmp/test-daydock-1.0; cp rootfs-overlay/usr/local/sbin/daydock-update /tmp/
    printf "%s\n" "#!/bin/bash" "if [ \"\$1\" = restart ] && [ \"\$2\" = daydock-app ]; then pkill -f /daydock\$ ; sleep 0.3; DATA_DIR=/tmp/appdata setsid /usr/local/bin/daydock >>/tmp/app.log 2>&1 < /dev/null & sleep 1; fi; exit 0" > /usr/local/bin/systemctl
    chmod +x /usr/local/bin/systemctl; cp /tmp/test-daydock-1.0 /usr/local/bin/daydock; systemctl restart daydock-app
    bash build/test-updater-remote.sh'
  rm -f build/test-updater-remote.sh
else
  scripts/remote-root.sh "${TMPDIR:-/tmp}/test-updater-remote.sh"
fi
