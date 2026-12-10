# Übergabe an die Software-Session (Phase 2+) – Stand 2026-12-09

Die Hardware ist validiert (Details: `docs/hardware.md`). Diese Datei ist der Vertrag zwischen OS/Appliance (Phase-1-Session)
und App (`web/`, `server/`). Bitte vor dem Loslegen lesen.

## 1. Gerät – Fakten, gemessen
- **Microsoft Surface 2** (nicht Surface RT!): Tegra 4, 4× Cortex-A15, CPU auf **1,224 GHz begrenzt** (Thermik), 2 GB RAM (~1,5 GB frei mit Kiosk).
- Display **1920×1080, quer, 10,6″**, Chromium läuft **ohne Skalierung** → CSS-Viewport 1920×1080, `devicePixelRatio` 1.
  `--force-device-scale-factor` funktioniert unter Wayland nicht. Größe also im CSS lösen (große `rem`-Basis, z. B. `html{font-size:28px}`).
- Browser: **Chromium 156** (Debian 13, Sicherheitsupdates), Kiosk unter `cage`. Moderne CSS/JS (Tailwind 4) ist ok.
- **Keine GPU-Beschleunigung** (Software-Rendering, wlroots pixman). Gemessen: Vollbild-Animation 24 FPS bei 48 % CPU (4 Kerne).
- Kaltstart Browser + Seite: ~11 s.
- Touch: Einzel-Touch zuverlässig und exakt; Multitouch nicht verifiziert. Kein Hover.
- Netz: WLAN, `daydock.local` per mDNS. **Android löst `.local` teils nicht auf → QR-Code sollte die IP-URL enthalten.**
- Kein Akkustand verfügbar. Backlight: `/sys/class/backlight/backlight/brightness` (0–254), Gruppe `video` hat Schreibrecht.
- **Kein Software-Neustart des Geräts**: `reboot` schaltet das Surface 2 aus. „Gerät neu starten“ in der Admin-UI ⇒ App/Kiosk neu starten,
  nicht das OS. Updates dürfen keinen OS-Neustart brauchen.

## 2. Design-Regeln, die aus den Messungen folgen
1. **Keine Animationen/Transitions**, kein `backdrop-filter`/Blur, keine großen Schatten/Verläufe über große Flächen.
2. Repaints klein halten: Uhr nur im Minutentakt aktualisieren (oder nur die Ziffern-Box), Daten per SSE nur bei Änderung.
3. Schneller erster Paint: dunkler Hintergrund im HTML/CSS, kleines JS-Bundle, keine großen Webfonts.
4. Touch-Ziele ≥ 64 px, hoher Kontrast, Lesbarkeit aus 2–3 m.
5. Nachts: Dark Mode; Backlight-Steuerung über den Server (Gruppe `video`).

## 3. Laufzeit-Vertrag (vom OS bereitgestellt)
| Was | Wo |
|---|---|
| Binary | `/usr/local/bin/daydock` (aus `dist/daydock-linux-armv7`, `GOARM=7`, CGO aus) |
| Dienst | `daydock-app.service` (Systembenutzer `daydockd`, `Restart=always`, Gruppe `video`), siehe `rootfs-overlay/` |
| Daten | `/var/lib/daydock` (`DATA_DIR`), überlebt Updates |
| Konfiguration | `/etc/daydock/daydock.env` (`ADDR` Standard `:8080`, `WEATHER_LAT`, `WEATHER_LON`, `CALENDAR_URLS`) |
| Kiosk | `daydock-kiosk.service` öffnet die URL aus `/etc/daydock/kiosk-url` (nach Deploy: `http://localhost:8080`), startet bei Absturz neu |
| Logs | journald (persistent, 64 MB, rotiert): `journalctl -u daydock-app` |

## 4. So loslegen
```sh
./scripts/build-app.sh            # baut dist/daydock-linux-armv7
./scripts/deploy-app.sh           # kopiert aufs Surface, (re)startet App + Kiosk, schaltet Kiosk auf die App
ssh -i ~/.ssh/SSH-Key daydock@daydock.local journalctl -u daydock-app -f   # Logs
```
Das Surface muss eingeschaltet und im WLAN sein. Messungen (CPU/RAM/Temperatur mit laufender App) bitte bei der
Phase-1-Session anfragen oder `scripts/remote-root.sh` mit einem eigenen Messskript nutzen.

## 4b. Releases (ADR 0004)
`scripts/release.sh X.Y` → signiertes GitHub-Release → Gerät installiert nachts, Rollback bei rotem `/healthz`.
`/healthz` muss `ok` liefern, sobald die App bedienbereit ist; `/api/version` zeigt die Version.

## 5. Zuständigkeiten
- **Phase-1-Session**: OS-Image, `rootfs-overlay/`, `scripts/build-debian-image.sh`, Kiosk, Thermik, Provisioning, eMMC-Installation.
- **Software-Session**: `web/`, `server/`, `scripts/build-app.sh`, ADRs zur App. Änderungen an `rootfs-overlay/` bitte absprechen.
- Hinweis: Kommentare in `scripts/build-app.sh`/ADR 0003 sprechen noch von „Surface RT“ – bitte auf Surface 2 korrigieren.
