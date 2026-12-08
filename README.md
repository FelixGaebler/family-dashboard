# DayDock

Ein altes Microsoft Surface RT (1572) wird zum Smart Display (Appliance) für die Familie.

**Stand:** Phase 1 (Hardware & OS). Recherche abgeschlossen, Jailbreak-USB gebaut, nichts auf Hardware validiert.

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
