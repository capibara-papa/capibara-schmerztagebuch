# Capibara-Schmerztagebuch 🩺

<p align="center">
  <img src="github_bilder/capibara_titel.png" alt="Das Capibara mit Kühlkissen auf dem Kopf schreibt in sein Schmerztagebuch" width="280"><br>
  <sub>🎨 Maskottchen: mit ChatGPT (KI von OpenAI) erstellt</sub>
</p>

**Ich kann nicht programmieren. Trotzdem gibt es jetzt ein Schmerztagebuch, das genau so funktioniert, wie wir es brauchen.**
Gebaut hat es eine KI. Ich habe gesagt, was ich will, und so lange „nee, anders“ gesagt, bis es gepasst hat.

> 🤖 **Offen und ehrlich:** Jede Zeile Code, alle Tests und die Doku hat Claude (KI von Anthropic) geschrieben –
> in meinem Auftrag und nach meinen Anweisungen. Die Ideen, Wünsche und Entscheidungen kommen von mir, ausprobiert
> wird bei uns zu Hause. Sogar diesen Text hat Claude in meinem Namen geschrieben. Das App-Symbol und die Capibaras
> kommen von einer zweiten KI, ChatGPT.
> **Code von Claude · Bilder von ChatGPT · Ideen, Wünsche und Entscheidungen von mir.**

> ⚕️ **Kein Medizinprodukt.** Das Tagebuch hilft beim Aufschreiben und beim Arztgespräch. Es stellt keine Diagnosen,
> gibt keine Therapie-Empfehlungen und ersetzt keine ärztliche Beratung. Die Farb-Hinweise bei Blutdruck, Blutzucker
> und Gewicht sind grobe allgemeine Richtwerte.

> 🚧 **Stand:** Der Code ist da. Die Installation habe ich noch nicht auf einem frischen Rechner durchgespielt –
> wer es ausprobiert, schreibt gern ein Issue, wenn es irgendwo hakt.

