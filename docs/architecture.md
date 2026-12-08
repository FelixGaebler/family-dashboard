# Architektur

Phase 1: Surface RT → UEFI (Secure Boot aus, ADR 0001) → Windows RT Boot Shim → Linux 7.0.1 → Debian 13 armhf (ADR 0002)
→ später: systemd → cage (Wayland-Kiosk) → Chromium → lokales DayDock-Backend.

Die Dashboard-Architektur (Phase 2) ist noch offen. Präferenz laut Vorgabe: Go-Binary (REST + SSE, SQLite, eingebettetes Frontend),
schlankes Frontend. Rahmenbedingung aus Phase 1: Software-Rendering, schwache CPU → minimale JS-Last.
