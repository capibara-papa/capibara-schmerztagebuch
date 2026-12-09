/*
  bericht-pdf.ts – der Report für den Arzt als PDF-Datei, komplett im Gerät gebaut (eigener PDF-Bauer, lib/pdf.ts).
  Inhalt und Reihenfolge sind die gleichen wie im Bericht auf dem Bildschirm; die Werte rechnet Export.svelte
  und gibt sie als BerichtDaten mit. Dazu die kleinen Helfer, die Bildschirm und PDF gemeinsam nutzen.
  Aus Export.svelte ausgelagert (08.12.2026), Verhalten unverändert.
*/
import { Pdf } from './pdf';
import type { Roh, Beschwerde, ArztFrage } from './daten/speicher.svelte';
import type { anamnese as AnamneseWert } from './anamnese.svelte';
import { komma, TREND_PDF, type TrendZeile, type Haeufigkeit } from './daten/kurzfassung';
import { datumText, uhrText, zeitText } from './daten/zeit';
import { WARNZEICHEN, BEREICH_VON } from './komponenten/Begleitung.svelte';
import type { auswahl as AuswahlWert } from './reportauswahl.svelte';
import { fotoUrl, jpegHolen } from './daten/fotos';
import type { Reihe } from './diagramm';
import { legende } from './design/skalen';
import type { VitalTeil } from './vital-teile';

const zeitVon = (e: Roh) => e.ereignis ?? e.eingabe;

/** Legenden der beiden 1–10-Skalen (Bildschirm und PDF aus derselben Quelle) */
export const SKALEN = [
  { titel: 'Schmerzstärke (1 = keine Schmerzen, 10 = unerträglich)', stufen: legende('schmerz') },
  { titel: 'Befinden (1 = sehr gut, 10 = extrem schlecht)', stufen: legende('befinden') },
];

export const haeufigText = (h: { name: string; anzahl: number; tage: number }) => `${h.name}: ${h.anzahl}× an ${h.tage} ${h.tage === 1 ? 'Tag' : 'Tagen'}`;

/** Anzahl, Schnitt (mit Komma), niedrigster und höchster Wert – null bei leerer Liste */
export function kennzahlen(werte: number[]) {
  if (!werte.length) return null;
  const summe = werte.reduce((a, b) => a + b, 0);
  return { anzahl: werte.length, schnitt: (summe / werte.length).toFixed(1).replace('.', ','), min: Math.min(...werte), max: Math.max(...werte) };
}

/** Beschriftung unter einem Foto: Datum, Stelle, Beschreibung */
export const fotoText = (f: Roh) =>
  [zeitText(zeitVon(f), f.inhalt?.zeit), f.inhalt?.stelle, f.inhalt?.beschreibung].filter(Boolean).join(' · ');

/** Eine Beschwerde mit ihren Schmerzeinträgen im Zeitraum */
export interface ProBeschwerde { b: Beschwerde; liste: Roh[]; arten: string; k: ReturnType<typeof kennzahlen> }

/** Alles, was das PDF braucht – von Export.svelte beim Klick frisch zusammengestellt */
export interface BerichtDaten {
  name: string;
  anamnese: typeof AnamneseWert;
  zeitraumText: string;
  zeigen: typeof AuswahlWert.zeigen;
  tageMitEintrag: number;
  befinden: Roh[];
  befSchnitt: (feld: 'geistig' | 'koerperlich') => string;
  trendZeilen: TrendZeile[];
  medZahlen: Haeufigkeit[];
  auslZahlen: Haeufigkeit[];
  offeneFragen: ArztFrage[];
  /** Diabetes & Blutdruck: Zeitraum in Tagen und fertige Abschnitte; null = keine Werte im Zeitraum */
  vital: { tage: number; teile: VitalTeil[] } | null;
  proBeschwerde: ProBeschwerde[];
  kurvenSchmerz: Reihe[];
  kurvenBefinden: Reihe[];
  kurveVon: number | undefined;
  begleitZahlen: [string, { anzahl: number; zuletzt: string }][];
  fotos: Roh[];
}

