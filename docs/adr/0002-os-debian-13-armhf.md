# ADR 0002 – Betriebssystem: eigenes Debian 13 „trixie“ armhf + Community-Kernel 7.0.1

Status: akzeptiert (2026-12-08), noch nicht auf Hardware validiert

## Kontext
Surface RT ist **nicht** im Mainline-Kernel (kein `tegra30-microsoft-surface-rt*.dts` in torvalds/linux, geprüft 2026-12-08).
Jede Lösung braucht also einen Community-Kernel. Geprüfte Images von files.open-rt.party:

| Image | Ergebnis |
|---|---|
| `2023-10-10-raspios-bookworm-surface-rt-armhf-full.img.xz` | Raspbian ist **ARMv6**-Userland (langsamer auf Cortex-A9), Desktop-Vollinstallation, Stand 2023, Bookworm |
| `surface-rt-beta.img.xz` (2026-11-30) | Ubuntu 22.04 armhf, **Kernel 3.4.113** (2016, Nvidia-downstream), Chromium 120 aus Debian 11, voreingestellte Passwörter root/ubuntu. Verworfen. |
| `debian-12.5.0-armhf-srt.img.xz` (2024) | Bookworm, veraltet |
| `surface-rt-ubuntu-23.10-*` | Ubuntu 23.10 EOL |

Kernel `zImage` aus `latest-surface-bootpkg.zip` (Build 2026-11-10): **Linux 7.0.1**, IKCONFIG enthalten, alle Treiber
fest eingebaut (`MWIFIEX_SDIO` + Firmware `mrvl/sd8797_uapsta.bin` eingebettet, `TOUCHSCREEN_ATMEL_MXT`, `SND_SOC_TEGRA_WM8962`,
`BATTERY_CHARGER_SURFACE_RT`, `DRM_TEGRA`, `ARM_TEGRA20_CPUFREQ`, `ZRAM`, `NF_TABLES`, `SECCOMP`, `CGROUPS`).
→ Kernel ist distributionsunabhängig; kein Modulpaket nötig. Fehlt: `BPF_SYSCALL`, `AUTOFS_FS` (systemd läuft mit Warnungen).

Debian 13 armhf (geprüft via ftp-master madison, 2026-12-08): `chromium 150.0.7871.181-1~deb13u1`,
`firefox-esr 153.5.1esr-1~deb13u1`, `cage 0.2.0`, `labwc`, `weston`, `cog` verfügbar, mit Security-Updates.

## Entscheidung
Minimales Debian 13 armhf, reproduzierbar per `mmdebstrap` in Docker (ARMv7-Emulation) gebaut, plus Kernel 7.0.1 auf der FAT-Bootpartition.
Kein Desktop. Kiosk später via `cage` + Chromium.

## Konsequenzen
- Userland-Sicherheitsupdates von Debian (trixie regulär bis ~2028, LTS ~2030).
- Kernel-Updates manuell aus der Open-RT-Community (kein Paket) → im Update-Prozess als eigener Schritt.
- Kein 3D-GPU-Treiber (grate nicht in Mesa) → Browser rendert in Software. Frontend muss sehr sparsam sein.
