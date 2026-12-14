# Tests der Schmerztagebuch-Oberfläche

Alle Tests laufen **nur auf dem PC** mit **erfundenen Daten** – nie mit echten Gesundheitsdaten.
Browser: Microsoft Edge (über `playwright-core`), Testserver: `attrappe.mjs` (spielt die Schnittstelle `/api` nach).

Vorher die Oberfläche bauen: im Ordner `c:\src\schmerztagebuch` → `npx vite build`.

| Test | Was er prüft | Aufruf (im Ordner `test`) |
|---|---|---|
| `namen.mjs` | Sicherungsnetz Körperfigur (02.12.2026): alle Stellen-Namen bis Ebene 4 und alle Stellen je Ansicht unverändert (Vergleich mit `namen-vorher.json`); mit `ebenen`: höchstens 4 Ebenen, kein Kreis. Ohne Browser. | `node namen.mjs` / `node namen.mjs ebenen` |
| `ebenen.mjs` | Feinwahl-Knöpfe (Sehne/Band/Wirbel) und Ebenen-Grenze im Browser: Name bleibt der alte lange Name. | `node ebenen.mjs` |
| `flaechen-vorberechnen.mjs` | Flächen „aus einem Guss“ vorausrechnen (nach jeder Zeichnungsänderung!); `pruefen` meldet veraltete Daten. | `node flaechen-vorberechnen.mjs pruefen` |
| `tage.mjs` | Einen Alltag durchspielen: Befinden morgens, Knie im Bus, Notiz in der Warteschlange, Vertipper + Rückgängig, Abend, Arzttermin mit Report, ausführliche Dokumentation, „Mein Bereich“. Zählt Fingertipps, prüft Seitenbreite. Startet seinen eigenen Testserver. | `node tage.mjs` |
| `report-zurueck.mjs` | Aus dem Report zurück: Leiste, Zurück-Taste, Esc, Knopf – am Computer, Handy und iPad | Server starten (siehe unten), dann `node report-zurueck.mjs` |
| `alleseiten.mjs` | Keine Seite ist breiter als der Bildschirm (Handy, iPad, Computer), keine Skriptfehler | Server starten, dann `node alleseiten.mjs` |

Testserver für die beiden letzten Tests:

    python vorgeschichte.py sim.json 2026-11-17     # 3 Wochen erfundene Vorgeschichte
    node attrappe.mjs ../dist sim.json 5199

