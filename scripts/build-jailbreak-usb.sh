#!/usr/bin/env bash
# Build build/jailbreak-usb.img from the pinned Tegra Jailbreak USB v1.61.
set -euo pipefail
cd "$(dirname "$0")/.."
scripts/fetch-artifacts.sh >/dev/null
scripts/build-fat32-usb.sh downloads/Tegra_Jailbreak_USB.zip JAILBREAK build/jailbreak-usb.img
