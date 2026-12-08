#!/usr/bin/env bash
# Build build/jailbreak-usb.img: MBR + one partition type 0x0C (W95 FAT32 LBA) with the
# Tegra Jailbreak USB v1.61 contents. Surface RT UEFI only boots this partition type
# (see docs/troubleshooting.md "FAT32 isn't FAT32").
set -euo pipefail
cd "$(dirname "$0")/.."
scripts/fetch-artifacts.sh >/dev/null
mkdir -p build
docker run --rm -v "$PWD":/w -w /w debian:trixie-slim bash -euc '
  apt-get update -qq >/dev/null && apt-get install -y -qq fdisk dosfstools mtools unzip >/dev/null
  rm -rf /tmp/jb && mkdir /tmp/jb && unzip -q downloads/Tegra_Jailbreak_USB.zip -d /tmp/jb
  img=build/jailbreak-usb.img; rm -f $img; truncate -s 256M $img
  echo "label: dos
start=2048, type=c, bootable" | sfdisk -q $img
  truncate -s 255M /tmp/p.img && mkfs.vfat -F 32 -n JAILBREAK /tmp/p.img >/dev/null
  mcopy -s -i /tmp/p.img /tmp/jb/* ::/
  dd if=/tmp/p.img of=$img bs=1M seek=1 conv=notrunc status=none
  sfdisk -l $img | tail -2; mdir -i $img@@1M ::/
'
shasum -a 256 build/jailbreak-usb.img