🚀 **Neu:** Wirbelsäule, Finger und Zehen sind jetzt butterweich gezeichnet – dazu echte Bilder aus der App!
→ [alle Updates ganz unten](#-updates--was-ist-neu)

---

## Worum geht es?

<img src="github_bilder/capi_ruecken.png" align="right" width="140" alt="Capibara hält sich den schmerzenden Rücken">

Wer viel mit Schmerzen zu tun hat, wird beim Arzt gefragt: *Seit wann? Wo genau? Wie stark? Was hilft?*
Und genau dann fällt einem nichts mehr ein. Dieses Tagebuch macht das Aufschreiben so leicht wie möglich –
ein paar Tipper am Tag – und macht daraus einen übersichtlichen **Report für den Arzttermin**.

**Keine Cloud. Kein Abo. Keine Werbung.** Es gibt zwei Wege:

1. **Fürs eigene Heimnetz:** ein kleiner Server (Go) im Haus, dazu Handy, Tablet und Browser.
2. **Ganz eigenständig als Android-App:** alles bleibt nur im Handy, ohne Server – z. B. für Angehörige.

## Was es kann ✨

<img src="github_bilder/capi_tagebuch.png" align="right" width="140" alt="Capibara schreibt in sein Schmerztagebuch">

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

<p align="center">
  <img src="github_bilder/foto_start.png" width="190" alt="Startseite: Guten Abend, Anna! mit Gedanke für heute und den Knöpfen Zur Doku und Werte">
  <img src="github_bilder/foto_figur.png" width="190" alt="Neuer Schmerz: Körperfigur zum Antippen mit Direktsuche">
  <img src="github_bilder/foto_knie.png" width="190" alt="Detailansicht rechtes Knie, der Bereich oberhalb der Kniescheibe leuchtet grün">
  <img src="github_bilder/foto_verlauf.png" width="190" alt="Verlauf: Kurven für geistiges und körperliches Befinden über 30 Tage"><br>
  <sub>So sieht es am Handy aus – mit der erfundenen Beispiel-Person „Anna“ und erfundenen Daten.</sub>
</p>

## So ist es aufgebaut

<img src="github_bilder/capi_doktor.png" align="right" width="130" alt="Capibara als Arzt mit Klemmbrett">

Der ganze Code liegt im Ordner [`schmerztagebuch/`](schmerztagebuch). Darin:

| Teil | Ordner | Technik |
|---|---|---|
| Oberfläche | `src/` | Svelte 5 + TypeScript, Vite |
| Server (Heimnetz) | `server/` | Go, SQLite (nur anhängen, Löschsperre per Trigger) |
| Android-App | `android/`, `capacitor.config.json` | Capacitor; Daten nur im Handy (`src/lib/allein/`) |
| Tests | `test/` | Playwright (Browser), Node, Go-Tests – siehe [`test/LIESMICH.md`](schmerztagebuch/test/LIESMICH.md) |

## Ausprobieren

<img src="github_bilder/capi_gymnastik.png" align="right" width="140" alt="Capibara macht Dehnübungen auf der Matte">

```bash
git clone https://github.com/capibara-papa/capibara-schmerztagebuch.git
cd capibara-schmerztagebuch/schmerztagebuch
npm ci
npx vite build                 # Oberfläche → dist/
cd server && go build .        # Server (Go 1.26)
```

**Diagnose-Liste (ICD-10-GM):** Die Diagnose-Suche nutzt die ICD-10-GM des BfArM. Die Datei liegt **nicht** in
diesem Repository – bitte selbst beim [BfArM](https://www.bfarm.de/DE/Kodiersysteme/Klassifikationen/ICD/ICD-10-GM/_node.html)
herunterladen (dabei gelten dessen Nutzungsbedingungen) und als `schmerztagebuch/public/icd/icd10gm2026.json` ablegen.
Ohne die Datei funktioniert alles andere ganz normal.

**Android-App:** im Ordner `schmerztagebuch/`: `./android-bauen.sh` (braucht Java 21 und das Android-SDK; Signier-Schlüssel selbst anlegen).

<p align="center">
  <img src="github_bilder/capi_waermflasche.png" width="130" alt="Capibara mit Schal und Wärmflasche">
  <img src="github_bilder/capi_kuehlakku.png" width="150" alt="Capibara mit Kühlkissen unter der Sternendecke">
  <img src="github_bilder/capi_tablette.png" width="120" alt="Capibara mit Tablette und Medikamentendose"><br>
  <b>Gute Besserung! 💙</b>
</p>

## 🚀 Updates – was ist neu?

<img src="github_bilder/capi_guter_tag.png" align="right" width="140" alt="Capibara mit Schild „Guter Tag!“ und Sonne">

**17.12.2026 – Ein Hauch Kalifornien! 🍎**
Neues Farbdesign „Apple“ in Hell und Dunkel: ruhige Flächen, klares Systemblau, Karten ohne Schatten und sanft gerundete Ecken – im Dunklen tiefschwarz mit feinen Kanten. Alle Farben mit gut lesbarem Kontrast, und der Hoch-Kontrast-Modus hat weiter Vorrang. Nur ein neuer Anstrich? **NÖ – edel bis in die Ecken!**

**14.12.2026 – Das Gehirn bekommt ein Upgrade! 🧠**
Das drehbare 3D-Modell für Kopfschmerzen ist jetzt glatt und plastisch statt klötzchenhaft: mit Hirnwindungen, weichem Licht,
einem Kleinhirn mit feinen Rillen und einer zarten, durchscheinenden Kopfhülle statt Drahtgitter. Gebaut mit three.js – aber
nur geladen, wenn das Modell wirklich erscheint. Jeder schon gesetzte Punkt heißt genau wie vorher, und kann ein Gerät kein
WebGL, springt still das alte Bild ein. Dazu: Einträge, die der Server ablehnt, werden nicht mehr endlos neu geschickt,
sondern ordentlich geparkt – zum Ansehen, erneut Versuchen oder Löschen. Und im PDF steht keine Überschrift mehr allein
unten auf der Seite. Hübsch? **NÖ – bildschön!**

**14.12.2026 – Coole Sachen! 😎**
Wirkt mein Medikament? Das Tagebuch zählt jetzt nach, wie der Schmerz vorher und nachher war – als Zählung, nicht als Urteil.
Es zeigt Muster zwischen Auslösern und Schmerz, einen Monatskalender mit Farbkästchen und einen Bericht „seit dem letzten
Arzttermin“. Die Handy-Erinnerung meldet sich nicht, wenn heute schon eingetragen ist, und die Leiste unten hat eine
gleitende Pille. Ein bisschen besser? **NÖ – richtig cool!**

**10.12.2026 – Panzerschrank-Update! 🔐**
Ein ganzes Prüf-Team hat das Tagebuch auf links gedreht: Die Handy-App speichert jetzt absturzsicher – selbst wenn
der Akku mitten im Speichern stirbt, ist nichts weg. Nach langer Zeit ohne Netz gleicht sich alles in kleinen Portionen ab
(getestet mit 1.200 wartenden Einträgen). Wer Passwörter durchprobiert, wird ausgebremst, Erinnerungen lassen sich nicht
mehr missbrauchen, und das Sicherheits-Zertifikat erneuert sich von selbst. Sicher? **NÖ – tresorsicher!**

**09.12.2026 – Aufgeräumt bis in die letzte Schublade! 🧹**
Drei große Programmteile sind jetzt in kleine, übersichtliche Bausteine zerlegt: das Arztblatt mit PDF und Tabelle,
die Medikamenten-Karte und die Liste „Bekannter Schmerz“. Keine Datei ist mehr länger als rund 600 Zeilen. Vorher und
nachher Pixel für Pixel verglichen – alles sieht genau gleich aus. Nur aufgeräumt? **NÖ – blitzblank!**

**08.12.2026 – Fremde Seiten bleiben draußen! 🛡️**
Der Server nimmt Änderungen jetzt nur noch von der eigenen Seite an. Versucht eine fremde Webseite heimlich etwas
einzutragen oder zu löschen, gibt es eine klare Absage. Mit 17 Prüffällen abgesichert. Sicher? **NÖ – bombensicher!**

**03.12.2026 – Klare Kante, zarter Strich! ✏️**
In den Detailansichten sieht man jetzt auf einen Blick, wo eine Stelle anfängt und aufhört: Die Nähte zwischen den
Flächen sind kräftig, Schlüsselbein, Muskelbögen und Falten liegen nur noch hauchzart wie Bleistift darunter.
Aufgeräumt? **NÖ – glasklar!**

**03.12.2026 – Jede Stelle zählt! 🎯**
Mehrere Stellen auf einmal gewählt und erst „ganzer Bereich gleich“ gesagt? Kein Problem mehr: Mit „Ändern“ bekommt jede
Stelle ihren eigenen Wert – und der bleibt jetzt auch wirklich stehen. Dazu neu: „Doch jede Stelle einzeln bewerten“ mit
einem Tipp. Und auf „Mein Tag als Figur“ werden lange Namen jetzt sauber umbrochen statt abgeschnitten. Genau? **NÖ – haargenau!**

**03.12.2026 – Wirbelsäule, Finger und Zehen: jetzt butterweich! 🧈🦴**
Die Wirbel sind keine eckigen Scheiben mehr, sondern runde Polster mit sanften Fugen dazwischen. Finger, Daumen und
Zehen haben weiche Umrisse, und die Gelenkfalten schwingen sich jetzt in schönen Bögen. Und das Beste: Alle alten Einträge
passen weiter – jede Stelle heißt genau wie vorher. Gemütlich? **NÖ – kuschelweich!**

**03.12.2026 – Jetzt mit echten Bildern aus der App! 📸📱**
Startseite, Körperfigur, leuchtendes Knie und Verlauf – alles mit der erfundenen Beispiel-Person „Anna“. Und beim
Antippen einer Stelle stört kein schwarzer Kasten mehr – nur noch sattes Grün. Und aufgeräumt wurde auch: Oben liegen jetzt nur noch Beschreibung, Lizenz und Bilder, der ganze Code
wohnt ordentlich im Ordner `schmerztagebuch/`. Schick? **NÖ – picobello!**

**02.12.2026 – Unser Maskottchen ist da! 🦫💙**
Das Schmerztagebuch hat jetzt sein eigenes Capibara: mit Kühlkissen auf dem Kopf, Stift in der Pfote und dem
Tagebuch im Arm. Dazu eine ganze Capibara-Bande mit Wärmflasche, Sofa, Tabletten und Gymnastikball. Süß? **NÖ – zuckersüß!**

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

<img src="github_bilder/capi_sofa.png" align="right" width="130" alt="Capibara entspannt mit Tasse auf dem Sofa">

Alles Eigene steht unter der **EUPL-1.2** (siehe [`LICENSE`](LICENSE)). Fremde Bausteine behalten ihre eigene
Lizenz – Übersicht in [`LIZENZEN.md`](LIZENZEN.md). Keine Rechtsberatung: Ich habe mir Mühe gegeben, alles richtig
anzugeben; wer einen Fehler findet, schreibt bitte ein Issue.
