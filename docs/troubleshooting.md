# Troubleshooting & verworfene Ansätze

## Verworfene Ansätze (nicht wiederholen)
- **Open-RT `surface-rt-beta.img.xz` (2026-11-30)**: Ubuntu 22.04 + Kernel 3.4.113 + Chromium 120. Kernel ohne Sicherheitsupdates, zu alt für Debian 13/systemd 257. Voreingestellte Passwörter.
- **Raspberry Pi OS Surface-Image (2023)**: ARMv6-Userland, Vollinstallation mit Desktop, Bookworm.
- **APX/Fusée-Gelée-Boot**: braucht bei jedem Start USB-A-zu-A-Kabel + PC, kein WLAN.
- **Distribution-Kernel (Debian `linux-image-armmp`)**: Surface-RT-DTS nicht im Mainline-Kernel.

- **Rootfs direkt auf dem Docker-Bind-Mount bauen** (`mmdebstrap … build/…`): APFS ist case-insensitive → dpkg scheitert
  (`PAM.7.gz.dpkg-new: Too many levels of symbolic links`). Rootfs immer im Container-FS (`/tmp`) bauen, nur Tar/Image nach `build/`.

- **BMR-Recovery-Stick (SurfaceRT_BMR_20.8.17.0) am 2026-12-08**: bootet bis „Choose language“, dort reagieren
  weder Touch noch USB-Tastatur (beides funktioniert unter Windows). **Ursache: falsches Image** – das Gerät ist ein
  Surface 2, das Surface-RT-BMR hat keine Surface-2-Treiber. Richtig: `Surface2_BMR_20.2.19.0.zip`. Ausweichweg, der funktionierte:
  Anmeldebildschirm → USB-Tastatur → Shift halten + Power → Neu starten → internes WinRE (Touch geht) →
  Problembehandlung → „Originaleinstellungen wiederherstellen“ (= Reset your PC). Achtung: laut Doku entfernt der
  Reset über die interne Recovery-Partition die „Jailbreak Killing“-Updates NICHT → bestätigt: Golden Keys blieb danach
  „Disabled“, ohne Fehlermeldung.

- **App als systemd-`DynamicUser`** (bis 2026-12-10): dbus-daemon trennt den Prozess sofort („Could not create NMClient
  object: The connection is closed“) → kein NetworkManager. Auch `libnss-systemd` half dem laufenden dbus nicht. Lösung: fester
  Systembenutzer `daydockd` (post-update.sh legt ihn an, übernimmt `/var/lib/daydock`).
- **polkit und Gruppen**: `subject.isInGroup()` prüft `/etc/group`, nicht `SupplementaryGroups=` der Unit → `daydockd` muss
  echtes Mitglied von `netdev` sein (sonst nur WLAN-Liste aus dem Cache, kein Neu-Scan/Verbinden).
- **Lange Wochentage** („Donnerstag, 10. Dezember“) schoben die Kopfzeile über den Rand → Wochentag und Datum zweizeilig.

## Bekannte Stolpersteine
- **„FAT32 isn't FAT32“**: Surface-UEFI bootet nur MBR-Partitionstyp `0x0C` (W95 FAT32 LBA). Unsere Skripte setzen das explizit.
- **Jailbreak Killing Updates** (Windows-Updates nach Okt. 2016) blockieren Golden Keys → BMR-Neuinstallation.
- Yahallo wird von Virenscannern als Bedrohung erkannt (bekannt seit Aug. 2024). Hashes geprüft, siehe `scripts/artifacts.sha256`.
- Touch/Type Cover funktionieren im Boot-Menü **nicht**; Bedienung über Lautstärke- + Windows-Taste oder USB-Tastatur per Hub.
- Nach Yahallo kann der erste Start bis zu 5 Minuten schwarz bleiben (laut Doku).
- Akku-Anzeige im Panel von Raspberry Pi OS zeigt 0 % (nicht relevant für uns).
