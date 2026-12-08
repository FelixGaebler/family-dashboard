#!/usr/bin/env bash
# Build a bootable USB image: MBR + one partition type 0x0C (W95 FAT32 LBA) holding the contents
# of a zip. Surface RT UEFI only boots this partition type (docs/troubleshooting.md "FAT32 isn't FAT32").
# A single top-level folder in the zip is stripped so its contents land in the FAT root.
#   scripts/build-fat32-usb.sh <zip> <LABEL> <out.img>
set -euo pipefail
cd "$(dirname "$0")/.."
zip=$1; label=$2; out=$3
[ -f "$zip" ] || { echo "zip not found: $zip"; exit 1; }
mkdir -p "$(dirname "$out")"
docker run --rm -v "$PWD":/w -w /w debian:trixie-slim bash -euo pipefail -c '
  zip=$1; label=$2; out=$3
  apt-get update -qq >/dev/null && apt-get install -y -qq fdisk dosfstools mtools unzip >/dev/null 2>&1
  rm -rf /tmp/c && mkdir /tmp/c && unzip -q "$zip" -d /tmp/c
  src=/tmp/c; [ "$(ls -A /tmp/c | wc -l)" = 1 ] && [ -d "/tmp/c/$(ls -A /tmp/c)" ] && src="/tmp/c/$(ls -A /tmp/c)"
  big=$(find "$src" -type f -size +4095M | head -1); [ -z "$big" ] || { echo "file > 4 GiB, cannot go on FAT32: $big"; exit 1; }
  mb=$(( $(du -sm "$src" | cut -f1) * 11 / 10 + 64 )); [ $mb -lt 64 ] && mb=64
  rm -f "$out"; truncate -s $((mb + 1))M "$out"
  printf "label: dos\nstart=2048, type=c, bootable\n" | sfdisk -q "$out"
  truncate -s ${mb}M /tmp/p.img && mkfs.vfat -F 32 -n "$label" /tmp/p.img >/dev/null
  mcopy -s -i /tmp/p.img "$src"/* ::/
  dd if=/tmp/p.img of="$out" bs=1M seek=1 conv=notrunc status=none
  sfdisk -l "$out" | tail -1; mdir -i "$out"@@1M ::/ | tail -n +4
' _ "$zip" "$label" "$out"
shasum -a 256 "$out"
