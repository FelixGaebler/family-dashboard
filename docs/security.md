# Sicherheit

## Phase 1
- Secure Boot wird bewusst deaktiviert (Yahallo); rückgängig machbar mit YahalloUndo.efi.
- BitLocker-Wiederherstellungsschlüssel vor dem Jailbreak sichern (fTPM-Lockout-Risiko).
- Drittanbieter-Artefakte ohne Upstream-Prüfsummen → Hash beim ersten Download gepinnt (TOFU), Yahallo gegen dokumentierte Hashes geprüft.
- Image: kein Default-Passwort, SSH nur mit Schlüssel (`PasswordAuthentication no`), Root-Login aus.

## Phase 3 – Kopplung und Rechte (umgesetzt 2026-12-09)
- **Lesen** (Dashboard-Daten, Theme): offen im LAN. Kalender-URLs (enthalten geheime Tokens) nur für gekoppelte Handys.
- **Display (Kiosk, Loopback 127.0.0.1)**: darf nur Einträge abhaken und den Kopplungs-QR abrufen.
- **Gekoppeltes Handy**: Einträge anlegen/löschen, Erledigte entfernen, Einstellungen (Kalender, Hell/Dunkel/Zeitplan).
- **Kopplung**: Display zeigt QR mit `http://<LAN-IP>:8080/pair/?code=XXXXXXXX` (8 Zeichen, 32er-Alphabet, 10 min gültig,
  einmalig, nach 5 Fehlversuchen verbrannt, constant-time-Vergleich). Einlösen setzt Cookie `dd_session`
  (256 Bit, HttpOnly, SameSite=Strict, 400 Tage); serverseitig nur SHA-256 des Tokens gespeichert.
- **CSRF**: SameSite=Strict + Origin-Prüfung + JSON-only für alle Schreibzugriffe. **DNS-Rebinding**: Host-Allowlist.
- **Einschränkung**: reines HTTP im Heim-WLAN → Cookie ist für jemanden, der das WLAN mitschneidet, lesbar (WPA2/3 schützt
  zwischen Clients nur teilweise). Bewusst akzeptiert für Local-First; HTTPS im LAN (eigene CA oder Domain) später.
  Ohne HTTPS auch kein Service Worker → „PWA“ = Home-Bildschirm-Verknüpfung (iOS: Standalone), kein Offline-Cache.
- Offen: Handys entkoppeln (Sitzungen widerrufen), Werksreset.

## WLAN-Einrichtung am Display (2026-12-09)
- `/api/wifi` (Scan/Status) und `/api/wifi/connect` nur vom Gerät selbst (Loopback). Wer vor dem Display steht, darf das WLAN wechseln (wie am Router).
- Die App (Systembenutzer `daydockd`) bekommt über die Gruppe `netdev` per polkit (`rootfs-overlay/etc/polkit-1/rules.d/50-daydock-wifi.rules`)
  nur Scan/Verbinden/WLAN-Profile von NetworkManager, kein root. Passwort wird nie geloggt.
- shortcut: Passwort geht als nmcli-Argument (kurz in /proc sichtbar); vertretbar auf dem Ein-Benutzer-Gerät.
