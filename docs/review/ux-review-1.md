# UI/UX-Review 1 – DayDock (Display + Handy) – 2026-12-09

Methode: Heuristische Evaluation (Nielsen H1–H10), UX-Gesetze, Kontrastmessung (WCAG). Display anhand echter
Screenshots vom Surface 2 (`build/photos/`), Handy-Ansicht **nur anhand des Codes** (kein steuerbarer Browser auf dem Mac).
Schweregrad: 4 Katastrophe · 3 schwer · 2 mittel · 1 kosmetisch.

## Kontext
- **Display**: älterer Herr, liest aus 2–3 m, „Daemon“-Haltung (läuft nebenbei), einzige Interaktionen: abhaken, Spatz antippen, Handy verbinden.
- **Handy**: Familie, kurze „transiente“ Besuche (Eintrag hinzufügen, gelegentlich Einstellungen). Muss schnell rein/raus gehen.

## Die wichtigsten Befunde (Priorität)

| # | Befund | Ansicht | Prinzip | Schwere |
|---|---|---|---|---|
| 1 | Eintrag hinzufügen ohne Erfolg/Fehler-Rückmeldung; bei Fehler (Handy nicht im WLAN) ist der Text trotzdem weg | Handy | H1, H9, Datenverlust | 3 |
| 2 | Außerhalb des Heim-WLANs zeigt die PWA leere Listen („Noch nichts eingetragen“) statt „nicht erreichbar“ | Handy | H1, H9 | 3 |
| 3 | Kein Hinweis auf veraltete Daten am Display (WLAN weg → Wetter/Termine von gestern ohne Kennzeichnung) | Display | H1 | 3 |
| 4 | QR-Code verschwindet nach 5 s – Kamera öffnen + zielen dauert meist länger | Display | Doherty/Fitts, H3 | 3 |
| 5 | Löschen (×) und „Erledigte entfernen“ ohne Rückgängig | Handy | H3, H5 | 2 |
| 6 | Display-Helligkeit bleibt nachts voll (nur Farben werden dunkel) | Display | Kontext/Nutzung | 2 |
| 7 | Uneinheitliches Speichern: Hell/Dunkel/Zeitplan speichert sofort, Uhrzeiten und Kalender brauchen „Speichern“; Statusmeldung ganz unten, außer Sichtweite | Handy | H4, H1 | 2 |
| 8 | Gedämpfte Schrift tagsüber 4,3:1 (< 4,5:1), Sonnen-Symbol 2,2:1 (< 3:1 für Grafiken) – für ältere Augen auf 3 m zu schwach | Display | WCAG 1.4.3/1.4.11 | 2 |
| 9 | Große ungenutzte Fläche in der Mitte; Listen- und Termintext könnte deutlich größer sein | Display | Visuelle Hierarchie, Lesbarkeit | 2 |
| 10 | Kalender als rohe iCal-URL-Liste; keine Rückmeldung, ob der Kalender geladen wurde; Fehlertext roh englisch („invalid calendar url“) | Handy | H2, H9 | 2 |

## Display (Kiosk)

**Stark**
- Klare Hierarchie: Uhr dominiert, dann Wetter, dann die drei Spalten (Von-Restorff, Prägnanz). Lesbar und ruhig.
- Kontrast der Hauptschrift sehr gut (Tag 10,3:1, Nacht 13,0:1). Fraunces-Ziffern aus der Ferne gut erkennbar, feste Breite → kein Springen.
- Spatz: freundlich, kontextbezogen, Antippen gibt sofort Antwort (Doherty). Nachtruhe (schläft) passt zum Raum.
- Ganze Listenzeile ist Tippfläche (≥ 48 px, Fitts). Keine versehentlichen Zoom-/Wischgesten.

**Probleme**
1. **Veraltete Daten ohne Kennzeichnung** (H1, 3). Fällt das Internet aus, bleiben Wetter/Termine stehen, als wären sie aktuell.
   *Empfehlung*: dezente Zeile „Stand 14:05 – keine Verbindung“ unter dem Wetter, sobald Daten > 30 min alt sind.
