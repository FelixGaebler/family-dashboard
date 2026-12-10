#!/usr/bin/env bash
# Build build/daydock-debian13-armhf.img for Surface RT (UEFI boot, see ADR 0001/0002).
#   SSH_PUBKEY_FILE=~/.ssh/id_ed25519.pub [WIFI_ENV=build/wifi.env] scripts/build-debian-image.sh
# build/wifi.env (optional, never committed):  WIFI_SSID='...'  WIFI_PSK='...'
# Stage 1 (slow, cached): generic rootfs tarball build/rootfs.tar  (delete it to rebuild)
# Stage 2 (fast): GPT image = p1 ESP/FAT32 (boot shim, kernel 7.0.1, dtb, cmdline) + p2 ext4 root
set -euo pipefail
cd "$(dirname "$0")/.."
: "${SSH_PUBKEY_FILE:?set SSH_PUBKEY_FILE to your public key}"
grep -qE '^(ssh-ed25519|ssh-rsa|ecdsa-sha2-[a-z0-9-]+) ' "$SSH_PUBKEY_FILE" || { echo "not a public key: $SSH_PUBKEY_FILE"; exit 1; }
scripts/fetch-artifacts.sh >/dev/null
mkdir -p build
cp "$SSH_PUBKEY_FILE" build/authorized_keys
if [ -n "${WIFI_ENV:-}" ]; then cp "$WIFI_ENV" build/.wifi.env; else rm -f build/.wifi.env; fi
# docker needs --privileged only for mmdebstrap's chroot mounts inside the Docker Desktop VM
docker run --rm --privileged --platform linux/arm/v7 -v "$PWD":/w -w /w debian:trixie-slim bash -euo pipefail -c '
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq && apt-get install -y -qq mmdebstrap e2fsprogs dosfstools mtools fdisk unzip uuid-runtime openssl cpio >/dev/null

if [ ! -f build/rootfs.tar ]; then
  PKGS="systemd-sysv,udev,dbus,systemd-resolved,systemd-timesyncd,systemd-repart,systemd-zram-generator,
network-manager,wpasupplicant,wireless-regdb,iw,openssh-server,avahi-daemon,libnss-mdns,
ca-certificates,sudo,curl,iproute2,iputils-ping,procps,less,nano,unattended-upgrades,
alsa-utils,evtest,usbutils,stress-ng,cage,chromium,fonts-dejavu-core,
firmware-libertas,firmware-misc-nonfree,cpio,fdisk,dosfstools,e2fsprogs,polkitd,grim"
  mmdebstrap --arch=armhf --variant=minbase --include="$(echo $PKGS | tr -d " \n")" \
    --components=main,non-free-firmware --skip=cleanup/apt/lists \
    trixie /tmp/rootfs.tar \
    "deb http://deb.debian.org/debian trixie main non-free-firmware" \
    "deb http://deb.debian.org/debian trixie-updates main non-free-firmware" \
    "deb http://security.debian.org/debian-security trixie-security main non-free-firmware"
  # build inside the container FS: the macOS bind mount is case-insensitive (PAM.7 vs pam.7 breaks dpkg)
  cp /tmp/rootfs.tar build/rootfs.tar.part && mv build/rootfs.tar.part build/rootfs.tar
fi

R=/tmp/root; rm -rf $R; mkdir $R; tar -xpf build/rootfs.tar -C $R
ROOT_UUID=$(uuidgen); ESP_UUID=$(uuidgen)

# --- system config ---
echo daydock > $R/etc/hostname
printf "127.0.0.1 localhost\n127.0.1.1 daydock\n::1 localhost ip6-localhost ip6-loopback\n" > $R/etc/hosts
cat > $R/etc/fstab <<EOF
PARTUUID=$ROOT_UUID /         ext4 noatime,commit=60,errors=remount-ro,x-systemd.growfs 0 1
PARTUUID=$ESP_UUID  /boot/efi vfat umask=0077,noatime,nofail 0 2
EOF
mkdir -p $R/boot/efi $R/etc/repart.d $R/etc/systemd/journald.conf.d $R/etc/ssh/sshd_config.d
printf "[Partition]\nType=root\n" > $R/etc/repart.d/50-root.conf   # grow root to fill the disk on first boot
printf "[Journal]\nStorage=persistent\nSystemMaxUse=64M\nMaxRetentionSec=1month\n" > $R/etc/systemd/journald.conf.d/daydock.conf
printf "[zram0]\nzram-size = ram / 2\n" > $R/etc/systemd/zram-generator.conf
ln -sf /usr/share/zoneinfo/Europe/Berlin $R/etc/localtime; echo Europe/Berlin > $R/etc/timezone
ln -sf /run/systemd/resolve/stub-resolv.conf $R/etc/resolv.conf

# SSH: keys only, no root; host keys generated on first boot (never shipped in the image)
printf "PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin no\n" > $R/etc/ssh/sshd_config.d/daydock.conf
rm -f $R/etc/ssh/ssh_host_*
cat > $R/etc/systemd/system/ssh-hostkeys.service <<EOF
[Unit]
Description=Generate SSH host keys on first boot
ConditionPathExists=!/etc/ssh/ssh_host_ed25519_key
Before=ssh.service
[Service]
Type=oneshot
ExecStart=/usr/bin/ssh-keygen -A
[Install]
WantedBy=multi-user.target
EOF
: > $R/etc/machine-id

