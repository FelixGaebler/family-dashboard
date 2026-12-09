#!/usr/bin/env bash
# Run ON the device as root (via scripts/remote-root.sh): clone the running USB system onto the internal eMMC.
# ERASES the whole eMMC (Windows included). Restore Windows: Surface2_BMR recovery stick (docs/installation.md).
#   scripts/remote-root.sh scripts/install-to-emmc.sh ERASE-mmcblk0
set -euo pipefail
T=/dev/mmcblk0
[ "${1:-}" = "ERASE-mmcblk0" ] || { echo "refusing: pass ERASE-mmcblk0"; exit 1; }
case "$(findmnt -n -o SOURCE /)" in /dev/mmcblk0*) echo "refusing: running from eMMC"; exit 1;; esac
grep -q "^$T" /proc/mounts && { echo "refusing: $T is mounted"; exit 1; }
[ "$(cat /sys/block/mmcblk0/removable)" = 0 ] || { echo "refusing: $T is removable (SD card?)"; exit 1; }
for t in sfdisk:fdisk mkfs.vfat:dosfstools mkfs.ext4:e2fsprogs wipefs:util-linux; do
  command -v ${t%%:*} >/dev/null || DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ${t#*:} >/dev/null
  command -v ${t%%:*} >/dev/null || { echo "missing tool ${t%%:*}"; exit 1; }
done

ESP=$(cat /proc/sys/kernel/random/uuid); ROOT=$(cat /proc/sys/kernel/random/uuid)
wipefs -q -a ${T}p* 2>/dev/null || true; wipefs -q -a $T
sfdisk -q $T <<EOF
label: gpt
start=1MiB, size=256MiB, type=uefi, uuid=$ESP, name=DAYDOCK-BOOT
start=257MiB, type=69dad710-2ce4-4e3c-b16c-21a1d49abed3, uuid=$ROOT, name=root
EOF
udevadm settle
mkfs.vfat -F 32 -n DAYDOCKBOOT ${T}p1 >/dev/null
mkfs.ext4 -F -q -L daydock-root ${T}p2

M=/mnt/emmc; mkdir -p $M; mount ${T}p2 $M; mkdir -p $M/boot/efi; mount ${T}p1 $M/boot/efi
trap 'umount $M/boot/efi $M 2>/dev/null || true' EXIT
echo "copying root fs..."
# /boot/efi is copied separately (FAT has no ACLs); tar exit 1 = "file changed while reading" (live system) is fine.
set +e
tar -C / --one-file-system --xattrs --acls --exclude=./boot/efi --warning=no-file-changed -cpf - . | tar -C $M --xattrs --acls -xpf -
rc=("${PIPESTATUS[@]}"); set -e
[ "${rc[0]}" -le 1 ] && [ "${rc[1]}" = 0 ] || { echo "copy failed (tar rc ${rc[*]})"; exit 1; }
cp -r /boot/efi/. $M/boot/efi/
# Firmware's existing boot entry points at the Windows path; put the Linux boot shim there too (plus the removable-media fallback path).
mkdir -p $M/boot/efi/EFI/Microsoft/Boot && cp /boot/efi/efi/boot/bootarm.efi $M/boot/efi/EFI/Microsoft/Boot/bootmgfw.efi
sed -i "s/root=PARTUUID=[0-9a-fA-F-]*/root=PARTUUID=$ROOT/" $M/boot/efi/cmdline.txt
sed -i -E "s#^PARTUUID=[0-9a-fA-F-]+( +/ )#PARTUUID=$ROOT\1#; s#^PARTUUID=[0-9a-fA-F-]+( +/boot/efi )#PARTUUID=$ESP\1#" $M/etc/fstab
echo "--- cmdline:"; cat $M/boot/efi/cmdline.txt; echo "--- fstab:"; cat $M/etc/fstab
grep -q "$ROOT" $M/boot/efi/cmdline.txt && grep -q "$ROOT" $M/etc/fstab && grep -q "$ESP" $M/etc/fstab || { echo "UUID patch failed"; exit 1; }
sync; echo "--- eMMC:"; lsblk -o NAME,SIZE,FSTYPE,LABEL,PARTUUID $T; df -h $M | tail -1
echo INSTALL_OK
