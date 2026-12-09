# Installation – Surface RT → DayDock (Phase 1)

Status: Schritte 0–2 vorbereitet, nichts davon auf Hardware validiert.

Ein USB-Stick (16 GB, „Rainbow Line“) wird **nacheinander** für verschiedene Zwecke überschrieben.
Flashen immer mit `scripts/flash-usb.sh <image> diskN` (prüft USB/extern/entfernbar/≤64 GB, fragt Bestätigung ab).

## 0. Vorbereitung (Mac) – erledigt
- Daten des Sticks gesichert: `backup/usb-KOI-USB-A-2026-12-08/` (per `diff -r` verifiziert).
- `scripts/fetch-artifacts.sh` lädt und prüft gepinnte Artefakte (`scripts/artifacts.sha256`).
- `scripts/build-jailbreak-usb.sh` → `build/jailbreak-usb.img` (MBR, Typ 0x0C, FAT32).

## 1a. Gerät gesperrt → Windows RT neu installieren (BMR) – Entscheidung 2026-12-08
Ausgangslage: Surface gesperrt, lokales Konto (kein Online-BitLocker-Schlüssel), Passwort unbekannt. Besitzer hat
Datenverlust freigegeben. BMR beseitigt zugleich die „Jailbreak Killing“-Updates.
1. Mac: `scripts/fetch-parallel.sh https://archive.org/download/surface-2-8.1/Surface2_BMR_20.2.19.0.zip downloads/Surface2_BMR_20.2.19.0.zip 8f15644409edb1d34d17866ab8cfbf30766db2cf` (Surface 2! Surface-RT-Image hat keine Treiber fürs Gerät)
   (SHA1 von archive.org), dann `scripts/build-fat32-usb.sh downloads/Surface2_BMR_20.2.19.0.zip RECOVERY build/recovery-s2-usb.img`
   und `scripts/flash-usb.sh build/recovery-s2-usb.img disk4` (im Terminal, braucht sudo).
2. Surface **am Ladegerät**, aus. Stick rein, **Lautstärke leiser halten + Power kurz drücken**, Lautstärke loslassen, wenn das Surface-Logo erscheint.
3. Sprache/Tastatur wählen → **Problembehandlung** → **PC zurücksetzen** → Windows 8.1 → **Laufwerk vollständig bereinigen** → Zurücksetzen. Dauert lange.
4. Einrichtung (OOBE): **WLAN überspringen**, lokales Konto mit bekanntem Passwort anlegen, **keine Updates installieren**.
5. Weiter mit Schritt 1 ab Punkt 4 (Jailbreak-Menü). Im Menü zuerst Windows Update abschalten.

## 1. Zustand des Surface erfassen (am Gerät, unter Windows RT)
1. Surface laden (≥ 50 % Akku), Windows starten.
2. **BitLocker-/Geräteverschlüsselungs-Schlüssel sichern**: <https://account.microsoft.com/devices/recoverykey>
   oder am Gerät: Admin-Eingabeaufforderung → `manage-bde -protectors -get C:`. Yahallo warnt vor fTPM-Lockout.
3. Persönliche Daten aus Windows sichern, falls vorhanden.
4. Jailbreak-Stick einstecken, im Explorer `Jailbreak_USB_Menu.cmd` → *Als Administrator ausführen*.
5. Foto vom Menü schicken. Es zeigt: Gerät, **UEFI-Version**, Golden-Keys-Status, Test Mode, BitLocker,
   und ggf. die Warnung vor „Jailbreak Killing“-Updates.

## 2. Secure Boot deaktivieren
**Fall A – keine Warnung:** im Menü Option 1 (Install Golden Keys) → B (Boot from USB) → R (Reboot).
Im Boot-Menü mit Lautstärketasten „Accept and Install“, mit Windows-Taste bestätigen. Danach erneut Menü:
Option 3 (Install Yahallo) → B → R. Zum Schluss lange Power drücken. Prüfen: `msinfo32` → „Sicherer Startzustand: Aus“.
Reihenfolge im Menü: Golden Keys installieren → Yahallo → Golden Keys wieder deinstallieren (optional, Menü-Option 2).

**Fall B – „Jailbreak Killing“-Warnung:** Windows RT 8.1 per Bare-Metal-Recovery (BMR) neu installieren
(`SurfaceRT_BMR_20.8.17.0.zip`, Microsoft/Archive.org), **ohne** danach Updates einzuspielen. Löscht alle Windows-Daten.
Recovery-Partition-Reset reicht nicht. → Entscheidung des Besitzers nötig.

**Unsupported UEFI:** Yahallo braucht Surface-RT-UEFI v3.31.500. Das Menü bietet ggf. ein passendes UEFI-Update an.

## 3. Linux vom USB testen
Folgt: `scripts/build-debian-image.sh` → `build/daydock-debian13-armhf.img`, flashen, Surface aus,
Stick rein, **Lautstärke leiser halten + Power**, loslassen sobald Surface-Logo erscheint.

## 4. Abnahmetest → docs/hardware.md
## 5. Installation auf eMMC – erst nach Freigabe (überschreibt Windows-Bootdateien)
