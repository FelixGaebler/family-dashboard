#!/bin/bash
# Runs as root after an OS overlay was applied (updater) or synced (scripts/sync-overlay.sh). Must be idempotent.
set -u
need=""; for p in polkitd grim; do dpkg -s "$p" >/dev/null 2>&1 || need="$need $p"; done
[ -z "$need" ] || DEBIAN_FRONTEND=noninteractive apt-get install -y -qq $need >/dev/null || echo "post-update: could not install$need"
getent passwd daydockd >/dev/null || useradd --system --no-create-home --home-dir /var/lib/daydock --shell /usr/sbin/nologin daydockd
usermod -aG netdev,video daydockd   # polkit checks /etc/group membership, not the unit's SupplementaryGroups
[ -d /var/lib/daydock ] && chown -R daydockd:daydockd /var/lib/daydock   # data from the former DynamicUser
chown -R root:root /usr/local/sbin /usr/local/lib/daydock /etc/systemd/system/daydock-* /etc/polkit-1/rules.d 2>/dev/null
systemctl daemon-reload
systemctl enable daydock-thermal.service daydock-app.service daydock-kiosk.service daydock-update.timer daydock-update-request.path >/dev/null 2>&1
systemctl start daydock-update-request.path daydock-update.timer
systemctl restart daydock-thermal.service
udevadm trigger --subsystem-match=backlight --action=add   # apply the backlight group rule without reboot
alsactl restore 2>/dev/null || true
exit 0
