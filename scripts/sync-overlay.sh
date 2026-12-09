#!/usr/bin/env bash
# Copy rootfs-overlay/ onto the running device (as root) and (re)start overlay services.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
{ echo 'set -e; echo "'"$(tar -C rootfs-overlay -czf - --no-xattrs . | base64 | tr -d '\n')"'" | base64 -d | tar -C / --no-same-owner -xzf -'
  echo 'chown -R root:root /usr/local/sbin /etc/systemd/system/daydock-*.service /etc/polkit-1/rules.d; command -v pkcheck >/dev/null || DEBIAN_FRONTEND=noninteractive apt-get install -y -qq polkitd >/dev/null'
  echo "systemctl daemon-reload; systemctl enable --now daydock-thermal.service daydock-update.timer; systemctl restart daydock-thermal.service; alsactl restore 2>/dev/null; true"
  echo 'sleep 4; systemctl is-active daydock-thermal; journalctl -u daydock-thermal -b --no-pager -n 3 -o cat'
  echo 'cat /sys/devices/system/cpu/cpu0/cpufreq/scaling_max_freq'; } > "$tmp/apply.sh"
scripts/remote-root.sh "$tmp/apply.sh"
