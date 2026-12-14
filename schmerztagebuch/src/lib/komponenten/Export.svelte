<!--
  Export.svelte – Daten mitnehmen: Bericht für den Arzttermin (Drucken / als PDF speichern) und CSV für Excel.
  • Bericht: Zeitraum wählen → übersichtliche Seite mit Zusammenfassung und Tabellen → „Drucken“ →
    im Druckfenster „Als PDF speichern“ wählen. Alles wird auf dem eigenen Gerät erzeugt, nichts geht ins Internet.
  • CSV: ALLE Einträge inklusive alter Fassungen und Markierungen (vollständig nachvollziehbar),
    mit Semikolon getrennt und deutscher Zeichenkodierung, damit Excel sie direkt öffnet.
  • Werte sind Zusammenfassungen, keine medizinische Bewertung.
-->
<script lang="ts">
  import { alleEintraege, aktuelleFassungen, beschwerden, arztfragen, aktuellerNeubeginn, type Roh } from '../daten/speicher.svelte';
  import { trends, haeufigkeiten, komma } from '../daten/kurzfassung';
  import { anamnese } from '../anamnese.svelte';
  import { lokalDatum } from '../daten/zeit';
  import { zeitraeume, zeitraumVon, zeitraumText as zeitraumKlartext } from '../daten/zeitraum';
  import { berichtAuswertung } from '../bericht-auswertung';
  import { sitzung } from '../api.svelte';
  import { WARNZEICHEN } from './Begleitung.svelte';
  import { pdfBauen as pdfAusDaten, kennzahlen, type BerichtDaten } from '../bericht-pdf';
  import Berichtsblatt from './Berichtsblatt.svelte';
  import { csvText } from '../bericht-csv';
  import { vitalTeile as vitalTeileBauen } from '../vital-teile';
  import { FARBEN, type Reihe } from '../diagramm';
  import { auswahl, berichtZustand, berichtSchliessen, BERICHT_SCHLIESSEN } from '../reportauswahl.svelte';
  import { IST_APP } from '../basis';
  import { dateiAusgeben } from '../allein/teilen';
  import { vitalwerte } from '../daten/speicher.svelte';
  import Stellrad from './Stellrad.svelte';

  const ZEITRAEUME = $derived(zeitraeume(arztfragen)); // aus zeitraum.ts; „Seit Arzttermin“ nur nach besprochener Frage
  let zeitraum: string = $state('90');
  let berichtOffen = $state(false);

  // ---------- Report öffnen und wieder verlassen ----------
  // Zurück kommt man auf vier Wegen: „✕ Schließen“, Klick in der Navigationsleiste (die neben dem
  // Report sichtbar bleibt), Esc-Taste und die Zurück-Taste von Browser/Handy/iPad.
  // Für die Zurück-Taste bekommt der Verlauf beim Öffnen einen Eintrag „Report“.
  function oeffnen() {
    if (berichtOffen) return;
    berichtOffen = true;
    try { history.pushState({ ...(history.state ?? {}), stbBericht: true }, ''); } catch { /* ohne Verlauf geht es auch */ }
  }
  function schliessen() {
    if (!berichtOffen) return;
    berichtOffen = false;
    // Den Verlaufseintrag „Report“ wieder entfernen, sonst bräuchte die Zurück-Taste später zwei Klicks
    if (history.state?.stbBericht) history.back();
  }
  $effect(() => {
    if (!berichtOffen) return;
    berichtZustand.offen = true;
    document.body.classList.add('bericht-offen');
    // Zurück-Taste: der Eintrag „Report“ ist weg → Report zu
    const zurueck = () => { if (!history.state?.stbBericht) berichtOffen = false; };
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') schliessen(); };
    window.addEventListener('popstate', zurueck);
    window.addEventListener('keydown', taste);
    window.addEventListener(BERICHT_SCHLIESSEN, schliessen);
    return () => {
      window.removeEventListener('popstate', zurueck);
      window.removeEventListener('keydown', taste);
      window.removeEventListener(BERICHT_SCHLIESSEN, schliessen);
      document.body.classList.remove('bericht-offen');
      berichtZustand.offen = false;
    };
  });
  // kurz: nur der Knopf „Report für den Arzt“ (z. B. auf der Startseite), ohne Export-Karte
  // kurz = einzelner Knopf, leiste = Knopf im Stil der Navigationsleiste (mit Symbol)
  let { kurz = false, leiste = false, pfad = '' }: { kurz?: boolean; leiste?: boolean; pfad?: string } = $props();

  // Auswahl, was in den Report soll. Leere Liste = alle Beschwerden.
  // (Den Gynäkologen gehen die Kopfschmerzen nichts an – deshalb lässt sich alles einzeln abwählen.)
  const istGewaehlt = (id: string) => auswahl.nur.length === 0 || auswahl.nur.includes(id);
  function umschalten(id: string) {
    const alle = beschwerden.map((b) => b.id);
    const jetzt = auswahl.nur.length ? auswahl.nur : alle;
    const neu = jetzt.includes(id) ? jetzt.filter((x) => x !== id) : [...jetzt, id];
    auswahl.nur = neu.length === alle.length ? [] : neu;
  }
  // Welche Abschnitte gedruckt werden
  const ABSCHNITTE: [keyof typeof auswahl.zeigen, string][] = [
    ['kurz', 'Auf einen Blick'], ['fragen', 'Meine Fragen'], ['uebersicht', 'Übersicht'], ['kurven', 'Verlaufskurven'],
    ['begleit', 'Beeinträchtigungen'], ['befinden', 'Befinden'], ['medikamente', 'Medikamente'], ['ausloeser', 'Auslöser'],
    ['fotos', 'Fotos'], ['einzeln', 'Alle Einträge'],
  ];

  const vonMs = $derived(zeitraumVon(zeitraum, arztfragen));
  const zeitVon = (e: Roh) => e.ereignis ?? e.eingabe;
  const imZeitraum = (e: Roh) => Date.parse(zeitVon(e)) >= vonMs;

  // ---------- Bericht (nur aktuelle Fassungen, ohne irrtümliche) ----------
  const aktuell = $derived(berichtOffen ? aktuelleFassungen().filter(imZeitraum).sort((a, b) => zeitVon(a).localeCompare(zeitVon(b))) : []);
  const befinden = $derived(aktuell.filter((e) => e.art === 'befinden'));
  // Nur die ausgewählten Beschwerden; alles Weitere rechnet darauf auf
  const schmerzen = $derived(aktuell.filter((e) => e.art === 'schmerz' && istGewaehlt(e.inhalt.beschwerde)));

  /*
    Fotos für den Bericht. Zwei Filter:
    • irrtümlich markierte Fotos bleiben draußen (genau wie in der Galerie),
    • bei eingeschränkter Auswahl nur Fotos, deren Stelle zu einer gewählten Beschwerde passt.
    Fotos, die zu gar keiner Beschwerde passen, bleiben immer drin – sonst würden sie
    stillschweigend verschwinden, ohne dass man es merkt.
  */
  /*
    Passt ein Foto zur Beschwerden-Auswahl? Diese Regel steht für sich, damit Bericht, PDF
    und CSV dieselbe Antwort bekommen (die CSV wird auch ohne geöffneten Bericht erzeugt).
    • Hängt das Foto fest an einer Beschwerde, entscheidet allein diese Zuordnung.
    • Sonst wird die Stelle verglichen.
    • Fotos, die zu gar keiner Beschwerde passen, bleiben drin – sonst würden sie
      stillschweigend verschwinden, ohne dass man es merkt.
  */
  const fotoPasst = $derived.by(() => {
    const worte = (nurGewaehlte: boolean) =>
      beschwerden
        .filter((b) => !nurGewaehlte || istGewaehlt(b.id))
        .flatMap((b) => [b.bezeichnung, b.stelle])
        .filter((w): w is string => !!w)
        .map((w) => w.toLowerCase());
    const gewaehlt = worte(true), alle = worte(false);
    return (f: Roh) => {
      if (!auswahl.nur.length) return true;
      if (f.inhalt?.beschwerde) return istGewaehlt(String(f.inhalt.beschwerde));
      const s = String(f.inhalt?.stelle ?? '').toLowerCase();
      if (gewaehlt.some((w) => s.includes(w))) return true;
      return !alle.some((w) => s.includes(w));
    };
  });

  /** Alle Fotos, die zum Zeitraum und zur Beschwerden-Auswahl passen (= die Auswahl-Tafel) */
  const fotosImBericht = $derived.by(() => {
    if (!berichtOffen || !auswahl.zeigen.fotos) return [];
    // „Irrtümlich“ markierte Fotos bleiben draußen – genau wie in der Galerie
    const irrtuemlich = new Set(
      alleEintraege.filter((e) => e.art === 'markierung' && e.inhalt?.irrtuemlich).map((e) => e.inhalt.ziel as string),
    );
    return aktuell.filter((e) => e.art === 'foto' && !irrtuemlich.has(e.id) && fotoPasst(e));
  });

  /** Ist dieses einzelne Foto angehakt? (abgewählte stehen in auswahl.ohneFotos) */
  const fotoDabei = (id: string) => !auswahl.ohneFotos.includes(id);
  /** Einzelnes Foto an- oder abwählen */
  function fotoUmschalten(id: string) {
    auswahl.ohneFotos = fotoDabei(id) ? [...auswahl.ohneFotos, id] : auswahl.ohneFotos.filter((x) => x !== id);
  }
  /** Nur die angehakten Fotos – diese stehen im Bericht und im PDF */
  const fotosGewaehlt = $derived(fotosImBericht.filter((f) => fotoDabei(f.id)));


  // ---------- „Auf einen Blick“ (Wunsch 18.11.2026) – dieselbe Rechnung für Bildschirm und PDF ----------
  // Trend: letzte 14 Tage gegen die 14 davor (alle Schmerzeinträge der gewählten Beschwerden, nicht nur der Zeitraum)
  const trendZeilen = $derived(berichtOffen
    ? trends(beschwerden.filter((b) => istGewaehlt(b.id)),
        aktuelleFassungen().filter((e) => e.art === 'schmerz' && istGewaehlt(e.inhalt?.beschwerde)), imZeitraum)
    : []);
  const medZahlen = $derived(haeufigkeiten(aktuell.filter((e) => e.art === 'medikament'), (e) => String(e.inhalt?.name ?? '')));
  const auslZahlen = $derived(haeufigkeiten(aktuell.filter((e) => e.art === 'ausloeser'), (e) => String(e.inhalt?.merkmal ?? '')));
  // Offene Fragen gelten unabhängig vom Zeitraum – sie sollen beim nächsten Termin auf den Tisch
  const offeneFragen = $derived(arztfragen.filter((f) => !f.erledigt));
  const tageMitEintrag = $derived(new Set(aktuell.filter((e) => ['befinden', 'schmerz'].includes(e.art)).map((e) => new Date(zeitVon(e)).toDateString())).size);
  const befSchnitt = (feld: 'geistig' | 'koerperlich') => {
    const w = befinden.map((e) => Number(e.inhalt[feld])).filter((x) => !Number.isNaN(x));
    return w.length ? komma(w.reduce((a, b) => a + b, 0) / w.length) : '–';
  };

  const proBeschwerde = $derived(beschwerden.filter((b) => istGewaehlt(b.id)).map((b) => {
    const liste = schmerzen.filter((s) => s.inhalt.beschwerde === b.id);
    // Häufigste Schmerzarten dieser Beschwerde (für die Übersicht)
    const zahl = new Map<string, number>();
    for (const s of liste) for (const a of s.inhalt.arten ?? []) zahl.set(a, (zahl.get(a) ?? 0) + 1);
    const arten = [...zahl].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([a, n]) => `${a} (${n}×)`).join(', ');
    return { b, liste, arten, k: kennzahlen(liste.map((s) => s.inhalt.staerke)) };
  }).filter((x) => x.liste.length));

  // Kurven: je Beschwerde eine Linie mit allen Stärken über die Zeit
  const kurvenSchmerz = $derived<Reihe[]>(proBeschwerde.map((x, i) => ({
    name: x.b.bezeichnung,
    farbe: FARBEN[i % FARBEN.length],
    punkte: x.liste.map((s) => ({ zeit: Date.parse(zeitVon(s)), wert: Number(s.inhalt.staerke) })).filter((p) => !Number.isNaN(p.wert)),
  })));
  const kurvenBefinden = $derived<Reihe[]>([
    { name: 'Geistig', farbe: FARBEN[0], punkte: befinden.map((e) => ({ zeit: Date.parse(zeitVon(e)), wert: Number(e.inhalt.geistig) })).filter((p) => !Number.isNaN(p.wert)) },
    { name: 'Körperlich', farbe: FARBEN[1], punkte: befinden.map((e) => ({ zeit: Date.parse(zeitVon(e)), wert: Number(e.inhalt.koerperlich) })).filter((p) => !Number.isNaN(p.wert)) },
  ]);
  const kurveVon = $derived(zeitraum === 'alle' ? undefined : vonMs);

  function drucken() { window.print(); }

  /** Bericht-Seite direkt an <body> hängen, damit beim Drucken nur sie erscheint */
  function nachBody(knoten: HTMLElement) {
    document.body.appendChild(knoten);
    return { destroy() { knoten.remove(); } };
  }

  // ---------- PDF: gleicher Inhalt wie der Bericht, als Datei ----------
  /** Zeitraum als Klartext, wie im Kopf des Berichts (zeitraum.ts) */
  const zeitraumText = () => zeitraumKlartext(zeitraum, vonMs);

  /** Dateiname mit Datum, damit mehrere Reports nicht durcheinandergehen */
  const dateiname = () => `schmerztagebuch_report_${lokalDatum()}.pdf`;


  let versandHinweis = $state('');
  let kannTeilen = $state(false);

  // Beim Öffnen des Berichts prüfen, ob das Gerät Dateien teilen kann (Handy: ja, Rechner oft nicht).
  // Teilen braucht eine sichere Verbindung – also die https-Adresse des Pi.
  $effect(() => {
    if (!berichtOffen) return;
    try {
      const probe = new File([new Blob([''], { type: 'application/pdf' })], 'probe.pdf', { type: 'application/pdf' });
      const n = navigator as Navigator & { canShare?: (d: { files?: File[] }) => boolean };
      kannTeilen = IST_APP || typeof n.canShare === 'function' && n.canShare({ files: [probe] });
    } catch {
      kannTeilen = false;
    }
  });

  /** PDF im Gerät speichern (Download-Ordner bzw. „Dateien") */
  async function pdfSpeichern() {
    if (auswahl.zeigen.fotos && fotosGewaehlt.length) versandHinweis = 'PDF wird gebaut – die Fotos brauchen einen Moment …';
    if (IST_APP) { await inDerAppTeilen(); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL((await pdfBauen()).blob());
    a.download = dateiname();
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    versandHinweis = 'PDF gespeichert – du findest es bei deinen Downloads.';
  }

  /**
   * PDF über das Gerät weitergeben: Es öffnet sich die übliche Auswahl
   * (WhatsApp, Signal, Mail, Threema …). Die Datei verlässt dabei nur dein Gerät
   * in die App, die du selbst auswählst.
   */
  async function pdfTeilen() {
    if (auswahl.zeigen.fotos && fotosGewaehlt.length) versandHinweis = 'PDF wird gebaut – die Fotos brauchen einen Moment …';
    if (IST_APP) { await inDerAppTeilen(); return; }
    const datei = new File([(await pdfBauen()).blob()], dateiname(), { type: 'application/pdf' });
    const n = navigator as Navigator & { share?: (d: { files?: File[]; title?: string; text?: string }) => Promise<void> };
    try {
      await n.share?.({ files: [datei], title: 'Schmerztagebuch – Report', text: `Report aus meinem Schmerztagebuch (${zeitraumText()}).` });
      versandHinweis = '';
    } catch (f) {
      // Abbruch durch den Nutzer ist kein Fehler
      if ((f as DOMException)?.name !== 'AbortError') versandHinweis = 'Teilen hat nicht geklappt – speichere das PDF und hänge es selbst an.';
    }
  }

  /**
   * Android-App (22.11.2026): Downloads gibt es dort nicht. Speichern, Senden und Mail öffnen alle das
   * Android-Menü „Teilen“ – dort stehen Mail, WhatsApp, Google Drive und „In Dateien speichern“.
   */
  async function inDerAppTeilen() {
    try {
      const geteilt = await dateiAusgeben((await pdfBauen()).blob(), dateiname(), 'Schmerztagebuch – Report');
      versandHinweis = geteilt ? '' : 'Abgebrochen – nichts verschickt.';
    } catch {
      versandHinweis = 'Teilen hat nicht geklappt. Bitte noch einmal versuchen.';
    }
  }

  /** Mail-Programm öffnen; das PDF wird vorher gespeichert und muss angehängt werden */
  async function perMail() {
    if (IST_APP) { await inDerAppTeilen(); return; }
    await pdfSpeichern();
    const betreff = encodeURIComponent(`Schmerztagebuch – Report (${zeitraumText()})`);
    const text = encodeURIComponent(`Guten Tag,\n\nim Anhang der Report aus meinem Schmerztagebuch für den Zeitraum ${zeitraumText()}.\n\n`
      + `Das PDF liegt gerade in meinen Downloads: ${dateiname()}\n\nViele Grüße\n${name}`);
    location.href = `mailto:?subject=${betreff}&body=${text}`;
    versandHinweis = `PDF gespeichert (${dateiname()}). Im Mail-Fenster bitte noch als Anhang hinzufügen.`;
  }

  // ---------- CSV (Inhalt: bericht-csv.ts) ----------
  function csvHerunterladen() {
    const text = csvText(alleEintraege, {
      imZeitraum, istGewaehlt, fotoDrin: (e) => auswahl.zeigen.fotos && fotoDabei(e.id) && fotoPasst(e),
      zeigen: auswahl.zeigen, vital: { an: auswahl.vital.an, vonMs: vitalVonMs }, neubeginnSeit: aktuellerNeubeginn()?.eingabe,
    });
    // „_auswahl“ im Namen, damit eine gefilterte Datei nicht mit dem vollständigen Archiv verwechselt wird
    const gefiltert = auswahl.nur.length > 0 || !auswahl.zeigen.befinden;
    // Browser: Download · Android-App: Menü „Teilen“
    void dateiAusgeben(new Blob([text], { type: 'text/csv;charset=utf-8' }), `schmerztagebuch_${lokalDatum()}${gefiltert ? '_auswahl' : ''}.csv`, 'Schmerztagebuch – Tabelle');
  }

  // Beeinträchtigungen im Zeitraum: wie oft und wann zuletzt (Warnzeichen zuerst, dann nach Häufigkeit)
  const begleitZahlen = $derived.by(() => {
    const zahl = new Map<string, { anzahl: number; zuletzt: string }>();
    // schmerzen sind nach Zeit sortiert, der zuletzt gesehene Eintrag ist also der jüngste
    for (const s of schmerzen) for (const b of s.inhalt.begleit ?? []) {
      zahl.set(b, { anzahl: (zahl.get(b)?.anzahl ?? 0) + 1, zuletzt: zeitVon(s) });
    }
    return [...zahl].sort((a, b) => Number(WARNZEICHEN.includes(b[0])) - Number(WARNZEICHEN.includes(a[0])) || b[1].anzahl - a[1].anzahl);
  });

  const name = $derived(`${anamnese.vorname} ${anamnese.nachname}`.trim() || sitzung.vorname || '');

  // ---------- Diabetes & Blutdruck (22.11.2026): eigener Zeitraum per Stellrad ----------
  const VITAL_ZEITRAEUME = [7, 14, 30, 60, 90, 180, 365].map((t) => ({ wert: t, text: `${t} Tage` }));
  const vitalVonMs = $derived(Date.now() - auswahl.vital.tage * 86_400_000);
  const vitalImReport = $derived(auswahl.vital.an ? vitalwerte.filter((v) => Date.parse(v.ereignis) >= vitalVonMs) : []);
  const vitalTeile = (pdf: boolean) => vitalTeileBauen(vitalImReport, pdf);

  /** Alle Werte des Berichts – dieselben für das Blatt am Bildschirm (Berichtsblatt.svelte) und das PDF (bericht-pdf.ts) */
  const daten: BerichtDaten = $derived({
    name, anamnese, zeitraumText: zeitraumText(), zeigen: auswahl.zeigen, tageMitEintrag, befinden, befSchnitt,
    trendZeilen, medZahlen, auslZahlen, offeneFragen,
    vital: vitalImReport.length ? { tage: auswahl.vital.tage, teile: vitalTeile(true) } : null,
    proBeschwerde, kurvenSchmerz, kurvenBefinden, kurveVon, begleitZahlen, fotos: fotosGewaehlt, auswertung: berichtAuswertung(schmerzen, aktuell, vonMs, Date.now()),
  });
  const pdfBauen = () => pdfAusDaten(daten);
</script>

{#if leiste}
  <!-- Knopf in der Navigationsleiste -->
  <!-- Hervorgehoben, solange ein Report offen ist; zweiter Klick schließt ihn wieder -->
  <button class="leiste" class:aktiv={berichtZustand.offen} aria-pressed={berichtZustand.offen}
          title={berichtZustand.offen ? 'Report schließen' : 'Report für den Arzt öffnen'}
          onclick={() => (berichtZustand.offen ? berichtSchliessen() : oeffnen())}>
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path d={pfad} fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    <span>Report</span>
  </button>
{:else if kurz}
  <!-- Nur der Report-Knopf -->
  <button class="haupt breit report" onclick={oeffnen}>📋 Report für den Arzt</button>
{:else}
<div class="karte block">
  <div class="zeile">
    <span class="titel">Zeitraum</span>
    <div class="optionen" role="radiogroup" aria-label="Zeitraum für den Export">
      {#each ZEITRAEUME as [w, t]}
        <button class:gewaehlt={zeitraum === w} role="radio" aria-checked={zeitraum === w} onclick={() => (zeitraum = w)}>{t}</button>
      {/each}
    </div>
  </div>
  <div class="knoepfe">
    <button class="haupt" onclick={oeffnen}>📄 Bericht für den Arzttermin (PDF)</button>
    <button class="zweit" onclick={csvHerunterladen}>📊 {auswahl.nur.length || !auswahl.zeigen.befinden ? 'Einträge der Auswahl' : 'Alle Einträge'} als CSV (Excel)</button>
  </div>
  {#if auswahl.nur.length || !auswahl.zeigen.befinden}
    <p class="auswahlstand">
      Auswahl aus dem Bericht ist aktiv:
      {auswahl.nur.length ? `${auswahl.nur.length} von ${beschwerden.length} Beschwerden` : 'alle Beschwerden'}{!auswahl.zeigen.befinden ? ', ohne Befinden' : ''}.
      <button class="zuruecksetzen" onclick={() => { auswahl.nur = []; auswahl.zeigen.befinden = true; }}>alles wieder einbeziehen</button>
    </p>
  {/if}
  <p class="leise klein">Im Bericht kannst du das PDF speichern oder direkt per WhatsApp, Signal oder Mail weitergeben.
    Die CSV enthält auch alte Fassungen und Markierungen – damit bleibt alles nachvollziehbar.
    Was du im Bericht abwählst, fehlt auch in der CSV; der Dateiname bekommt dann „_auswahl“.
    Tagebuch-Einträge sind weder im Bericht noch in der CSV enthalten.</p>
</div>
{/if}

{#if berichtOffen}
  <div class="bericht-seite" use:nachBody>
    <div class="steuerung">
      {#if IST_APP}
        <!-- Handy-App: ein Knopf – das Android-Menü „Teilen“ enthält Speichern, Mail, WhatsApp und Drucken -->
        <button class="haupt" onclick={pdfTeilen} title="PDF speichern, senden oder drucken">📤 PDF speichern<br />oder senden</button>
      {:else}
      <button class="haupt" onclick={pdfSpeichern} title="Bericht als PDF-Datei speichern">📄 PDF<br />sichern</button>
      {#if kannTeilen}
        <!-- Öffnet die Geräte-Auswahl: WhatsApp, Signal, Mail, … -->
        <button class="zweit" onclick={pdfTeilen} title="PDF an WhatsApp, Signal, Mail … weitergeben">📤 PDF<br />senden</button>
      {/if}
      <button class="zweit" onclick={perMail} title="Mail mit dem Bericht vorbereiten">✉ Per<br />Mail</button>
      <button class="zweit" onclick={drucken} title="Bericht ausdrucken">🖨 Drucken</button>
      {/if}
      <button class="zweit zurueck" onclick={schliessen} title="Report schließen und zurück zur App (auch Esc oder Zurück-Taste)">← Zurück</button>
      <!-- Zeitraum direkt im Report umstellen -->
      <div class="optionen" role="radiogroup" aria-label="Zeitraum des Reports">
        {#each ZEITRAEUME as [w, t]}
          <button class:gewaehlt={zeitraum === w} role="radio" aria-checked={zeitraum === w} onclick={() => (zeitraum = w)}>{t}</button>
        {/each}
      </div>
      <!-- Rückmeldung zum Speichern/Senden; am Handy steht hier sonst nichts -->
      {#if versandHinweis}<p class="versand" role="status">{versandHinweis}</p>{/if}
      {#if !kannTeilen}
        <p class="versand leise">Direktes Senden bietet dein Gerät hier nicht an. „Als PDF speichern" und die Datei
          dann selbst in WhatsApp oder in die Mail hängen. Am Handy klappt „PDF senden“ meist, wenn du die
          <strong>https</strong>-Adresse des Heimservers benutzt.</p>
      {/if}
    </div>
    <!-- Was soll in den Report? Nur auf dem Bildschirm, nicht im Ausdruck. -->
    <div class="auswahl">
      <div class="gruppe">
        <span class="titel">Beschwerden</span>
        {#if beschwerden.length}
          <button class="alle" onclick={() => (auswahl.nur = [])} class:gewaehlt={!auswahl.nur.length}>alle</button>
          {#each beschwerden as b (b.id)}
            <button class:gewaehlt={istGewaehlt(b.id)} aria-pressed={istGewaehlt(b.id)} onclick={() => umschalten(b.id)}>
              {istGewaehlt(b.id) ? '✓' : '○'} {b.bezeichnung}
            </button>
          {/each}
        {:else}<span class="leise">noch keine</span>{/if}
      </div>
      <div class="gruppe">
        <span class="titel">Abschnitte</span>
        {#each ABSCHNITTE as [k, t]}
          <button class:gewaehlt={auswahl.zeigen[k]} aria-pressed={auswahl.zeigen[k]} onclick={() => (auswahl.zeigen[k] = !auswahl.zeigen[k])}>{auswahl.zeigen[k] ? '✓' : '○'} {t}</button>
        {/each}
      </div>
      {#if vitalwerte.length}
        <!-- Diabetes & Blutdruck: Haken (Ja/Nein) und eigener Zeitraum (Stellrad) -->
        <div class="gruppe vitalwahl">
          <span class="titel">Diabetes- & Blutdruckwerte mit in den Report aufnehmen</span>
          <span class="leise klein">(Blutzucker, Blutdruck, Insulin, Notfall-Medikamente)</span>
          <div class="janein">
            <button class:gewaehlt={auswahl.vital.an} aria-pressed={auswahl.vital.an} onclick={() => (auswahl.vital.an = true)}>✓ Ja</button>
            <button class:gewaehlt={!auswahl.vital.an} aria-pressed={!auswahl.vital.an} onclick={() => (auswahl.vital.an = false)}>Nein</button>
          </div>
          {#if auswahl.vital.an}
            <span class="titel klein">Zeitraum</span>
            <Stellrad werte={VITAL_ZEITRAEUME} bind:wert={auswahl.vital.tage} label="Zeitraum für Blutzucker und Blutdruck" />
            <span class="leise klein">{vitalImReport.length} Einträge im Zeitraum</span>
          {/if}
        </div>
      {/if}
      <p class="leise klein">Alles, was hier abgewählt ist, steht weder im Bericht noch im PDF noch in der CSV-Datei.
        Deine Einträge selbst bleiben unberührt: Abwählen blendet nur aus, gelöscht wird nichts.</p>
    </div>
    <Berichtsblatt d={daten} vitalBildschirm={vitalImReport.length ? vitalTeile(false) : []} {fotosImBericht} {fotoDabei} {fotoUmschalten} />
  </div>
{/if}

<style>
  /* Hinweis in der Export-Karte, wenn eine Auswahl aktiv ist */
  .auswahlstand { margin: 0; font-size: 0.88rem; color: var(--blau); }
  .zuruecksetzen {
    min-height: 36px; padding: 0 10px; margin-left: 6px; border-radius: 10px; cursor: pointer; font: inherit;
    font-size: 0.86rem; color: var(--blau); background: transparent; border: 1.5px solid currentColor;
  }

  /* Auswahlfeld über dem Bericht */
  .auswahl {
    max-width: 21cm; margin: 0 auto 10px; padding: 10px 14px; border-radius: 14px;
    background: var(--karte); display: grid; gap: 8px;
    /* 22.11.2026: Spalte nie breiter als der Bildschirm (sonst lief die Auswahl am Handy rechts hinaus) */
    grid-template-columns: minmax(0, 1fr);
  }
  .auswahl { text-align: center; }
  .auswahl .gruppe { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; justify-content: center; }
  .auswahl .titel { font-weight: 500; flex-basis: 100%; }
  .auswahl button {
    min-height: 40px; padding: 0 12px; border-radius: 11px; cursor: pointer; font: inherit; font-size: 0.92rem;
    color: var(--text); background: transparent; border: 1.5px solid color-mix(in srgb, var(--leise) 45%, transparent);
  }
  .auswahl button.gewaehlt { border-color: var(--blau); color: var(--blau); background: color-mix(in srgb, var(--blau) 10%, transparent); }
  .auswahl .klein { font-size: 0.85rem; margin: 0; }
  @media print { .auswahl { display: none; } }

  /* Rückmeldung und Hinweis zum Senden */
  .versand { flex: 1 1 100%; margin: 2px 0 0; font-size: 0.85rem; }
  .versand.leise { color: var(--leise); }
  @media print { .versand { display: none; } }

  /* Knopf in der Navigationsleiste – wie die anderen Punkte dort */
  .leiste {
    flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
    min-height: 56px; border: none; background: none; color: var(--leise); cursor: pointer;
    font-size: 0.75rem; border-radius: 14px; padding: 6px 4px;
  }
  .leiste.aktiv { color: var(--text); background: color-mix(in srgb, var(--akzent) 22%, transparent); font-weight: 500; }
  .leiste:hover { color: var(--text); background: color-mix(in srgb, var(--akzent) 14%, transparent); }
  .leiste:focus-visible { outline: 3px solid var(--blau); outline-offset: 2px; }
  @media (max-width: 480px) { .leiste { font-size: 0.66rem; padding: 6px 1px; } }
  .leiste { min-width: 0; flex-basis: 0; overflow-wrap: normal; word-break: keep-all; } /* gleich breit wie die anderen Leistenpunkte (23.11.2026) */
  @media (max-width: 360px) { .leiste { font-size: 0.56rem; } }
  .block { display: grid; gap: 10px; }
  .zeile { display: flex; justify-content: center; flex-wrap: wrap; align-items: center; gap: 10px; flex-wrap: wrap; }
  .titel { font-weight: 500; }
  .optionen { display: flex; justify-content: center; gap: 6px; flex-wrap: wrap; }
  .optionen button {
    min-height: 44px; padding: 0 12px; border-radius: 12px; cursor: pointer; font-size: 0.9rem; color: var(--text);
    border: 1.5px solid color-mix(in srgb, var(--leise) 40%, transparent); background: transparent;
  }
  .optionen button.gewaehlt { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); font-weight: 500; }
  .knoepfe { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }
  .klein { font-size: 0.85rem; margin: 0; }

  /* Bericht: bildschirmfüllend, schlicht schwarz auf weiß (gut lesbar und druckbar) */
  .bericht-seite { position: fixed; inset: 0; z-index: 60; overflow: auto; background: #fff; color: #111; padding-top: env(safe-area-inset-top); }
  /* Die Navigationsleiste bleibt neben dem Report sichtbar und bedienbar – so kommt man immer zurück.
     Handy: Leiste unten → unten Platz lassen. Tablet/Computer: Leiste links (104 px) → links freilassen. */
  :global(body.bericht-offen .nav) { z-index: 70; }
  .bericht-seite { padding-bottom: calc(84px + env(safe-area-inset-bottom)); }
  @media (min-width: 700px) and (orientation: landscape) {
    .bericht-seite { left: 104px; padding-bottom: 0; }
  }
  .steuerung > button.zurueck { font-weight: 600; border-width: 1.5px; border-color: #1f3d5c; }
  /* Knopfleiste als Raster (Handy 3 Spalten, verrutscht nicht seitlich); 14.12.2026 (U6): so breit wie das Blatt (800 px), Kartenfarbe, 16 px Abstand nach unten; Knöpfe füllen die Zeile */
  .steuerung {
    position: sticky; top: 0; z-index: 2;
    display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 6px;
    max-width: 800px; margin: 0 auto 16px; border-radius: 0 0 14px 14px; color: var(--text, #111);
    padding: 8px; background: var(--karte, #f2f2f2); box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  }
  .steuerung > button {
    min-height: 46px; padding: 5px 3px;
    font-size: 0.78rem; line-height: 1.15; white-space: normal;
    border: 1px solid #b7c3d0; border-radius: 10px;
    background: #fff; color: #1f3d5c; cursor: pointer;
  }
  .steuerung > button.haupt { background: var(--akzent, #4a7c3f); color: var(--auf-akzent, #fff); border-color: transparent; font-weight: 600; }
  /* Zeitraum und Hinweise bekommen jeweils eine eigene volle Zeile */
  .steuerung .optionen { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .steuerung .optionen button { min-height: 40px; padding: 4px 11px; font-size: 0.8rem; }
  .steuerung .versand { grid-column: 1 / -1; margin: 0; font-size: 0.78rem; }
  @media print {
    :global(body > *:not(.bericht-seite)) { display: none !important; }
    .bericht-seite { position: static; overflow: visible; }
    .steuerung { display: none; }
  }
  /* Diabetes & Blutdruck im Report (22.11.2026) */
  /* 22.11.2026: als Raster untereinander, nie breiter als der Bildschirm (vorher wich es am Handy seitlich aus) */
  .auswahl .vitalwahl { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 8px; }
  .auswahl .vitalwahl > :global(*) { max-width: 100%; }
  .auswahl .janein { display: flex; gap: 6px; justify-content: center; }
  .auswahl .klein { font-size: 0.85rem; }
</style>
