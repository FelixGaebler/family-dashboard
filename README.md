# DayDock

Ein altes Microsoft Surface RT (1572) wird zum Smart Display (Appliance) für die Familie.

**Stand (2026-12-09):** Surface 2 läuft mit Debian 13 von der eMMC, Kiosk zeigt das Dashboard, Updates kommen signiert über GitHub-Releases.

- Installation: [docs/installation.md](docs/installation.md)
- Entscheidungen: [docs/adr/](docs/adr/)
- Skripte: `scripts/` (Mac, benötigt Docker Desktop)

`web/` enthält eine separate Next.js-App aus einer anderen Session und gehört nicht zu Phase 1.

## App (Phase 2, Prototyp)

- `web/`: Dashboard-Frontend (Next.js-Export, shadcn/ui, Tailwind)
- `server/`: Go-Backend, bettet `web/` ein, SQLite, REST + SSE
- Entwickeln: `WEATHER_LAT=… WEATHER_LON=… CALENDAR_URLS=… ./scripts/dev.sh`, dann http://localhost:8080
- Bauen: `./scripts/build-app.sh` → `dist/daydock-linux-armv7`
- Architektur: [ADR 0003](docs/adr/0003-app-next-export-plus-go.md)

## Updates veröffentlichen
Auf `main`, alles committet und gepusht: `scripts/release.sh 1.1`. GitHub Actions testet, baut, signiert und veröffentlicht;
das Surface installiert es nachts (03–04 Uhr) oder sofort mit `ssh … sudo systemctl start daydock-update`.
Scheitert der Healthcheck, rollt das Gerät zurück und sperrt die Version → für jede Korrektur eine neue Nummer. Details: ADR 0004.