2. **QR 5 s** (3). *Empfehlung*: sichtbar bis gekoppelt oder 60 s, Antippen schließt. (Wunsch des Users war 5 s → im Alltag testen.)
3. **Erledigtes bleibt durchgestrichen stehen**, bis jemand am Handy aufräumt (Excise, 2). *Empfehlung*: Erledigtes nachts automatisch ausblenden.
4. **Leerer Termine-Bereich**: „Noch kein Kalender verbunden. Das geht am Handy.“ richtet sich an die Familie, nicht an den Betrachter, und steht dauerhaft da (H2, 1–2). *Empfehlung*: ohne Kalender die Spalte weglassen, Einkauf/To-dos breiter.
5. **Ungenutzte Fläche & Schriftgröße** (2). Listen/Termine mit ~30 px – auf 3 m für ältere Augen grenzwertig. *Empfehlung*: ~36–40 px, mehr Zeilenabstand; die Mitte ist ohnehin frei.
6. **Kontrast tagsüber** (2): gedämpfte Schrift 4,3:1, Sonne 2,2:1. *Empfehlung*: gedämpft dunkler (≈ `#4F615A`, > 5:1), Sonnen-Messing tagsüber dunkler (≈ `#A47A17`).
7. **Nachts volle Helligkeit** (2). Backlight 0–254 ist steuerbar. *Empfehlung*: im Nachtmodus auf ~20 % dimmen.
8. **Sprechblase schwebt absolut** und kann bei langen Listen Einträge überdecken (2). *Empfehlung*: Listenhöhe begrenzen oder Blase nur über freier Fläche.
9. **Wetter ohne Tageswert** (1): „Regen“ ohne Höchstwert. *Empfehlung*: „Regen · bis 9°“.

## Handy (PWA)

**Stark**
- Navigation oben mit Symbol + Text, aktive Seite fett + unterstrichen („Wo bin ich?“), große Tippflächen (64 px).
- Eigene Seiten für Einkauf/To-dos/Einstellungen entsprechen dem mentalen Modell (Zettel vs. Einstellungen).
- Kopplungs-Fehlerseite erklärt Ursache und nächsten Schritt (H9). Das Layout behält den Kopplungsstatus beim Seitenwechsel.
- Live-Aktualisierung über SSE: Änderungen am Display/anderen Handys erscheinen sofort.

**Probleme**
1. **Hinzufügen ohne Rückmeldung, Text geht bei Fehler verloren** (H1/H9, 3). Ergebnis von `post()` wird ignoriert, Feld wird immer geleert.
   *Empfehlung*: Feld nur bei Erfolg leeren; bei Fehler Text stehen lassen + „Nicht gespeichert – ist das Handy im WLAN zu Hause?“.
2. **Außer Haus: leere Listen statt Fehlermeldung** (H1/H9, 3). *Empfehlung*: Ist der Server nicht erreichbar, „DayDock nicht erreichbar – nur im WLAN zu Hause“ zeigen.
3. **Löschen ohne Rückgängig** (H3/H5, 2). *Empfehlung*: sofort löschen, 5 s lang „Gelöscht – Rückgängig“ anbieten (kein Bestätigungsdialog).
4. **Einträge nicht bearbeitbar** (2): Tippfehler („Tets“) nur per Löschen + neu. *Empfehlung*: Text antippen → bearbeiten.
5. **Speichern uneinheitlich & Rückmeldung außer Sicht** (H4/H1, 2). *Empfehlung*: alles sofort speichern (Felder beim Verlassen) und „✓ gespeichert“ direkt am Element.
6. **Kalender-Eingabe zu technisch** (H2/H9, 2): Freitext-URLs, kein Lade-Status, Fehler roh englisch. *Empfehlung*: pro Kalender eine Zeile mit Status („✓ 12 Termine“ / „✗ nicht erreichbar“), deutsche Fehlertexte.
7. **„To-dos“** ist ein Anglizismus (H2, 1). *Empfehlung*: mit dem Vater testen; Alternativen „Aufgaben“ oder „Erledigen“.
8. **Version „dev“** sagt Nutzern nichts (1); erledigt sich mit sauberen Releases. Dazu fehlt „Jetzt aktualisieren“ (ADR 0004).
9. **Fehlende Funktionen laut Vorgabe** (2): Handys entkoppeln, Werksreset, Fotos/Nachrichten ans Display.
10. **Nach dem Koppeln kein „Verbunden!“-Moment** (Peak-End, 1). *Empfehlung*: kurze Bestätigung vor dem Sprung zur Liste.
11. **Navigation oben statt unten** (Fitts, 1): auf großen Handys schlechter mit dem Daumen erreichbar; bewusst so gewünscht – beobachten.

