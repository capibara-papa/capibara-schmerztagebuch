# Capibara-Schmerztagebuch 🩺

**Ich kann nicht programmieren. Trotzdem gibt es jetzt ein Schmerztagebuch, das genau so funktioniert, wie wir es brauchen.**
Gebaut hat es eine KI. Ich habe gesagt, was ich will, und so lange „nee, anders“ gesagt, bis es gepasst hat.

> 🤖 **Offen und ehrlich:** Jede Zeile Code, alle Tests und die Doku hat Claude (KI von Anthropic) geschrieben –
> in meinem Auftrag und nach meinen Anweisungen. Die Ideen, Wünsche und Entscheidungen kommen von mir, ausprobiert
> wird bei uns zu Hause. Sogar diesen Text hat Claude in meinem Namen geschrieben. Das App-Symbol kommt von einer
> zweiten KI, ChatGPT.
> **Code von Claude · Bilder von ChatGPT · Ideen, Wünsche und Entscheidungen von mir.**

> ⚕️ **Kein Medizinprodukt.** Das Tagebuch hilft beim Aufschreiben und beim Arztgespräch. Es stellt keine Diagnosen,
> gibt keine Therapie-Empfehlungen und ersetzt keine ärztliche Beratung. Die Farb-Hinweise bei Blutdruck, Blutzucker
> und Gewicht sind grobe allgemeine Richtwerte.

> 🚧 **Stand:** Der Code ist da. Die Installation habe ich noch nicht auf einem frischen Rechner durchgespielt –
> wer es ausprobiert, schreibt gern ein Issue, wenn es irgendwo hakt.

---

## Worum geht es?

Wer viel mit Schmerzen zu tun hat, wird beim Arzt gefragt: *Seit wann? Wo genau? Wie stark? Was hilft?*
Und genau dann fällt einem nichts mehr ein. Dieses Tagebuch macht das Aufschreiben so leicht wie möglich –
ein paar Tipper am Tag – und macht daraus einen übersichtlichen **Report für den Arzttermin**.

**Keine Cloud. Kein Abo. Keine Werbung.** Es gibt zwei Wege:

1. **Fürs eigene Heimnetz:** ein kleiner Server (Go) im Haus, dazu Handy, Tablet und Browser.
2. **Ganz eigenständig als Android-App:** alles bleibt nur im Handy, ohne Server – z. B. für Angehörige.

## Was es kann ✨

- 🧍 **Körperfigur zum Antippen** – vorn und hinten, Frau/Mann/divers. Doppelt tippen zoomt hinein:
  Region › Struktur (Knochen, Gelenke, Sehnen) › genaue Stelle. Die Bereiche sind lückenlos geformte Flächen
  „wie aus einem Guss“, gewählte Stellen leuchten auf. Direktsuche: „knie re“, „bizepssehne li“.
- 🧠 **Kopfschmerzen mit 3D-Kopf** – drehbares Modell von Kopf und Gehirn.
- 📈 **Verlauf** – Schmerz je Beschwerde und Befinden als Kurven (schlecht oben, gut unten), Beschwerden ohne
  neuen Wert seit 5 Tagen „ruhen“ automatisch.
- 💊 **Medikamente** – ein Tipp trägt die Einnahme ein; Packungscode (DataMatrix/PZN) scannen, Charge und Verfall
  werden gelesen; Kurzinfo aus der Wikipedia.
- 🩸 **Werte** – Blutzucker, Insulin, Blutdruck, Puls, Gewicht mit Stellrad und dezenter Farbmarkierung (BMI-Balken).
- 📄 **Befunde** – Arztbriefe, Laborwerte, Röntgenbilder oder Medikamentenschachteln scannen und nach Kategorien ordnen.
- 📔 **Tagebuch** – Gedanken frei aufschreiben, aufgebaut wie ein echtes Buch, auf Wunsch mit PIN.
- 🧾 **Report für den Arzt** – als Seite, PDF oder CSV, mit Legende.
- 🔒 **Nachvollziehbar** – Einträge werden nie überschrieben; Korrekturen sind neue Fassungen, „irrtümlich“ blendet nur aus.
- ❤️ **Hilfe & wichtige Nummern** – auf jeder Seite ein Herz mit Notruf und TelefonSeelsorge.

## So ist es aufgebaut

| Teil | Ordner | Technik |
|---|---|---|
| Oberfläche | `src/` | Svelte 5 + TypeScript, Vite |
| Server (Heimnetz) | `server/` | Go, SQLite (nur anhängen, Löschsperre per Trigger) |
| Android-App | `android/`, `capacitor.config.json` | Capacitor; Daten nur im Handy (`src/lib/allein/`) |
| Tests | `test/` | Playwright (Browser), Node, Go-Tests – siehe `test/LIESMICH.md` |

## Ausprobieren

```bash
npm ci
npx vite build                 # Oberfläche → dist/
cd server && go build .        # Server (Go 1.26)
```

**Diagnose-Liste (ICD-10-GM):** Die Diagnose-Suche nutzt die ICD-10-GM des BfArM. Die Datei liegt **nicht** in
diesem Repository – bitte selbst beim [BfArM](https://www.bfarm.de/DE/Kodiersysteme/Klassifikationen/ICD/ICD-10-GM/_node.html)
herunterladen (dabei gelten dessen Nutzungsbedingungen) und als `public/icd/icd10gm2026.json` ablegen.
Ohne die Datei funktioniert alles andere ganz normal.

**Android-App:** `./android-bauen.sh` (braucht Java 21 und das Android-SDK; Signier-Schlüssel selbst anlegen).

## 🚀 Updates – was ist neu?

**02.12.2026 – Die Körperfigur ist jetzt ein echtes Kunstwerk! 🎨🧍✨**
Schluss mit Kästchen und „Salami-Scheiben“: Knie, Rücken, Kopf, Hände, Füße – jeder Körperteil ist jetzt **eine
Fläche wie aus einem Guss**, lückenlos aufgeteilt mit feinen Nähten, warm getönt. Antippen – und der Bereich
leuchtet auf! Und weil weniger mehr ist: **höchstens 4 Ebenen** statt bis zu 6, die ganz feinen Stellen an Sehne,
Band und Wirbel gibt's jetzt als Knöpfe direkt unter dem Bild. Ein Doppeltipp weniger, null Verlaufen! 🙌
Etwas zu viel? **NÖ!**

**24.11.2026 – Eingescannte Medikamente springen sofort ins Auge! 💊📦**
Einmal die Schachtel gescannt – und beim nächsten Schmerz steht das Mittel schon als Knopf bereit.

**23.11.2026 – Befunde scannen + eigenständige Android-App! 📄📲**
Arztbriefe, Laborwerte, Röntgen – fotografieren, Kategorie wählen, fertig. Und die Android-App läuft komplett
ohne Server: PIN nur wenn gewünscht, Sicherung als Datei, tägliche Erinnerung. 🔥

## Lizenz

Alles Eigene steht unter der **EUPL-1.2** (siehe [`LICENSE`](LICENSE)). Fremde Bausteine behalten ihre eigene
Lizenz – Übersicht in [`LIZENZEN.md`](LIZENZEN.md). Keine Rechtsberatung: Ich habe mir Mühe gegeben, alles richtig
anzugeben; wer einen Fehler findet, schreibt bitte ein Issue.
