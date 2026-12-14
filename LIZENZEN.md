# 📜 Lizenzen – alles auf einen Blick

## Alles, was in diesem Projekt neu entstanden ist: EUPL-1.2

Für **alle eigenen Inhalte** gilt **eine einzige Lizenz**: die **EUPL-1.2** (Europäische Union Public Licence,
Volltext in [`LICENSE`](LICENSE), amtliche Fassungen in allen EU-Sprachen auf
[eur-lex.europa.eu](https://eur-lex.europa.eu/legal-content/DE/TXT/?uri=CELEX:32017D0863)). Dazu gehören der gesamte
Programmcode (Oberfläche, Server, Android-Teil), die Tests, die Doku und die selbst gezeichneten Grafiken
(Körperfigur, Detailansichten, Symbole).

> 🎨 **App-Symbol und Maskottchen:** Das Bild für das Android-Symbol (`schmerztagebuch/assets/icon-original.png`) und die
> Capibara-Bilder (`github_bilder/`) hat **ChatGPT** (KI von OpenAI) in meinem Auftrag erstellt. Auch sie stelle ich, soweit Rechte
> bestehen, unter die EUPL-1.2.

> 🤖 **Offen und ehrlich:** Den Code, die Tests und die Doku hat **Claude** (KI von Anthropic) in meinem Auftrag und
> nach meinen Anweisungen geschrieben. Die Ideen, Wünsche und Entscheidungen kommen von mir. Soweit an diesen
> Inhalten Rechte bestehen, stelle ich sie unter die EUPL-1.2.

## Fremde Bausteine: behalten ihre eigene Lizenz

Diese Bausteine liegen **nicht** als Dateien im Repository, sondern werden beim Bauen über `npm ci` bzw.
`go build` aus ihren Original-Quellen geladen. Ihre Lizenz darf ich nicht ändern. Alle sind freie Lizenzen, die mit
der EUPL-1.2 zusammen benutzt werden dürfen. Der Lizenztext liegt jeweils im geladenen Paket
(`node_modules/<name>/LICENSE` bzw. im Go-Modul-Zwischenspeicher).

### Oberfläche und Android (npm)

| Baustein | Wofür | Lizenz |
|---|---|---|
| svelte, @sveltejs/vite-plugin-svelte, svelte-check | Oberfläche | MIT |
| vite | Bauen | MIT |
| typescript | Typprüfung | Apache-2.0 |
| @capacitor/core, android, cli, app, filesystem, share, local-notifications | Android-App | MIT |
| @zxing/library | Packungscode (DataMatrix/PZN) lesen | MIT |
| d3-delaunay (mit delaunator) | Körperflächen lückenlos aufteilen | ISC |
| robust-predicates (von delaunator benutzt) | Rechengenauigkeit | Unlicense |
| polygon-clipping (mit splaytree) | Flächen zusammenfügen/zuschneiden | MIT |
| three (mit @types/three nur zum Entwickeln) | 3D-Kopfmodell (WebGL) | MIT |
| sharp | Android-Symbole erzeugen (nur beim Bauen) | Apache-2.0 |
| playwright-core | Browser-Tests (nur Tests) | Apache-2.0 |

### Server (Go-Module)

| Baustein | Wofür | Lizenz |
|---|---|---|
| modernc.org/sqlite (+ libc, mathutil, memory) | Datenbank ohne C-Compiler | BSD-3-Clause |
| golang.org/x/crypto, golang.org/x/sys | Passwort-Prüfwerte, Systemzugriff | BSD-3-Clause |
| github.com/google/uuid | Kennungen | BSD-3-Clause |
| github.com/dustin/go-humanize | (von sqlite benutzt) | MIT |
| github.com/mattn/go-isatty | (von sqlite benutzt) | MIT |
| github.com/ncruces/go-strftime | (von sqlite benutzt) | MIT |
| github.com/remyoudompheng/bigfft | (von sqlite benutzt) | BSD-3-Clause |

## Daten von anderen

| Daten | Herkunft | Hinweis |
|---|---|---|
| ICD-10-GM (Diagnose-Liste) | BfArM | **Nicht enthalten** – bitte selbst beim BfArM herunterladen (siehe README). |
| Kurzinfos zu Medikamenten | Wikipedia, CC BY-SA 4.0 | Werden zur Laufzeit abgerufen, Quelle wird in der App angezeigt. |
| Medikamentnamen zur PZN | medizinfuchs.de / aponeo.de | Werden zur Laufzeit abgefragt (nur die PZN), nicht im Repository. |

*Keine Rechtsberatung. Ich habe mir Mühe gegeben, alles richtig anzugeben – wer einen Fehler findet, schreibt bitte ein Issue.*