## Übergreifend
- Sprache freundlich und konsistent (Du-Form); Fachbegriffe nur „iCal“ und „To-dos“.
- Display-Kaltstart ~11 s zeigt schwarzen Bildschirm: *Empfehlung* statische Startansicht mit Uhr, bevor JS lädt (1).
- Barrierefreiheit: Fokus-Stile vorhanden, Tippflächen groß, Bedeutung nicht nur über Farbe. Offen: Kontrast gedämpfter Texte tagsüber.

## Vorgeschlagene Reihenfolge
1. Handy: Hinzufügen mit Rückmeldung/kein Textverlust, „nicht erreichbar“-Zustand, Rückgängig beim Löschen (1, 2, 5).
2. Display: „Stand … / keine Verbindung“, Kontrast tagsüber, größere Schrift, leere Termine-Spalte ausblenden (3, 8, 9).
3. Display: Nacht-Dimmung über Backlight, QR-Dauer klären (6, 4).
4. Handy: einheitliches Sofort-Speichern mit Rückmeldung am Element, Kalender mit Status (7, 10), Einträge bearbeiten.

## Umsetzung (2026-12-09, Screenshots aus Container: `scripts/screenshots.sh`)
| Befund | Status |
|---|---|
| Handy: Hinzufügen ohne Rückmeldung/Textverlust | ✅ Text bleibt bei Fehler, Meldung „Nicht gespeichert – ist das Handy im WLAN zu Hause?“ |
| Handy: außer Haus leere Listen | ✅ eigene Seite „DayDock nicht erreichbar“ mit „Erneut versuchen“ |
| Display: veraltete Daten | ✅ „Stand hh:mm · keine Internetverbindung“ ab 30 min Datenalter (`X-Data-Age`) |
| Display: QR 5 s | ✅ bis gekoppelt, max. 60 s, Antippen schließt |
| Handy: Löschen ohne Rückgängig | ✅ 6 s „Rückgängig“ (auch „Erledigte entfernen“) |
| Display: Helligkeit nachts | ✅ Backlight im Dunkel-Modus 20 % (Server, `BACKLIGHT_DIR`) |
| Handy: Speichern uneinheitlich | ✅ alles sofort, „✓ gespeichert“ am jeweiligen Bereich |
| Display: Kontrast tagsüber | ✅ gedämpft 5,5:1, Sonne 3,7:1 (eigenes Token `--sun`) |
| Display: Fläche/Schrift | ✅ Listen/Termine größer (~36 px), Kästchen 60 px |
| Handy: Kalender technisch | ✅ Status pro Kalender („✓ 12 Termine“ / „✗ nicht erreichbar“), deutsche Fehler |
| Display: Erledigtes bleibt stehen | ✅ wird nachts um 3 Uhr entfernt |
| Display: leere Termine-Spalte | ✅ ohne Kalender ausgeblendet |
| Display: Sprechblase überdeckt Listen | ✅ Blase neben Spatz/Deko statt darüber |
| Display: Wetter ohne Tageswert | ✅ „Regen · bis 9°“ |
| Handy: Einträge bearbeiten | ✅ Text antippen |
| Handy: Handys entkoppeln, Werksreset | ✅ Einstellungen (Reset mit Bestätigungswort) |
| Handy: „Verbunden!“-Moment | ✅ |
| Handy: Version „dev“, Update-Knopf | ✅ „Jetzt aktualisieren“ + letztes Ergebnis; Version mit v1.1 |
| „To-dos“ Anglizismus | offen – mit dem Vater testen |
| Fotos/Nachrichten ans Display | offen – neue Funktionen, nicht Teil des Reviews |
| Display-Kaltstart schwarz (~11 s) | offen – Browserstart, nicht in der Seite lösbar |
