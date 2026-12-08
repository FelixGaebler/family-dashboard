# Hardware – Microsoft Surface RT (Modell 1572)

Tegra 3 (4× Cortex-A9, ARMv7 + NEON), 2 GB RAM, 10,6″ 1366×768, Atmel mXT1386E Touch, Marvell 88W8797 WLAN (SDIO),
Wolfson WM8962 Audio, TI TPS659110 PMIC, NCT1008 Temperatursensor, eMMC, microSD, USB-A 2.0.

## Linux-Unterstützung laut Open-RT-Doku (Stand Recherche 2026-12-08)
| Funktion | UEFI-Boot | Anmerkung |
|---|---|---|
| Display, Backlight | ja | |
| Touch | ja | |
| WLAN | ja | Firmware im Kernel 7.0.1 eingebettet |
| Audio | nur Ausgabe | Lautsprecher, Kopfhörer, HDMI |
| Akku/Laden | ja | `BATTERY_CHARGER_SURFACE_RT` |
| USB, microSD, eMMC | ja | |
| CPU-Frequenz | eingeschränkt | ohne L2-Cache/cpuidle unter EFI |
| 3D-GPU | nein | Software-Rendering |
| Bluetooth, Kamera | nein | |

## Gerätezustand
Noch nicht erfasst. Siehe docs/installation.md Schritt 1.

## Abnahmetest (Phase 1, 4.5)
Noch nicht durchgeführt.