Mit einer leeren Datendatei (z. B. `leer.json`) startet die App wie ein neues Konto mit Ersteinrichtung.
| `ausblenden.mjs` | ✕ an den Schmerz-Kacheln (Doku): ausblenden, Rückgängig, bleibt nach Neuladen, zurückholen. Eigener Testserver. | `node ausblenden.mjs` |
| `mittig.mjs` | Jede Seite (Hallo, Doku, Tagebuch, Verlauf, Mein Bereich, Report) steht mittig – Handy, iPad, Computer; Bilder in `mittig/`. Eigener Testserver. | `node mittig.mjs` |
| `mittig2.mjs` | Hallo nur Begrüßung, „Zur Doku“, „Mehrere genauer“, „Andere Stelle“, Mein Bereich nur ein Thema offen, Erinnerung-Knopf bleibt in der Karte. Eigener Testserver. | `node mittig2.mjs` |
| `zuruecksetzen.mjs` | Zurücksetzen: Erklärung, Haken, PIN (falsch/richtig), „Neu anfangen“ blendet aus und bleibt nach Neuladen, „Aufheben“ holt zurück, Einstellungen zurücksetzen behält die PIN. Eigener Testserver. | `node zuruecksetzen.mjs` |
| `herz.mjs`, `genital2.mjs` | Hilfe-Herz auf „Hallo“; Genitalbereich je Figur (genital2 braucht den Server auf 5199) | `node herz.mjs` |
| `kopfwege.mjs` | Kopf: jede Fläche führt zu einer passenden, unterscheidbaren Detailansicht (Fokus); Bilder in `rundum/kopfbild-*`. Eigener Testserver. | `node kopfwege.mjs` |
| `kopfknopf.mjs` | Knopf „🧠 Kopfschmerzen“: ein Tipp → 3D-Gehirn, Speichern – mit bekanntem Kopfschmerz und bei neuem Konto. Eigener Testserver. | `node kopfknopf.mjs` |
| `scanner.mjs` | Medikamenten-Scanner: IFA-/GS1-DataMatrix, PZN-Strichcode, unbekannte PZN, abgelaufen, fremder Code, eigene Liste nach Neuladen, Live-Kamera (künstliche Kamera). Erzeugt die Codes mit `codes.mjs` (bwip-js). | `node scanner.mjs` |
| `vital.mjs` | Feld „Diabetes & Blutdruck“: Eingabeprüfung, 10 Messungen, Tendenzen, Platz (Handy unten/oben, Computer links), ✕, Report mit Ja/Nein + Stellrad, PDF, „Aus“. | `node vital.mjs` |
| `vorschau.mjs` | **Handy-Vorschau** (kein Test): iPhone + iPad nebeneinander, http://localhost:5300, lädt nach dem Bauen neu. Start: `vorschau.cmd`. | `node vorschau.mjs` |
| `rundum.mjs` | Rundumtest: alle Seiten × Größen × Darstellungen, jeder Knopf; `schnell` = kurz. Bericht in `rundum/bericht.txt`. | `node rundum.mjs [schnell]` |
| `sonderfaelle.mjs` | Leeres Konto, keine Verbindung, lange Texte, Tastatur, Mitternacht. | `node sonderfaelle.mjs` |
| server: `go test ./...` | PZN-Prüfziffer, Stärke, 365-Tage-Löschung (nur Vitalwerte, Sperre für alles andere). | auf dem Heimserver im Ordner server |
| `nachlauf.mjs` | Stellrad mit der Maus ziehen: Nachlauf, Einrasten in der Mitte, danach Stillstand, Klick wählt weiterhin. | `node nachlauf.mjs` |
| `pdfbild.mjs` | Zeichnet PDF-Seiten als Bild (pdf.js, nur Tests) – zum Ansehen des Report-PDFs. | `node pdfbild.mjs datei.pdf ausgabe 2` |
| `bereich.mjs` | Mehrere Stellen: „Ganzer Bereich gleich“ (ein Schritt, 3 Einträge) / „Jede Stelle anders“; „Was ist was?“ zugeklappt; Zusatz in eigener Zeile. | `node bereich.mjs` |
| `pakete.mjs` | Abgleich nach langer Zeit ohne Verbindung (10.12.2026): 1200 wartende Einträge + 1 übergroßer (> 2 MB) – alle 1200 kommen in Paketen (höchstens 200 je Sendung) an, nur der übergroße wird geparkt (seit 14.12.2026 Ablage „nicht übertragbar“, Warteschlange danach leer), nichts doppelt. Die Attrappe hat dieselben Grenzen wie der Server (> 500 Einträge oder > 2 MB → 400). Eigener Testserver (Port 5241). | `node pakete.mjs` |
| `allein.mjs` | Eigenständige Handy-App im Browser (Daten im Browser-Speicher, nur erfundene Eingaben): Einrichtung, Werte speichern, Neuladen, … – keine Anfragen an `/api`. Erwartet die Seite auf `http://127.0.0.1:5310/`. | Im Ordner `c:\src\schmerztagebuch` (Bash): `VITE_ALLEIN=1 npx vite build --outDir <tmp-ordner> --emptyOutDir`, dann `npx vite preview --outDir <tmp-ordner> --port 5310 --strictPort`; im Ordner `test`: `node allein.mjs`. Danach Vorschau beenden und `<tmp-ordner>` löschen. Nicht `python -m http.server` nehmen (bricht Verbindungen ab). `<tmp-ordner>` außerhalb des Repos, nie `dist`. |
| `auswertung.mjs` | Auswertungs-Bausteine ohne Browser (14.12.2026): Schmerz vor/nach Medikamenten, Auslöser mit/ohne, Monatskalender, Zeitraum – in Zeitzone Europe/Berlin (Mitternacht, Sommerzeit). Kein Server. | `node auswertung.mjs` |
| `pdf-umbruch.mjs` | Seitenumbruch im PDF (14.12.2026): Überschrift steht nie allein unten auf der Seite (auch zweizeilig, mehrere hintereinander, vor Diagramm, Tabelle, Monatskalender), Diagramm höher als eine Seite ohne Endlos-Umbruch, keine leere Seite. Liest die Seiten des fertigen PDFs aus. Kein Server. | `node pdf-umbruch.mjs` |
| `erinnerung.mjs` | Kalenderrechnung der Handy-Erinnerung (14.12.2026): 30 Termine, heute entfällt nach Eintrag, Monats-/Jahreswechsel, Sommerzeit, Ersatztermin. Kein Server, kein Port. | `node erinnerung.mjs` |
| `nav-pille.mjs` | Gleitende Pille in der Leiste (Handy, Computer, reduzierte Bewegung): liegt über dem aktiven Punkt, „Mein Bereich“ einzeilig, keine Konsolenfehler. Eigener Testserver (Port 5254). | `node nav-pille.mjs [bau-ordner]` (Standard `../dist`) |
| `report-auswertung.mjs` | Report mit Auswertungen (14.12.2026): Wirkung, Auslöser, Monatskalender, „Seit Arzttermin“, PDF-Hinweis, Werkzeugleiste. Probedaten `report-auswertung.json` (handgeschrieben, gehört ins Repo). Eigener Testserver (Port 5251). | `node report-auswertung.mjs [bau-ordner]` |
| `verlauf-muster.mjs` | Verlauf mit Monatskalender, Muster-Karte und lebendiger Kurve; Report-Kurve ohne diese Effekte. Eigener Testserver (Port 5253). | `node verlauf-muster.mjs [bau-ordner]` |
| `wirkung-frage.mjs` | Karte „Wie ist der Schmerz jetzt?“ nach einer Einnahme: erscheint, ✕ blendet dauerhaft aus, „Jetzt eintragen“ führt richtig weiter. Erzeugt eigene Grunddaten im Temp-Ordner. Eigener Testserver (Port 5252). | `node wirkung-frage.mjs [bau-ordner]` |
| `kopf3d-gl.mjs` | 3D-Kopf mit WebGL (14.12.2026, B1+B2): gleiche Treffer und Umriss wie der 2D-Maler, Markierung am richtigen Ort, stille Rückfälle (kein WebGL2, Laden scheitert, Grafik verloren, kein Bild nach 3 s), kein wachsender Grafikspeicher; Bild nicht leer, Kopfhülle ohne Gitterlinien, gemalte Farben ↔ Legende (ΔE), Legenden-Kontrast ≥ 3:1, Erstellzeit der Feinnetze < 150 ms. Baut selbst einen Test-Bau (VITE_TEST=1) im Temp-Ordner; Bilder in `bilder/kopf3d-gl-*.png`. Eigener Testserver (Port 5255). | `node kopf3d-gl.mjs [bau-ordner]` |
| `nicht-uebertragbar.mjs` | Dauerhaft abgelehnte Einträge (14.12.2026): „ungültiger Inhalt“ wird geparkt und auch nach > 60 s (Uhr vorgespult) nicht erneut gesendet, Hinweis sichtbar; „Datenbank nicht erreichbar“ bleibt in der Warteschlange; „Erneut versuchen“, „Löschen“ mit Rückfrage; Paket-400 wird halbiert, nur der schuldige Eintrag geparkt. Serverantworten per Playwright abgefangen. Eigener Testserver (Port 5261). | `node nicht-uebertragbar.mjs [bau-ordner] [port]` |
