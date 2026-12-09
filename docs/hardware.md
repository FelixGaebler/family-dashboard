# Hardware – Microsoft Surface 2 (Modell 1572)

> **Korrektur 2026-12-09:** Die Projektvorgabe nannte „Surface RT, Modell 1572, Tegra 3“. Das Jailbreak-Menü zeigt
> eindeutig **Surface 2, UEFI v4.22.500**; Modell 1572 *ist* die Surface-2-Nummer (Surface RT = 1516).

Tegra 4 T114 (4× Cortex-A15 @ 1,71 GHz, ARMv7 + NEON), 2 GB DDR3, 10,6″ **1920×1080** DSI-Panel (Samsung LTL106HL02),
Touch per HID-over-I2C, WLAN **Marvell 88W8897** (SDIO), Audio WM8962, PMIC TI Palmas (TPS65913), Lader TPS65090,
USB 3.0 (Tegra XUSB), microSD, eMMC 32/64 GB.

## Linux-Unterstützung (Kernel 7.0.1 aus latest-surface-bootpkg.zip, Build 2026-11-10)
Devicetrees `tegra114-microsoft-surface-2-0b.dtb` / `-13.dtb` (zwei Board-Revisionen; der Boot-Shim wählt anhand der board_id).
Im Kernel fest eingebaut: `ARCH_TEGRA_114_SOC`, `USB_XHCI_TEGRA`, `PHY_TEGRA_XUSB`, `I2C_HID_OF`, `MFD/REGULATOR/RTC_PALMAS`,
`CHARGER_TPS65090`, `BATTERY_SBS`, `DRM_TEGRA`, `DRM_PANEL_SAMSUNG_LTL106HL02`, `SND_SOC_TEGRA_WM8962`, `ARM_TEGRA124_CPUFREQ`, `TEGRA_SOCTHERM`.
**Nicht eingebettete Firmware** (zur Laufzeit geladen): `mrvl/sd8897_uapsta.bin` (WLAN), ggf. `nvidia/tegra124/xusb.bin` (USB).
→ Image bringt `firmware-libertas`, `firmware-misc-nonfree` und eine Firmware-initrd mit.

Offene Punkte laut alter Open-RT-TODO-Liste (Stand unklar): USB, SD-Karte, Ladegerät, Audio-Eingang. Muss der Abnahmetest zeigen.
Keine 3D-GPU-Beschleunigung → Software-Rendering; 1080p kostet ~2× so viel wie 1366×768 → Chromium mit Skalierung 1,5.

## Gerätezustand (2026-12-09)
- Windows RT 8.1 per interner Recovery zurückgesetzt (Originaleinstellungen), lokales Konto, ohne WLAN.
- Interne Recovery hob die Golden-Keys-Sperre nicht auf (GK blieb „Disabled“, ohne Fehler).
- 2026-12-09: Windows RT 8.1 per **Surface2_BMR_20.2.19.0** neu installiert („Laufwerk vollständig bereinigen“, TPM geleert),
  lokales Konto, kein WLAN, Windows Update im Menü abgeschaltet.
- **Golden Keys installiert → Enabled. Yahallo installiert → Enabled. Secure Boot damit aus.**
  Danach zeigt das Menü Golden Keys als „Unknown“ (erwartbar, Policy bei abgeschaltetem Secure Boot nicht lesbar).

## Abnahmetest (2026-12-09, Linux vom USB-Stick, Kernel 7.0.1, Debian 13)
| Prüfpunkt | Ergebnis |
|---|---|
| Bootvorgang | ✅ Boot-Shim wählt DTB „Surface 2 (BDID 0B)“; 5 s Kernel + ~70 s Userspace beim Erststart (inkl. repart/growfs). Start nur mit **Lautstärke leiser** gedrückt, sonst Windows. |
| Displayauflösung | ✅ DSI-1 1920×1080, Backlight 0–254 regelbar |
| Touchscreen | ✅ HID-over-I2C (03EB:843C), Positionen in allen Ecken korrekt, im Browser exakt. Multitouch nicht verifiziert. |
| WLAN / DNS / Internet / HTTPS | ✅ 88W8897 (`mlan0`) verbindet automatisch, ~1,8 MB/s Download, HTTPS ok |
| mDNS / SSH | ✅ `daydock.local`, Key-Login |
| Zeit | ✅ NTP synchron, Europe/Berlin |
| USB | ✅ USB 2.0 + 3.0 Root-Hubs, Root-FS vom Stick (18 MB/s lesen, Stick-limitiert) |
| microSD | ⚪ nicht getestet (keine Karte) |
| Interner Speicher | ✅ eMMC 58 GB sichtbar (Windows unangetastet), 45,6 MB/s lesen |
| Lautsprecher | ✅ nach Mixer-Setup (`Int Spk`, `SPKOUTL/R Mixer DACL/R`), gespeichert in `/var/lib/alsa/asound.state` |
| Akkustatus | ❌ keine Fuel-Gauge im Devicetree → kein Akkustand |
| Ladefunktion | ⚠️ `tps65090-ac` meldet `online` unzuverlässig (1, später 0 bei angeschlossenem Netzteil); IRQ 80 (tps65090) wird vom Kernel abgeschaltet |
| CPU | ✅ 4× A15, cpufreq 306–1912 MHz (ondemand); **kein cpuidle** (EFI-Boot) |
| Temperatur | ⚠️ NCT1008 lesbar, aber **keine Thermal-Zone → keine Kernel-Drosselung**. Volllast 4 Kerne: 1,91 GHz → **Notabschaltung**; 1,53 GHz → 78 °C nach 30 s steigend; 1,224 GHz → Plateau 71–72 °C nach 3 min. → Cap 1,224 GHz + `daydock-thermal` (Abregelung 76/82 °C, funktional getestet) |
| Arbeitsspeicher | ✅ 1,9 GB; Leerlauf 136 MB belegt; mit Chromium-Kiosk 419 MB |
| Browser | ✅ Chromium 156 (Debian) unter cage (wlroots **pixman**-Renderer nötig, sonst hängt cage). Testseite: 24 FPS Vollbild-Animation, CPU 48 % (4 Kerne), 54 °C; Kaltstart-Ladezeit ~11 s. `--force-device-scale-factor` bricht unter Wayland (nur Ausschnitt sichtbar), `--disable-gpu` crasht (SIGABRT) → beides nicht verwenden. |
| ARMv7-Binaries | ✅ armhf ELF, NEON/VFPv4/IDIV |
| Neustart | ❌ `systemctl reboot` fährt sauber herunter (Sync ok), dann **schaltet sich das Gerät aus statt neu zu starten**; auch der Hardware-Watchdog (RebootWatchdogSec=60s) startet es nicht wieder. Nach manuellem Einschalten (+ Lautstärke leiser) kommt alles korrekt hoch (WLAN, SSH, Thermal-Guard, Audio-State). Bootdateien liegen seit 2026-12-09 auf der eMMC → Einschalten startet Linux ohne Taste (Boot 16 s). **RTC-Weckalarm getestet: `rtcwake -d rtc0 -m off -s 90` (palmas-rtc, wakealarm vorhanden) schaltet aus, weckt aber NICHT wieder auf.** Ein Neustart braucht also den Power-Knopf. |

