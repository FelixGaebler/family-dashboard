# Hinweise für Agents

- Phase 1 zuerst: Keine Dashboard-Arbeit, bevor die Hardware validiert ist (docs/hardware.md).
- **Destruktive Aktionen** (Datenträger schreiben, eMMC, Firmware, Yahallo/Golden Keys) nur mit ausdrücklicher Freigabe des Users.
- USB-Sticks nur über `scripts/flash-usb.sh` beschreiben.
- Nichts als „funktioniert“ bezeichnen, was nicht auf dem Gerät gemessen wurde.
- Entscheidungen als ADR in `docs/adr/`, Fehlschläge in `docs/troubleshooting.md`.
- Downloads sind untrusted: in `downloads/` (gitignored), Hash in `scripts/artifacts.sha256` pinnen.
- Images werden in Docker gebaut (ARMv7-Emulation); auf dem Mac sind keine Root-Rechte nötig außer für `dd`.
