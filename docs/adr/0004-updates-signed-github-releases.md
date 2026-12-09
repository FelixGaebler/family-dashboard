# ADR 0004 – Updates: signierte GitHub-Releases, nächtlicher Pull mit Rollback

Status: akzeptiert und live (2026-12-09): Repo `FelixGaebler/family-dashboard`, Release v1.0 per Timer-Dienst auf dem Surface installiert; Updater-Test 5/5

## Kontext
Vorgabe: Updates aus einem öffentlichen Git ziehen, wie bei `etsy/bushalte` (ESP32: Tag → GitHub Actions → Release mit
`manifest.json`, Gerät prüft nachts `releases/latest/download/manifest.json`, Rollback + Sperre bei Fehlschlag).
Zusätzlich aus der Projektvorgabe: Prüfsummen, **signierte** Updates, Rollback. Das Surface kann sich nicht selbst neu
starten (`reboot` = aus, siehe hardware.md) → Updates dürfen keinen OS-Neustart brauchen.

## Entscheidung
| Ebene | Mechanismus |
|---|---|
| App (Go-Binary inkl. Web-UI) | `scripts/release.sh X.Y` taggt `vX.Y` auf `main` → `.github/workflows/release.yml` testet, baut `daydock-linux-armv7`, schreibt `manifest.json` (version, url, sha256), signiert sie mit **Ed25519** (`manifest.sig`) und veröffentlicht das Release. |
| Gerät | `daydock-update.timer` täglich 03:00 + bis 1 h Zufall → `daydock-update`: Signatur prüfen (`/etc/daydock/update.pub`), nur höhere und nie gescheiterte Version, sha256 prüfen, versioniert nach `/var/lib/daydock-update/releases/X.Y/`, Symlink `/usr/local/bin/daydock` atomar umschalten, App neu starten. `/healthz` nicht ok binnen 60 s → Rollback, Version auf die Sperrliste. Danach Kiosk neu laden. |
| Debian-Pakete | `unattended-upgrades` (Debian-Security), vorinstalliert und aktiv. |
| Kernel / Boot-Shim | manuell (Community-Builds, keine Pakete). |
| OS-Konfiguration (`rootfs-overlay/`) | vorerst per `scripts/sync-overlay.sh`; Auslieferung über Releases später entscheiden. |

Schlüssel: privat nur als GitHub-Secret `DAYDOCK_SIGNING_KEY` (+ lokale Kopie `build/daydock-signing.pem`, gitignored,
**zusätzlich sicher aufbewahren**). Öffentlich: `rootfs-overlay/etc/daydock/update.pub`. Schlüsselverlust = neues Paar,
neuer `update.pub` muss per SSH/Image aufs Gerät.

## Konsequenzen
- Ein kompromittiertes GitHub-Konto allein reicht nicht für ein bösartiges Update, solange der Signaturschlüssel nicht im
  selben Konto liegt. Einschränkung: Das Secret liegt im selben Repo → Angreifer mit Schreibrechten auf Workflows könnten signieren.
  shortcut: Signieren in CI statt offline; upgrade, wenn mehrere Geräte/Nutzer dazukommen (Offline-Signatur auf dem Mac).
- Jede Korrektur braucht eine neue Versionsnummer (gesperrte Versionen werden nie wieder installiert).
- Erst-Installation: `scripts/deploy-app.sh` legt ein normales Binary ab; der erste Update-Lauf übernimmt es als Release „manual“ (Rollback-Ziel).
