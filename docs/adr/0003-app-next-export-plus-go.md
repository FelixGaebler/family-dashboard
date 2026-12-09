# ADR 0003 – App-Architektur: statischer Next.js-Export, eingebettet in ein Go-Binary

Status: akzeptiert (2026-12-08, Entscheidung des Users), noch nicht auf Hardware gemessen

## Kontext
Vorgabe: kein Node auf dem Surface, Go-Backend (REST + SSE, SQLite, eingebettetes Frontend). Der User will
außerdem Next.js + shadcn/ui + Tailwind (wie `adler-starter`, ohne Prisma/Auth/Plattform). Ein erster Prototyp
lief als Next-Server mit Server Actions und widersprach damit der Vorgabe.

## Entscheidung
- `web/`: Next.js mit `output: "export"`, also nur statische Dateien. Alle Daten kommen per `fetch` aus der Go-API, Live-Updates per SSE.
- `server/`: Go, Binary mit `//go:embed`, SQLite über `modernc.org/sqlite` (pure Go → `CGO_ENABLED=0`, Cross-Compile ohne ARM-Toolchain).
- Build: `scripts/build-app.sh` erzeugt `dist/daydock-linux-armv7`. Dev: `scripts/dev.sh` (Go proxyt auf `next dev`).

## Konsequenzen
- React und Next bringen ~100–150 KB JS in den Browser. Ob das auf dem Tegra 4 (Surface 2) ohne GPU flüssig läuft, ist **offen**:
  Messung nach Hardware-Validierung. Fallback: dieselbe API, schlankeres Frontend (Svelte/Preact).
- Keine Animationen, Schatten oder Blur (`globals.css` schaltet Transitions global ab).
- Sicherheit bisher: Host-Header-Allowlist (DNS-Rebinding), Origin-Check + JSON-only für Schreibzugriffe (CSRF).
  **Noch keine Autorisierung**, die kommt mit dem QR-Pairing (Phase 3).