# user daydock: random password (console/sudo fallback), printed to build/credentials.txt only
PW=$(openssl rand -base64 15)
chroot $R useradd -m -s /bin/bash -G sudo,video,input,audio,render,netdev daydock
echo "daydock:$PW" | chroot $R chpasswd
chroot $R passwd -l root >/dev/null
chroot $R useradd --system --no-create-home --home-dir /var/lib/daydock --shell /usr/sbin/nologin -G netdev,video daydockd   # app service user (polkit checks /etc/group)
install -d -m700 $R/home/daydock/.ssh
install -m600 build/authorized_keys $R/home/daydock/.ssh/authorized_keys
chroot $R chown -R daydock:daydock /home/daydock/.ssh
printf "user: daydock\npassword: %s\n" "$PW" > build/credentials.txt; chmod 600 build/credentials.txt

# Wi-Fi (optional)
if [ -f build/.wifi.env ]; then
  . build/.wifi.env
  f=$R/etc/NetworkManager/system-connections/daydock-wifi.nmconnection
  printf "[connection]\nid=daydock-wifi\ntype=wifi\nautoconnect=true\n[wifi]\nssid=%s\nmode=infrastructure\n[wifi-security]\nkey-mgmt=wpa-psk\npsk=%s\n[ipv4]\nmethod=auto\n[ipv6]\nmethod=auto\n" "$WIFI_SSID" "$WIFI_PSK" > $f
  chmod 600 $f; rm -f build/.wifi.env
fi

cp -a rootfs-overlay/. $R/   # versioned config files (thermal guard, ...)
chroot $R systemctl enable daydock-thermal.service daydock-kiosk.service daydock-app.service daydock-update.timer daydock-update-request.path >/dev/null 2>&1
chroot $R systemctl set-default graphical.target >/dev/null
chroot $R systemctl enable ssh-hostkeys.service systemd-resolved systemd-timesyncd NetworkManager avahi-daemon ssh >/dev/null 2>&1
chroot $R apt-get clean

# --- boot partition (FAT32) ---
rm -rf /tmp/boot && mkdir /tmp/boot && unzip -q downloads/latest-surface-bootpkg.zip -d /tmp/boot
# Firmware-only initrd (no /init): built-in drivers find firmware here before the root fs is mounted.
# Needed on Surface 2: Wi-Fi 88W8897 and USB (XUSB) firmware are not embedded in the kernel, and root lives on USB.
rm -rf /tmp/fw && mkdir -p /tmp/fw/lib/firmware/mrvl /tmp/fw/lib/firmware/nvidia/tegra124
cp $R/usr/lib/firmware/mrvl/sd8897_uapsta.bin /tmp/fw/lib/firmware/mrvl/
cp $R/usr/lib/firmware/nvidia/tegra124/xusb.bin /tmp/fw/lib/firmware/nvidia/tegra124/
(cd /tmp/fw && find . | cpio -o -H newc --quiet) > /tmp/boot/initrd
echo "initrd=\\initrd root=PARTUUID=$ROOT_UUID rootwait rw console=tty0 cpuidle.off=1 cfg80211.ieee80211_regdom=DE" > /tmp/boot/cmdline.txt

# --- assemble GPT image: 1 MiB gap, 256 MiB ESP, root ---
ROOT_MB=$(( $(du -sm $R | cut -f1) * 13 / 10 + 512 ))
IMG=build/daydock-debian13-armhf.img; rm -f $IMG; truncate -s $((1 + 256 + ROOT_MB + 1))M $IMG  # +1 MiB keeps the backup GPT outside the root fs
sfdisk -q $IMG <<EOF
label: gpt
start=1MiB, size=256MiB, type=uefi, uuid=$ESP_UUID, name=DAYDOCK-BOOT
start=257MiB, size=${ROOT_MB}MiB, type=69dad710-2ce4-4e3c-b16c-21a1d49abed3, uuid=$ROOT_UUID, name=root
EOF
truncate -s 256M /tmp/esp.img && mkfs.vfat -F 32 -n DAYDOCKBOOT /tmp/esp.img >/dev/null
mcopy -s -i /tmp/esp.img /tmp/boot/* ::/
truncate -s ${ROOT_MB}M /tmp/root.img && mkfs.ext4 -q -L daydock-root -d $R /tmp/root.img
dd if=/tmp/esp.img  of=$IMG bs=1M seek=1   conv=notrunc status=none
dd if=/tmp/root.img of=$IMG bs=1M seek=257 conv=notrunc status=none
sfdisk -l $IMG
mdir -i $IMG@@1M ::/ | grep -E "zImage|cmdline|efi|dtb|initrd"; mtype -i $IMG@@1M ::/cmdline.txt
'
rm -f build/authorized_keys
shasum -a 256 build/daydock-debian13-armhf.img
