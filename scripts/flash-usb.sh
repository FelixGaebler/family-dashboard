#!/usr/bin/env bash
# Write an image to a USB stick on macOS. DESTROYS ALL DATA on the target.
# Usage: scripts/flash-usb.sh <image> <diskN>
# Refuses anything that is not an external, removable USB disk <= 64 GB.
set -euo pipefail
img=$1; disk=${2#/dev/}
[[ $disk =~ ^disk[0-9]+$ ]] || { echo "target must look like disk4"; exit 1; }
[ -f "$img" ] || { echo "image not found: $img"; exit 1; }
info=$(diskutil info "$disk")
grep -q 'Protocol: *USB' <<<"$info"            || { echo "REFUSED: $disk is not USB"; exit 1; }
grep -q 'Device Location: *External' <<<"$info" || { echo "REFUSED: $disk is not external"; exit 1; }
grep -q 'Removable Media: *Removable' <<<"$info" || { echo "REFUSED: $disk is not removable"; exit 1; }
bytes=$(sed -nE 's/.*Disk Size:.*\(([0-9]+) Bytes\).*/\1/p' <<<"$info")
(( bytes <= 64000000000 )) || { echo "REFUSED: $disk larger than 64 GB"; exit 1; }
(( $(stat -f %z "$img") <= bytes )) || { echo "REFUSED: image larger than disk"; exit 1; }
echo "Target: /dev/$disk  $(sed -nE 's/.*Media Name: *//p' <<<"$info")  ${bytes} bytes"
diskutil list "$disk"
read -r -p "Type the disk identifier ($disk) to ERASE it: " ok
[ "$ok" = "$disk" ] || { echo "aborted"; exit 1; }
diskutil unmountDisk "/dev/$disk"
sudo dd if="$img" of="/dev/r$disk" bs=4m status=progress
sync
diskutil eject "/dev/$disk"
echo "done: $(shasum -a 256 "$img")"
