# Gestaltung – „Stube auf dem Land“

Ziel: warm und heimelig statt Dashboard-steril; lesbar aus 2–3 m für einen älteren Nutzer; billig zu rendern (keine GPU).

| Token | Tag | Nacht |
|---|---|---|
| Hintergrund | `#E9ECE3` Leinen (Salbeistich) | `#15211D` Stube |
| Schrift | `#1F3A33` Tanne | `#ECE3CF` Lampenlicht |
| gedämpft | `#5E716A` | `#9AA79F` |
| Akzent (sparsam: Sonne, Spatzschnabel) | `#C99A2E` Messing | `#E0B04A` |
| Papier / Sprechblase | `#F5F6F0` | `#1E2D28` |
| Regalbrett | `#A9825A` | `#5C4430` |

- **Schrift**: Fraunces (variabel, `SOFT 100`) für Uhr, Datum, Überschriften, Sprechblase; Atkinson Hyperlegible Next
  (für Sehschwäche entworfen) für Listen/Termine. Beide gebündelt (offline, keine Google Fonts).
- **Layout**: keine Kästchen auf dem Display. Kopf (Uhr + Wetter) offen, darunter drei Spalten Termine/Einkauf/To-dos,
  unten das Regalbrett mit dem Spatz. „Handy verbinden“ unten rechts.
- **Spatz** (`web/src/app/sparrow.tsx`, `buddy.tsx`, Texte in `web/lib/sayings.ts`): sagt alle 10 min für 2 min etwas
  aus den echten Daten (nächster Termin zuerst, Gruß, Wetter, Listen), Antippen = nächster Satz, 22–6 Uhr schläft er.
  Keine Animation; nur Posenwechsel.
- **Verboten** (Software-Rendering): Animationen/Transitions, Blur, große Schatten, Verläufe über Flächen.
- Kiosk: Chromium-Policy `/etc/chromium/policies/managed/daydock.json` (u. a. kein Übersetzen-Popup), `--lang=de-DE`.
