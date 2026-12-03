<!--
  Export.svelte – Daten mitnehmen: Bericht für den Arzttermin (Drucken / als PDF speichern) und CSV für Excel.
  • Bericht: Zeitraum wählen → übersichtliche Seite mit Zusammenfassung und Tabellen → „Drucken“ →
    im Druckfenster „Als PDF speichern“ wählen. Alles wird auf dem eigenen Gerät erzeugt, nichts geht ins Internet.
  • CSV: ALLE Einträge inklusive alter Fassungen und Markierungen (vollständig nachvollziehbar),
    mit Semikolon getrennt und deutscher Zeichenkodierung, damit Excel sie direkt öffnet.
  • Werte sind Zusammenfassungen, keine medizinische Bewertung.
-->
<script lang="ts">
  import { alleEintraege, aktuelleFassungen, beschwerden, arztfragen, arztfrageAbhaken, vorNeubeginn, aktuellerNeubeginn, type Roh } from '../daten/speicher.svelte';
  import { trends, haeufigkeiten, TREND_TEXT, TREND_PDF, komma } from '../daten/kurzfassung';
  import { anamnese } from '../anamnese.svelte';
  import { datumText, uhrText, zeitText, lokalDatum } from '../daten/zeit';
  import { sitzung } from '../api.svelte';
  import { WARNZEICHEN, BEREICH_VON } from './Begleitung.svelte';
  import { Pdf } from '../pdf';
  import Verlaufskurve from './Verlaufskurve.svelte';
  import { FARBEN, type Reihe } from '../diagramm';
  import { auswahl, berichtZustand, berichtSchliessen, BERICHT_SCHLIESSEN } from '../reportauswahl.svelte';
  import { fotoUrl } from '../daten/fotos';
  import { IST_APP } from '../basis';
  import { dateiAusgeben } from '../allein/teilen';
  import { vitalwerte } from '../daten/speicher.svelte';
  import { tendenzen, kennzahlen as vitalKennzahlen, PFEIL, PFEIL_PDF } from '../daten/vital';
  import Stellrad from './Stellrad.svelte';
  import { legende } from '../design/skalen';
  /** Legenden der beiden 1–10-Skalen (Bildschirm und PDF aus derselben Quelle) */
  const SKALEN = [
    { titel: 'Schmerzstärke (1 = keine Schmerzen, 10 = unerträglich)', stufen: legende('schmerz') },
    { titel: 'Befinden (1 = sehr gut, 10 = extrem schlecht)', stufen: legende('befinden') },
  ];

  const ZEITRAEUME = [['30', '30 Tage'], ['90', '3 Monate'], ['180', '6 Monate'], ['365', '1 Jahr'], ['alle', 'Alles']] as const;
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

  const vonMs = $derived(zeitraum === 'alle' ? 0 : Date.now() - Number(zeitraum) * 86_400_000);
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

  /** Beschriftung unter einem Foto: Datum, Stelle, Beschreibung */
  const fotoText = (f: Roh) =>
    [zeitText(zeitVon(f), f.inhalt?.zeit), f.inhalt?.stelle, f.inhalt?.beschreibung].filter(Boolean).join(' · ');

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
  const haeufigText = (h: { name: string; anzahl: number; tage: number }) => `${h.name}: ${h.anzahl}× an ${h.tage} ${h.tage === 1 ? 'Tag' : 'Tagen'}`;

  function kennzahlen(werte: number[]) {
    if (!werte.length) return null;
    const summe = werte.reduce((a, b) => a + b, 0);
    return { anzahl: werte.length, schnitt: (summe / werte.length).toFixed(1).replace('.', ','), min: Math.min(...werte), max: Math.max(...werte) };
  }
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
  /** Zeitraum als Klartext, wie im Kopf des Berichts */
  const zeitraumText = () => (zeitraum === 'alle'
    ? 'alle Einträge'
    : `${datumText(new Date(vonMs).toISOString())} bis ${datumText(new Date().toISOString())}`);

  /** Dateiname mit Datum, damit mehrere Reports nicht durcheinandergehen */
  const dateiname = () => `schmerztagebuch_report_${lokalDatum()}.pdf`;

  /**
   * Baut das PDF komplett im Gerät (eigener PDF-Bauer, siehe lib/pdf.ts).
   * Inhalt und Reihenfolge sind die gleichen wie im Bericht auf dem Bildschirm.
   */
  /*
    Ein Foto für das PDF holen. Es wird über ein <canvas> neu als JPEG gespeichert:
    So steht im PDF garantiert ein JPEG (auch wenn das Original ein PNG ist) und die
    Datei bleibt handlich. Alles passiert auf dem eigenen Gerät, nichts geht ins Internet.
  */
  async function jpegHolen(adresse: string): Promise<{ bytes: Uint8Array; breite: number; hoehe: number } | null> {
    try {
      const antwort = await fetch(adresse);
      if (!antwort.ok) return null;
      const bild = await createImageBitmap(await antwort.blob());
      const faktor = Math.min(1, 1200 / Math.max(bild.width, bild.height));   // nicht größer als nötig
      const b = Math.max(1, Math.round(bild.width * faktor));
      const h = Math.max(1, Math.round(bild.height * faktor));
      const tafel = document.createElement('canvas');
      tafel.width = b; tafel.height = h;
      const stift = tafel.getContext('2d');
      if (!stift) return null;
      stift.drawImage(bild, 0, 0, b, h);
      bild.close();
      const jpeg: Blob | null = await new Promise((fertig) => tafel.toBlob((x) => fertig(x), 'image/jpeg', 0.82));
      if (!jpeg) return null;
      return { bytes: new Uint8Array(await jpeg.arrayBuffer()), breite: b, hoehe: h };
    } catch {
      return null;   // lieber ein Foto weniger als ein Bericht, der gar nicht entsteht
    }
  }

  async function pdfBauen(): Promise<Pdf> {
    const p = new Pdf({ fusstext: 'Schmerztagebuch – im eigenen Netz erstellt, nicht ärztlich bewertet' });

    p.ueberschrift('Schmerztagebuch – Report für den Arzt', 1);
    if (name) p.absatz(name + (anamnese.geburtsdatum ? `  ·  geb. ${new Date(anamnese.geburtsdatum).toLocaleDateString('de-DE')}` : ''), { fett: true, groesse: 11, abstand: 2 });
    p.absatz(`Zeitraum: ${zeitraumText()}  ·  erstellt am ${datumText(new Date().toISOString())}, ${uhrText(new Date().toISOString())} Uhr`, { groesse: 9, abstand: 4 });
    p.absatz('Skala jeweils 1 = am besten (sehr gut / keine Schmerzen) bis 10 = am schlechtesten. Selbst erfasste Angaben, '
      + 'keine ärztliche Bewertung. Korrigierte Einträge erscheinen in der aktuellen Fassung, als irrtümlich markierte sind nicht enthalten.',
      { groesse: 8, grau: 0.35 });

    // Auf einen Blick
    if (auswahl.zeigen.kurz) {
      p.ueberschrift('Auf einen Blick');
      p.absatz(`Einträge an ${tageMitEintrag} Tagen im Zeitraum.`
        + (befinden.length ? ` Befinden im Schnitt: geistig ${befSchnitt('geistig')}, körperlich ${befSchnitt('koerperlich')}.` : ''), { groesse: 9, abstand: 3 });
      if (trendZeilen.length) {
        p.tabelle(['Beschwerde', 'Ø letzte 14 Tage', 'Ø 14 Tage davor', 'Entwicklung', 'Tage mit Stärke 7 oder mehr', 'Tage mit Eintrag'],
          trendZeilen.map((z) => [z.bezeichnung, komma(z.jetzt), komma(z.vorher), TREND_PDF[z.trend], z.starkeTage, z.tageMitEintrag]),
          [26, 14, 14, 18, 14, 14]);
      }
      if (auswahl.zeigen.medikamente && medZahlen.length) p.absatz('Medikamente: ' + medZahlen.map(haeufigText).join(' · '), { groesse: 9, abstand: 2 });
      if (auswahl.zeigen.ausloeser && auslZahlen.length) p.absatz('Notierte Auslöser: ' + auslZahlen.map(haeufigText).join(' · '), { groesse: 9, abstand: 2 });
      p.absatz('Entwicklung: Vergleich der Durchschnitte, ab 0,75 Punkten Unterschied „besser“ bzw. „stärker“. Reine Zählung, keine Bewertung.', { groesse: 7.5, grau: 0.4 });
    }
    // Legende der Skalen (22.11.2026: „im Report fehlen Legenden, z. B. die Schmerzskala“)
    p.ueberschrift('Legende: Skalen');
    for (const sk of SKALEN) p.skala(sk.titel, sk.stufen);

    // Meine Fragen
    if (auswahl.zeigen.fragen && offeneFragen.length) {
      p.ueberschrift('Meine Fragen für diesen Termin');
      p.liste(offeneFragen.map((f) => f.text));
    }

    // Diabetes & Blutdruck (eigener Zeitraum)
    if (vitalImReport.length) {
      p.ueberschrift(`Diabetes & Blutdruck (letzte ${auswahl.vital.tage} Tage)`);
      for (const teil of vitalTeile(true)) {
        p.ueberschrift(teil.titel, 3);
        if (teil.text) p.absatz(teil.text, { groesse: 9, abstand: 2 });
        p.tabelle(teil.kopf, teil.zeilen, teil.anteile);
      }
      p.absatz('Tendenz aus den letzten 10 Messungen (Ausgleichsgerade). Reine Rechnung, keine Bewertung.', { groesse: 7.5, grau: 0.4 });
    }

    // Diagnosen und Vorerkrankungen (eigene Angaben)
    if (anamnese.diagnosen.length || anamnese.vorerkrankungen.length) {
      p.ueberschrift('Bekannte Diagnosen und Vorerkrankungen (eigene Angaben)');
      p.liste([
        ...anamnese.diagnosen.map((d) => `${d.text}${d.icd ? ` (${d.icd})` : ''}${d.seit ? `, seit ${d.seit}` : ''}${d.von ? ` – ${d.von}` : ''}`),
        ...anamnese.vorerkrankungen.map((d) => `${d.text}${d.seit ? `, seit ${d.seit}` : ''}`),
      ]);
    }

    // Übersicht
    if (auswahl.zeigen.uebersicht) {
    p.ueberschrift('Übersicht der Beschwerden');
    if (proBeschwerde.length) {
      p.tabelle(['Beschwerde / Stelle', 'Ein- träge', 'Ø Stärke', 'niedrigster – höchster', 'zuletzt', 'Schmerzart (häufigste)'],
        proBeschwerde.map((x) => [x.b.bezeichnung, x.k?.anzahl, x.k?.schnitt, `${x.k?.min} – ${x.k?.max}`,
          `${x.liste.at(-1)?.inhalt.staerke} (${datumText(zeitVon(x.liste.at(-1)!))})`, x.arten]),
        [28, 8, 8, 14, 16, 26]);
    } else p.absatz('Keine Schmerzeinträge im Zeitraum.');
    }

    // Verlaufskurven – dieselbe Rechnung wie auf dem Bildschirm
    if (auswahl.zeigen.kurven) {
      p.ueberschrift('Verlauf');
      p.absatz('Die eingetragenen Werte in zeitlicher Folge.', { groesse: 9, abstand: 4 });
      p.ueberschrift('Schmerzstärke je Beschwerde', 3);
      p.kurve(kurvenSchmerz, { von: kurveVon, bis: Date.now() });
      if (auswahl.zeigen.befinden) {
        p.ueberschrift('Befinden (geistig und körperlich)', 3);
        p.kurve(kurvenBefinden, { von: kurveVon, bis: Date.now(), hoehe: 120 });
      }
    }

    // Beeinträchtigungen
    if (auswahl.zeigen.begleit && begleitZahlen.length) {
      p.ueberschrift('Beeinträchtigungen im Zeitraum');
      p.absatz('Eigene Angaben neben dem Schmerz, nach Häufigkeit. Mit * sind Angaben gekennzeichnet, die in der App als mögliche '
        + 'Warnzeichen hinterlegt sind – sie sagen nichts darüber aus, was tatsächlich vorlag.', { groesse: 8, grau: 0.35 });
      p.tabelle(['Beeinträchtigung', 'Bereich', 'wie oft', 'zuletzt am'],
        begleitZahlen.map(([n, z]) => [(WARNZEICHEN.includes(n) ? '* ' : '') + n, BEREICH_VON(n), `${z.anzahl}×`, datumText(z.zuletzt)]),
        [38, 30, 14, 18]);
    }

    // Fotos
    if (auswahl.zeigen.fotos && fotosGewaehlt.length) {
      p.ueberschrift('Fotos');
      p.absatz('Aufnahmen aus dem Tagebuch im gewählten Zeitraum.', { groesse: 9, abstand: 4 });
      for (const f of fotosGewaehlt) {
        const bild = await jpegHolen(fotoUrl(f.inhalt.ausschnitt || f.inhalt.original));
        if (bild) p.foto(bild.bytes, bild.breite, bild.hoehe, 240, fotoText(f));
      }
    }

    // Befinden
    if (auswahl.zeigen.befinden) {
    p.ueberschrift('Befinden');
    if (befinden.length) {
      const g = kennzahlen(befinden.map((e) => e.inhalt.geistig));
      const k = kennzahlen(befinden.map((e) => e.inhalt.koerperlich));
      p.absatz(`${befinden.length} Einträge  ·  geistig Ø ${g?.schnitt} (beste ${g?.min}, schlechteste ${g?.max})  ·  `
        + `körperlich Ø ${k?.schnitt} (beste ${k?.min}, schlechteste ${k?.max})`, { groesse: 9 });
      p.tabelle(['Datum / Zeit', 'Art', 'Geistig', 'Körperlich', 'Gewicht'],
        befinden.map((e) => [zeitText(zeitVon(e), e.inhalt.zeit), e.inhalt.art === 'tag' ? 'Tagesabfrage' : 'zwischendurch',
          e.inhalt.geistig, e.inhalt.koerperlich, e.inhalt.gewicht ?? '']),
        [34, 22, 14, 16, 14]);
    } else p.absatz('Keine Einträge im Zeitraum.');
    }

    // Alle Schmerzeinträge je Beschwerde
    if (auswahl.zeigen.einzeln) {
    p.ueberschrift('Schmerzen je Beschwerde – alle Einträge');
    if (!proBeschwerde.length) p.absatz('Keine Schmerzeinträge im Zeitraum.');
    for (const x of proBeschwerde) {
      p.ueberschrift(x.b.bezeichnung, 3);
      p.absatz(`${x.k?.anzahl} Einträge  ·  Ø ${x.k?.schnitt}  ·  niedrigster ${x.k?.min}  ·  höchster ${x.k?.max}  ·  zuletzt ${x.liste.at(-1)?.inhalt.staerke}`,
        { groesse: 9, abstand: 4 });
      p.tabelle(['Datum / Zeit', 'Stelle', 'Stärke', 'Beeinträchtigungen', 'Notiz'],
        x.liste.map((s) => [zeitText(zeitVon(s), s.inhalt.zeit),
          s.inhalt.genauer?.length ? s.inhalt.genauer.join(', ') : s.inhalt.stelle, s.inhalt.staerke,
          (s.inhalt.begleit ?? []).join(', '),
          [(s.inhalt.arten ?? []).join(', '), s.inhalt.notiz, s.inhalt.antwort].filter(Boolean).join(' · ')]),
        [17, 27, 8, 20, 28]);
    }
    }

    p.luft(6);
    p.absatz('Persönliche Tagebuch-Notizen sind in diesem Report nicht enthalten. Alle Einträge sind mit Datum, Uhrzeit und '
      + 'Prüfsumme gespeichert; Korrekturen bleiben nachvollziehbar.', { groesse: 8, grau: 0.4 });
    return p;
  }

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

  // ---------- CSV ----------
  /** Zelle sicher machen: Anführungszeichen verdoppeln; Formeln (=,+,-,@) entschärfen */
  function zelle(w: unknown): string {
    let t = w === undefined || w === null ? '' : String(w);
    if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
    return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  }
  function csvHerunterladen() {
    const nbSeit = aktuellerNeubeginn()?.eingabe;
    const ersetztDurch = new Map(alleEintraege.filter((e) => e.ersetzt).map((e) => [e.ersetzt!, e.id]));
    const irrtum = new Map(alleEintraege.filter((e) => e.art === 'markierung' && e.inhalt?.irrtuemlich).map((e) => [e.inhalt.ziel, e.inhalt.grund]));
    const kopf = ['Datum', 'Uhrzeit', 'Zeitangabe', 'Art', 'Stelle', 'Geistig (1-10)', 'Körperlich (1-10)', 'Schmerz (1-10)', 'Schmerzart', 'Beeinträchtigungen',
      'Gewicht (kg)', 'Notiz/Text', 'Status', 'Grund', 'Eingetragen am', 'Eingetragen von', 'Kennung', 'Ersetzt Kennung'];
    // Die Auswahl aus dem Report gilt auch hier: abgewählte Beschwerden und Abschnitte bleiben draußen.
    // Markierungen folgen ihrem Ziel – sonst stünde im Export eine Korrektur ohne den Eintrag dazu.
    // Korrigierte Beschwerden bekommen eine neue Kennung – deshalb bis zur neuesten durchgehen
    const neueste = (id: string): string => {
      let x = id;
      const gesehen = new Set<string>();
      while (ersetztDurch.has(x) && !gesehen.has(x)) { gesehen.add(x); x = ersetztDurch.get(x)!; }
      return x;
    };
    const drin = (e: Roh): boolean => {
      // Auch die Beschwerde selbst (Name und Stelle) bleibt draußen, wenn sie abgewählt ist
      if (e.art === 'beschwerde') return istGewaehlt(neueste(e.id));
      if (e.art === 'schmerz') return istGewaehlt(neueste(e.inhalt?.beschwerde ?? ''));
      if (e.art === 'befinden') return auswahl.zeigen.befinden;
      if (e.art === 'foto') return auswahl.zeigen.fotos && fotoDabei(e.id) && fotoPasst(e);
      if (e.art === 'medikament') return auswahl.zeigen.medikamente;
      if (e.art === 'ausloeser') return auswahl.zeigen.ausloeser;
      if (e.art === 'vitalwert') return auswahl.vital.an && Date.parse(zeitVon(e)) >= vitalVonMs;
      if (e.art === 'arztfrage') return auswahl.zeigen.fragen;
      if (e.art === 'markierung') {
        const ziel = alleEintraege.find((x) => x.id === e.inhalt?.ziel);
        return !ziel || drin(ziel);
      }
      return true;
    };
    const zeilen = alleEintraege
      // ohne Einstellungen, Anamnese und ohne Tagebuch-Einträge (die bleiben privat)
      .filter((e) => !['einstellungen', 'anamnese', 'notiz', 'pzn'].includes(e.art) && (imZeitraum(e) || e.art === 'vitalwert') && drin(e))
      .filter((e) => !vorNeubeginn(e, nbSeit) && !(e.art === 'markierung' && (e.inhalt?.neubeginn || e.inhalt?.aufheben)))
      .filter((e) => e.art !== 'markierung' || !nbSeit || e.eingabe >= nbSeit)
      .sort((a, b) => zeitVon(a).localeCompare(zeitVon(b)))
      .map((e) => {
        const i = e.inhalt ?? {};
        const status = ersetztDurch.has(e.id) ? 'alte Fassung' : irrtum.has(e.id) ? 'irrtümlich' : e.ersetzt ? 'Korrektur' : 'aktuell';
        const stelle = i.genauer?.length ? i.genauer.join(', ') : i.stelle ?? (e.art === 'markierung' ? 'Markierung' : '');
        const zeitArt = i.zeit?.art ? ({ zeitpunkt: 'genau', zeitraum: 'Zeitraum bis ' + (i.zeit.bis ? datumText(i.zeit.bis) + ' ' + uhrText(i.zeit.bis) : ''), tageszeit: i.zeit.tageszeit, ganzertag: 'ganzer Tag' } as Record<string, string>)[i.zeit.art] : 'genau';
        return [new Date(zeitVon(e)).toLocaleDateString('de-DE'), uhrText(zeitVon(e)), zeitArt, e.art, stelle, i.geistig, i.koerperlich, i.staerke, (i.arten ?? []).join(', '), (i.begleit ?? []).join(', '),
          i.gewicht, i.notiz ?? i.text ?? i.beschreibung ?? i.name ?? i.merkmal ?? i.titel ?? (e.art === 'vitalwert'
            ? [i.zucker !== undefined ? `Blutzucker ${i.zucker} mg/dl` : '', i.sys !== undefined ? `Blutdruck ${i.sys}/${i.dia} mmHg` : '', i.puls !== undefined ? `Puls ${i.puls}` : '',
               i.insulin !== undefined ? `Insulin ${i.insulin} IE ${i.sorte ?? ''}`.trim() : '', i.notfall ? `Notfall-Medikament ${i.notfall}` : ''].filter(Boolean).join('; ')
            : e.art === 'markierung' ? 'betrifft ' + i.ziel : ''), status,
          i.grund ?? irrtum.get(e.id) ?? '', `${datumText(e.eingabe)} ${uhrText(e.eingabe)}`, e.benutzer ?? '', e.id, e.ersetzt ?? ''];
      });
    const text = '﻿' + [kopf, ...zeilen].map((z) => z.map(zelle).join(';')).join('\r\n');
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
  /*
    Unterabschnitte für Bericht UND PDF (gleiche Quelle → gleicher Inhalt):
    Blutzucker, Insulin, Blutdruck (+ Puls), Notfall-Medikamente – je mit Kurzfassung und Tabelle, neueste zuerst.
  */
  interface VitalTeil { titel: string; text: string; kopf: string[]; zeilen: (string | number)[][]; anteile: number[] }
  const wann = (iso: string) => `${datumText(iso)} ${uhrText(iso)}`;
  const komma1 = (x: number) => String(x).replace('.', ',');
  function vitalTeile(pdf: boolean): VitalTeil[] {
    // Bildschirm: Pfeil + Wort; PDF: nur das Wort (die Standardschrift kennt keine Pfeile)
    const tend = (t: keyof typeof PFEIL | null) => (t ? `, Tendenz ${pdf ? PFEIL_PDF[t] : `${PFEIL[t]} ${PFEIL_PDF[t]}`}` : '');
    const neuZuerst = <T,>(l: T[]) => [...l].reverse();
    const teile: VitalTeil[] = [];
    const zu = vitalImReport.filter((v) => v.zucker !== undefined);
    if (zu.length) {
      const k = vitalKennzahlen(zu.map((v) => v.zucker!))!;
      teile.push({ titel: 'Blutzucker', text: `${k.anzahl} Messungen, Ø ${k.mittel} mg/dl (${k.min}–${k.max})${tend(tendenzen(zu.slice(-10)).zucker)}`,
        kopf: ['Datum / Zeit', 'Blutzucker (mg/dl)'], zeilen: neuZuerst(zu).map((v) => [wann(v.ereignis), v.zucker!]), anteile: [55, 45] });
    }
    const ins = vitalImReport.filter((v) => v.insulin !== undefined);
    if (ins.length) {
      const summe = ins.reduce((a, v) => a + v.insulin!, 0);
      teile.push({ titel: 'Insulin', text: `${ins.length} Gaben, zusammen ${komma1(summe)} IE`,
        kopf: ['Datum / Zeit', 'Einheiten (IE)', 'Sorte'], zeilen: neuZuerst(ins).map((v) => [wann(v.ereignis), komma1(v.insulin!), v.sorte ?? '']), anteile: [40, 25, 35] });
    }
    const dr = vitalImReport.filter((v) => v.sys !== undefined);
    if (dr.length) {
      const ks = vitalKennzahlen(dr.map((v) => v.sys!))!, kd = vitalKennzahlen(dr.map((v) => v.dia!))!;
      teile.push({ titel: 'Blutdruck', text: `${ks.anzahl} Messungen, Ø ${ks.mittel}/${kd.mittel} mmHg (oben ${ks.min}–${ks.max})${tend(tendenzen(dr.slice(-10)).blutdruck)}`,
        kopf: ['Datum / Zeit', 'Blutdruck (mmHg)', 'Puls'], zeilen: neuZuerst(dr).map((v) => [wann(v.ereignis), `${v.sys}/${v.dia}`, v.puls ?? '–']), anteile: [45, 30, 25] });
    }
    const nf = vitalImReport.filter((v) => v.notfall);
    if (nf.length) {
      teile.push({ titel: 'Notfall-Medikamente', text: `${nf.length}× genommen`,
        kopf: ['Datum / Zeit', 'Medikament'], zeilen: neuZuerst(nf).map((v) => [wann(v.ereignis), v.notfall!]), anteile: [45, 55] });
    }
    return teile;
  }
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
        <button class="haupt" onclick={pdfTeilen} title="PDF an WhatsApp, Signal, Mail … weitergeben">📤 PDF<br />senden</button>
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
    <article class="bericht">
      <header>
        <h1>Schmerztagebuch – Report für den Arzt</h1>
        <p>{#if name}<strong>{name}</strong>{/if}{#if anamnese.geburtsdatum} · geb. {new Date(anamnese.geburtsdatum).toLocaleDateString('de-DE')}{/if}<br />
          Zeitraum: {zeitraum === 'alle' ? 'alle Einträge' : `${datumText(new Date(vonMs).toISOString())} bis ${datumText(new Date().toISOString())}`}
          · erstellt am {datumText(new Date().toISOString())}, {uhrText(new Date().toISOString())} Uhr</p>
        <p class="hinweis">Skala jeweils 1 = am besten (sehr gut / keine Schmerzen) bis 10 = am schlechtesten. Selbst erfasste Angaben,
          keine ärztliche Bewertung. Korrigierte Einträge erscheinen in der aktuellen Fassung, als irrtümlich markierte sind nicht enthalten.</p>
      </header>

      <!-- Auf einen Blick: das Wichtigste in 30 Sekunden -->
      {#if auswahl.zeigen.kurz}
        <section class="blick">
          <h2>Auf einen Blick</h2>
          <p>Einträge an <strong>{tageMitEintrag}</strong> Tagen im Zeitraum.{#if befinden.length}
            Befinden im Schnitt: geistig <strong>{befSchnitt('geistig')}</strong>, körperlich <strong>{befSchnitt('koerperlich')}</strong>.{/if}</p>
          {#if trendZeilen.length}
            <table>
              <thead><tr><th>Beschwerde</th><th>Ø letzte 14 Tage</th><th>Ø 14 Tage davor</th><th>Entwicklung</th><th>Tage mit Stärke ≥ 7</th><th>Tage mit Eintrag</th></tr></thead>
              <tbody>
                {#each trendZeilen as z}
                  <tr><td><strong>{z.bezeichnung}</strong></td><td>{komma(z.jetzt)}</td><td>{komma(z.vorher)}</td>
                    <td class="trend {z.trend}">{TREND_TEXT[z.trend]}</td><td>{z.starkeTage}</td><td>{z.tageMitEintrag}</td></tr>
                {/each}
              </tbody>
            </table>
          {/if}
          {#if auswahl.zeigen.medikamente && medZahlen.length}<p><strong>Medikamente:</strong> {medZahlen.map(haeufigText).join(' · ')}</p>{/if}
          {#if auswahl.zeigen.ausloeser && auslZahlen.length}<p><strong>Notierte Auslöser:</strong> {auslZahlen.map(haeufigText).join(' · ')}</p>{/if}
          <p class="hinweis">Entwicklung: Vergleich der Durchschnitte, ab 0,75 Punkten Unterschied „besser“ bzw. „stärker“. Reine Zählung, keine Bewertung.</p>
        </section>
      {/if}

      <!-- Legende der Skalen: was bedeutet welche Zahl? -->
      <section class="skalen">
        <h2>Legende: Skalen</h2>
        {#each SKALEN as { titel, stufen } (titel)}
          <h3>{titel}</h3>
          <ol class="skala">
            {#each stufen as st}<li><span class="kaestchen" style:background={st.farbe}>{st.wert}</span><small>{st.text}</small></li>{/each}
          </ol>
        {/each}
      </section>

      <!-- Fragen, die sich unter der Woche angesammelt haben; nach dem Termin abhaken -->
      {#if auswahl.zeigen.fragen && offeneFragen.length}
        <section class="fragen">
          <h2>Meine Fragen für diesen Termin</h2>
          <ol>
            {#each offeneFragen as f (f.id)}
              <li><span>{f.text}</span>
                <button class="abhaken" onclick={() => arztfrageAbhaken(f)} title="Beim Termin besprochen – aus der Liste nehmen">✓ besprochen</button></li>
            {/each}
          </ol>
        </section>
      {/if}

      {#if vitalImReport.length}
        <section class="vitalbericht">
          <h2>Diabetes & Blutdruck (letzte {auswahl.vital.tage} Tage)</h2>
          {#each vitalTeile(false) as teil (teil.titel)}
            <h3>{teil.titel}</h3>
            {#if teil.text}<p>{teil.text}</p>{/if}
            <table>
              <thead><tr>{#each teil.kopf as k}<th>{k}</th>{/each}</tr></thead>
              <tbody>{#each teil.zeilen as z}<tr>{#each z as zelle}<td>{zelle}</td>{/each}</tr>{/each}</tbody>
            </table>
          {/each}
          <p class="hinweis">Tendenz aus den letzten 10 Messungen (Ausgleichsgerade). Reine Rechnung, keine Bewertung.</p>
        </section>
      {/if}

      {#if anamnese.diagnosen.length || anamnese.vorerkrankungen.length}
        <section>
          <h2>Bekannte Diagnosen und Vorerkrankungen (eigene Angaben)</h2>
          <ul>
            {#each anamnese.diagnosen as d}<li>{d.text}{d.icd ? ` (${d.icd})` : ''}{d.seit ? `, seit ${d.seit}` : ''}{d.von ? ` – ${d.von}` : ''}</li>{/each}
            {#each anamnese.vorerkrankungen as d}<li>{d.text}{d.seit ? `, seit ${d.seit}` : ''}</li>{/each}
          </ul>
        </section>
      {/if}

      <!-- Übersicht: alles Wichtige auf einen Blick -->
      {#if auswahl.zeigen.uebersicht}
      <section>
        <h2>Übersicht der Beschwerden</h2>
        {#if proBeschwerde.length}
          <table>
            <thead><tr><th>Beschwerde / Stelle</th><th>Einträge</th><th>Ø Stärke</th><th>niedrigster – höchster</th><th>zuletzt</th><th>Schmerzart (häufigste)</th></tr></thead>
            <tbody>
              {#each proBeschwerde as x (x.b.id)}
                <tr><td><strong>{x.b.bezeichnung}</strong></td><td>{x.k?.anzahl}</td><td>{x.k?.schnitt}</td><td>{x.k?.min} – {x.k?.max}</td>
                  <td>{x.liste.at(-1)?.inhalt.staerke} ({datumText(zeitVon(x.liste.at(-1)!))})</td><td>{x.arten}</td></tr>
              {/each}
            </tbody>
          </table>
        {:else}<p>Keine Schmerzeinträge im Zeitraum.</p>{/if}
      </section>
      {/if}

      {#if auswahl.zeigen.kurven}
        <section>
          <h2>Verlauf</h2>
          <p>Die eingetragenen Werte in zeitlicher Folge. Oben = stärker, unten = schwächer.</p>
          <Verlaufskurve reihen={kurvenSchmerz} von={kurveVon} titel="Schmerzstärke je Beschwerde" />
          {#if auswahl.zeigen.befinden}
            <Verlaufskurve reihen={kurvenBefinden} von={kurveVon} titel="Befinden (geistig und körperlich)" hoehe={180} />
          {/if}
        </section>
      {/if}

      {#if auswahl.zeigen.begleit && begleitZahlen.length}
        <section>
          <h2>Beeinträchtigungen im Zeitraum</h2>
          <p>Eigene Angaben neben dem Schmerz, nach Häufigkeit. Mit ⚠ sind Angaben gekennzeichnet,
            die in der App als mögliche Warnzeichen hinterlegt sind – sie sagen nichts darüber aus, was tatsächlich vorlag.</p>
          <table>
            <thead><tr><th>Beeinträchtigung</th><th>Bereich</th><th>wie oft</th><th>zuletzt am</th></tr></thead>
            <tbody>
              {#each begleitZahlen as [name, z] (name)}
                <tr><td>{WARNZEICHEN.includes(name) ? '⚠ ' : ''}{name}</td><td>{BEREICH_VON(name)}</td>
                  <td>{z.anzahl}×</td><td>{datumText(z.zuletzt)}</td></tr>
              {/each}
            </tbody>
          </table>
        </section>
      {/if}

      {#if auswahl.zeigen.befinden}
      <section>
        <h2>Befinden</h2>
        {#if befinden.length}
          {@const g = kennzahlen(befinden.map((e) => e.inhalt.geistig))}
          {@const k = kennzahlen(befinden.map((e) => e.inhalt.koerperlich))}
          <p>{befinden.length} Einträge · geistig Ø {g?.schnitt} (beste {g?.min}, schlechteste {g?.max}) ·
            körperlich Ø {k?.schnitt} (beste {k?.min}, schlechteste {k?.max})</p>
          <table>
            <thead><tr><th>Datum / Zeit</th><th>Art</th><th>Geistig</th><th>Körperlich</th><th>Gewicht</th></tr></thead>
            <tbody>
              {#each befinden as e (e.id)}
                <tr><td>{zeitText(zeitVon(e), e.inhalt.zeit)}</td><td>{e.inhalt.art === 'tag' ? 'Tagesabfrage' : 'zwischendurch'}</td>
                  <td>{e.inhalt.geistig}</td><td>{e.inhalt.koerperlich}</td><td>{e.inhalt.gewicht ?? ''}</td></tr>
              {/each}
            </tbody>
          </table>
        {:else}<p>Keine Einträge im Zeitraum.</p>{/if}
      </section>
      {/if}

      {#if auswahl.zeigen.fotos}
      <section>
        <h2>Fotos</h2>
        {#if fotosImBericht.length}
          <p>{fotosGewaehlt.length} {fotosGewaehlt.length === 1 ? 'Foto' : 'Fotos'} im Zeitraum.</p>
          <!-- Nur auf dem Bildschirm: einzeln an- und abwählen -->
          <p class="fotowahl">
            {fotosGewaehlt.length} von {fotosImBericht.length} ausgewählt
            <button onclick={() => (auswahl.ohneFotos = [])}>alle</button>
            <button onclick={() => (auswahl.ohneFotos = fotosImBericht.map((f) => f.id))}>keines</button>
          </p>
          <div class="fotos">
            {#each fotosImBericht as f (f.id)}
              <figure class:aus={!fotoDabei(f.id)}>
                <!-- Ausschnitt bevorzugen: der zeigt genau die Stelle -->
                <button class="fotoschalter" aria-pressed={fotoDabei(f.id)} onclick={() => fotoUmschalten(f.id)}>
                  {fotoDabei(f.id) ? '✓ im Bericht' : '○ nicht im Bericht'}
                </button>
                <img src={fotoUrl(f.inhalt.ausschnitt || f.inhalt.original)} alt={'Foto: ' + (f.inhalt.stelle ?? 'Stelle')} loading="lazy" />
                <figcaption>{fotoText(f)}</figcaption>
              </figure>
            {/each}
          </div>
        {:else}<p>Keine Fotos im Zeitraum.</p>{/if}
      </section>
      {/if}

      {#if auswahl.zeigen.einzeln}
      <section>
        <h2>Schmerzen je Beschwerde – alle Einträge</h2>
        {#each proBeschwerde as x (x.b.id)}
          <h3>{x.b.bezeichnung}</h3>
          <p>{x.k?.anzahl} Einträge · Ø {x.k?.schnitt} · niedrigster {x.k?.min} · höchster {x.k?.max} · zuletzt {x.liste.at(-1)?.inhalt.staerke}</p>
          <table>
            <thead><tr><th>Datum / Zeit</th><th>Stelle</th><th>Stärke</th><th>Beeinträchtigungen</th><th>Notiz</th></tr></thead>
            <tbody>
              {#each x.liste as s (s.id)}
                <tr><td>{zeitText(zeitVon(s), s.inhalt.zeit)}</td><td>{s.inhalt.genauer?.length ? s.inhalt.genauer.join(', ') : s.inhalt.stelle}</td>
                  <td>{s.inhalt.staerke}</td><td>{(s.inhalt.begleit ?? []).join(', ')}</td>
                  <td>{[(s.inhalt.arten ?? []).join(', '), s.inhalt.notiz, s.inhalt.antwort].filter(Boolean).join(' · ')}</td></tr>
              {/each}
            </tbody>
          </table>
        {:else}<p>Keine Schmerzeinträge im Zeitraum.</p>{/each}
      </section>
      {/if}
      <footer>Persönliche Tagebuch-Notizen sind in diesem Report nicht enthalten. Erstellt mit dem privaten Schmerztagebuch. Alle Einträge sind mit Datum, Uhrzeit und Prüfsumme gespeichert.</footer>
    </article>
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
  /* Knopfleiste als kompaktes Raster (3 Spalten) – so passt sie auch aufs Handy,
     ohne dass die Seite seitlich verrutscht. */
  .steuerung {
    position: sticky; top: 0; z-index: 2;
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px;
    max-width: 520px; margin: 0 auto;
    padding: 8px; background: #f2f2f2; border-bottom: 1px solid #dcdcdc;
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
  .bericht { max-width: 800px; margin: 0 auto; padding: 20px; font-size: 11pt; line-height: 1.4; }
  .bericht h1 { font-size: 18pt; margin: 0 0 6px; }
  .bericht h2 { font-size: 13pt; margin: 18px 0 6px; border-bottom: 1px solid #999; }
  .bericht h3 { font-size: 11.5pt; margin: 12px 0 4px; }
  /* Foto-Tafel: so breit wie möglich, bricht von selbst um, beim Drucken nie mittendrin getrennt */
  .fotos { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
  .fotos figure { margin: 0; break-inside: avoid; }
  .fotos img { width: 100%; height: auto; border: 1px solid #bbb; border-radius: 4px; }
  .fotos figcaption { font-size: 8.5pt; color: #333; margin-top: 3px; line-height: 1.25; }
  /* Einzelauswahl: nur am Bildschirm sichtbar */
  .fotowahl { display: flex; justify-content: center; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 9pt; color: #444; }
  .fotowahl button, .fotoschalter {
    border: 1px solid #9bb0c4; border-radius: 999px; background: #fff; color: #1f3d5c;
    font-size: 8.5pt; padding: 3px 10px; min-height: 28px; cursor: pointer;
  }
  .fotoschalter { width: 100%; margin: 0 0 5px; }
  .fotos figure.aus img { opacity: 0.35; filter: grayscale(1); }
  .fotos figure.aus figcaption { color: #999; text-decoration: line-through; }
  @media print {
    .fotowahl, .fotoschalter { display: none; }
    .fotos figure.aus { display: none; }
  }
  .hinweis { font-size: 9pt; color: #444; }
  /* Auf einen Blick: leicht hinterlegt, damit es beim Durchblättern sofort ins Auge fällt */
  .blick { background: #f3f7ec; border: 1px solid #cddcb8; border-radius: 6px; padding: 4px 12px 8px; }
  .blick h2 { border-bottom-color: #9bb37a; }
  .trend.schlechter, .trend.besser { font-weight: 700; }
  .fragen ol { margin: 4px 0; padding-left: 22px; }
  .fragen li { margin: 4px 0; }
  .fragen li span { margin-right: 8px; }
  .abhaken { border: 1px solid #9bb0c4; border-radius: 999px; background: #fff; color: #1f3d5c; font-size: 8.5pt; padding: 3px 12px; min-height: 40px; cursor: pointer; }
  @media print { .abhaken { display: none; } .blick { background: none; } }
  table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
  th, td { border: 1px solid #bbb; padding: 3px 6px; text-align: left; vertical-align: top; }
  th { background: #eee; }
  tr { break-inside: avoid; }
  footer { margin-top: 20px; font-size: 8.5pt; color: #555; }
  @media print {
    :global(body > *:not(.bericht-seite)) { display: none !important; }
    .bericht-seite { position: static; overflow: visible; }
    .steuerung { display: none; }
    .bericht { max-width: none; padding: 0; }
  }
  /* Legende der Skalen (22.11.2026) */
  .skala { list-style: none; padding: 0 !important; margin: 4px 0 10px; display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 3px; }
  .skala li { display: grid; gap: 2px; justify-items: center; align-content: start; } /* Platz nicht aufs Kästchen verteilen */
  .skala .kaestchen { display: flex; align-items: center; justify-content: center; width: 100%; height: 26px; box-sizing: border-box; border-radius: 4px; font-weight: 700; color: #1d2a12;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .skala small { font-size: 7.5pt; line-height: 1.15; color: #333; }
  /* Diabetes & Blutdruck im Report (22.11.2026) */
  /* 22.11.2026: als Raster untereinander, nie breiter als der Bildschirm (vorher wich es am Handy seitlich aus) */
  .auswahl .vitalwahl { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 8px; }
  .auswahl .vitalwahl > :global(*) { max-width: 100%; }
  .auswahl .janein { display: flex; gap: 6px; justify-content: center; }
  .auswahl .klein { font-size: 0.85rem; }
  .vitalbericht table { width: 100%; }
</style>
