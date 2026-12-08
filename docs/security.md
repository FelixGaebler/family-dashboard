# Sicherheit

## Phase 1
- Secure Boot wird bewusst deaktiviert (Yahallo); rückgängig machbar mit YahalloUndo.efi.
- BitLocker-Wiederherstellungsschlüssel vor dem Jailbreak sichern (fTPM-Lockout-Risiko).
- Drittanbieter-Artefakte ohne Upstream-Prüfsummen → Hash beim ersten Download gepinnt (TOFU), Yahallo gegen dokumentierte Hashes geprüft.
- Image: kein Default-Passwort, SSH nur mit Schlüssel (`PasswordAuthentication no`), Root-Login aus.
