# Roadmap

1. Phase 1 – Hardware & OS ← **aktuell**
   - [x] Recherche, Entscheidung Boot/OS (ADR 0001, 0002)
   - [x] Jailbreak-USB-Image
   - [x] Gerätezustand erfassen (Surface 2, UEFI v4.22.500)
   - [x] Secure Boot deaktivieren (Golden Keys + Yahallo, 2026-12-09)
   - [x] Debian-13-Image bauen, vom USB booten
   - [x] Abnahmetest (docs/hardware.md)
   - [~] WLAN am Display einrichten/wechseln (Touch + Bildschirmtastatur, öffnet sich ohne Internet) – gebaut, **auf dem Gerät noch nicht getestet**
   - [~] Appliance-Modus: Kiosk, Thermik, Watchdog, signierte Updates (ADR 0004) erledigt; Display-Nachtmodus offen
   - [ ] Evaluierung PayloadLoader→U-Boot (Performance)
   - [x] eMMC-Installation (2026-12-09, Windows entfernt)
2. Phase 2 – Dashboard Core
3. Phase 3 – Onboarding (QR-Pairing)
4. Phase 4 – MVP-Integrationen
5. Phase 5 – Appliance-Integration
6. Phase 6 – Erweiterungen
   - [ ] Spatz reagiert auf Vorbeigehende (Kamera). Achtung: Surface-2-Kameras haben unter Linux laut Open-RT keinen Treiber → vorher prüfen; Alternative: USB-Webcam oder PIR-Sensor am USB.