export async function pdfBauen(d: BerichtDaten): Promise<Pdf> {
  const p = new Pdf({ fusstext: 'Schmerztagebuch – im eigenen Netz erstellt, nicht ärztlich bewertet' });
  const { anamnese, zeigen, befinden, proBeschwerde } = d;

  p.ueberschrift('Schmerztagebuch – Report für den Arzt', 1);
  if (d.name) p.absatz(d.name + (anamnese.geburtsdatum ? `  ·  geb. ${new Date(anamnese.geburtsdatum).toLocaleDateString('de-DE')}` : ''), { fett: true, groesse: 11, abstand: 2 });
  p.absatz(`Zeitraum: ${d.zeitraumText}  ·  erstellt am ${datumText(new Date().toISOString())}, ${uhrText(new Date().toISOString())} Uhr`, { groesse: 9, abstand: 4 });
  p.absatz('Skala jeweils 1 = am besten (sehr gut / keine Schmerzen) bis 10 = am schlechtesten. Selbst erfasste Angaben, '
    + 'keine ärztliche Bewertung. Korrigierte Einträge erscheinen in der aktuellen Fassung, als irrtümlich markierte sind nicht enthalten.',
    { groesse: 8, grau: 0.35 });

  // Auf einen Blick
  if (zeigen.kurz) {
    p.ueberschrift('Auf einen Blick');
    p.absatz(`Einträge an ${d.tageMitEintrag} Tagen im Zeitraum.`
      + (befinden.length ? ` Befinden im Schnitt: geistig ${d.befSchnitt('geistig')}, körperlich ${d.befSchnitt('koerperlich')}.` : ''), { groesse: 9, abstand: 3 });
    if (d.trendZeilen.length) {
      p.tabelle(['Beschwerde', 'Ø letzte 14 Tage', 'Ø 14 Tage davor', 'Entwicklung', 'Tage mit Stärke 7 oder mehr', 'Tage mit Eintrag'],
        d.trendZeilen.map((z) => [z.bezeichnung, komma(z.jetzt), komma(z.vorher), TREND_PDF[z.trend], z.starkeTage, z.tageMitEintrag]),
        [26, 14, 14, 18, 14, 14]);
    }
    if (zeigen.medikamente && d.medZahlen.length) p.absatz('Medikamente: ' + d.medZahlen.map(haeufigText).join(' · '), { groesse: 9, abstand: 2 });
    if (zeigen.ausloeser && d.auslZahlen.length) p.absatz('Notierte Auslöser: ' + d.auslZahlen.map(haeufigText).join(' · '), { groesse: 9, abstand: 2 });
    p.absatz('Entwicklung: Vergleich der Durchschnitte, ab 0,75 Punkten Unterschied „besser“ bzw. „stärker“. Reine Zählung, keine Bewertung.', { groesse: 7.5, grau: 0.4 });
  }
  // Legende der Skalen (22.11.2026: „im Report fehlen Legenden, z. B. die Schmerzskala“)
  p.ueberschrift('Legende: Skalen');
  for (const sk of SKALEN) p.skala(sk.titel, sk.stufen);

  // Meine Fragen
  if (zeigen.fragen && d.offeneFragen.length) {
    p.ueberschrift('Meine Fragen für diesen Termin');
    p.liste(d.offeneFragen.map((f) => f.text));
  }

  // Diabetes & Blutdruck (eigener Zeitraum)
  if (d.vital) {
    p.ueberschrift(`Diabetes & Blutdruck (letzte ${d.vital.tage} Tage)`);
    for (const teil of d.vital.teile) {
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
      ...anamnese.diagnosen.map((x) => `${x.text}${x.icd ? ` (${x.icd})` : ''}${x.seit ? `, seit ${x.seit}` : ''}${x.von ? ` – ${x.von}` : ''}`),
      ...anamnese.vorerkrankungen.map((x) => `${x.text}${x.seit ? `, seit ${x.seit}` : ''}`),
    ]);
  }

  // Übersicht
  if (zeigen.uebersicht) {
    p.ueberschrift('Übersicht der Beschwerden');
    if (proBeschwerde.length) {
      p.tabelle(['Beschwerde / Stelle', 'Ein- träge', 'Ø Stärke', 'niedrigster – höchster', 'zuletzt', 'Schmerzart (häufigste)'],
        proBeschwerde.map((x) => [x.b.bezeichnung, x.k?.anzahl, x.k?.schnitt, `${x.k?.min} – ${x.k?.max}`,
          `${x.liste.at(-1)?.inhalt.staerke} (${datumText(zeitVon(x.liste.at(-1)!))})`, x.arten]),
        [28, 8, 8, 14, 16, 26]);
    } else p.absatz('Keine Schmerzeinträge im Zeitraum.');
  }

  // Verlaufskurven – dieselbe Rechnung wie auf dem Bildschirm
  if (zeigen.kurven) {
    p.ueberschrift('Verlauf');
    p.absatz('Die eingetragenen Werte in zeitlicher Folge.', { groesse: 9, abstand: 4 });
    p.ueberschrift('Schmerzstärke je Beschwerde', 3);
    p.kurve(d.kurvenSchmerz, { von: d.kurveVon, bis: Date.now() });
    if (zeigen.befinden) {
      p.ueberschrift('Befinden (geistig und körperlich)', 3);
      p.kurve(d.kurvenBefinden, { von: d.kurveVon, bis: Date.now(), hoehe: 120 });
    }
  }

  // Beeinträchtigungen
  if (zeigen.begleit && d.begleitZahlen.length) {
    p.ueberschrift('Beeinträchtigungen im Zeitraum');
    p.absatz('Eigene Angaben neben dem Schmerz, nach Häufigkeit. Mit * sind Angaben gekennzeichnet, die in der App als mögliche '
      + 'Warnzeichen hinterlegt sind – sie sagen nichts darüber aus, was tatsächlich vorlag.', { groesse: 8, grau: 0.35 });
    p.tabelle(['Beeinträchtigung', 'Bereich', 'wie oft', 'zuletzt am'],
      d.begleitZahlen.map(([n, z]) => [(WARNZEICHEN.includes(n) ? '* ' : '') + n, BEREICH_VON(n), `${z.anzahl}×`, datumText(z.zuletzt)]),
      [38, 30, 14, 18]);
  }

  // Fotos
  if (zeigen.fotos && d.fotos.length) {
    p.ueberschrift('Fotos');
    p.absatz('Aufnahmen aus dem Tagebuch im gewählten Zeitraum.', { groesse: 9, abstand: 4 });
    for (const f of d.fotos) {
      const bild = await jpegHolen(fotoUrl(f.inhalt.ausschnitt || f.inhalt.original));
      if (bild) p.foto(bild.bytes, bild.breite, bild.hoehe, 240, fotoText(f));
    }
  }

  // Befinden
  if (zeigen.befinden) {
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
  if (zeigen.einzeln) {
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
