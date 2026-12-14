// pdf-umbruch-eintrag.ts – wird von test/pdf-umbruch.mjs gebündelt (rolldown) und in Node ausgeführt.
// Prüft den Seitenumbruch im PDF-Bauer (14.12.2026): Eine Überschrift darf nie allein unten auf der Seite stehen.
// Weg: fertiges PDF erzeugen, die Inhaltsströme je Seite auslesen und Textzeilen mit ihrer Höhe auswerten.
import { Pdf } from '../src/lib/pdf';
import type { Reihe } from '../src/lib/diagramm';

const ergebnisse: { ok: boolean; text: string }[] = [];
const pruef = (ok: boolean, text: string) => ergebnisse.push({ ok, text });

const BH = 842, RAND = 48, UNTEN = BH - RAND - 20;   // A4, Standardrand, unterste Schreibhöhe
const MARKE = 'UEB ';                                // alle Test-Überschriften beginnen damit

interface Zeile { text: string; y: number; fett: boolean; groesse: number; istText: boolean }

/** PDF in Seiten zerlegen: je Seite die gezeichneten Zeilen (ohne Seitenfuß) */
function seitenAuslesen(p: Pdf): Zeile[][] {
  const roh = Array.from(p.bytes(), (b) => String.fromCharCode(b)).join('');
  const seiten: Zeile[][] = [];
  for (const m of roh.matchAll(/<< \/Length \d+ >>\nstream\n([\s\S]*?)\nendstream/g)) {
    const zeilen = m[1].split('\n').filter(Boolean).slice(0, -3);   // die letzten 3 Zeilen = Seitenfuß
    seiten.push(zeilen.map((z) => {
      const t = z.match(/BT \/(F1|F2) ([\d.]+) Tf 1 0 0 1 [\d.-]+ ([\d.-]+) Tm \((.*)\) Tj ET$/);
      return t ? { text: t[4], y: BH - Number(t[3]), fett: t[1] === 'F2', groesse: Number(t[2]), istText: true }
        : { text: z, y: NaN, fett: false, groesse: 0, istText: false };
    }));
  }
  return seiten;
}

/**
 * Prüft ein PDF: keine leere Seite, nicht zu viele Seiten, nach jeder Überschrift folgt auf derselben Seite Inhalt.
 * `muss` = Text, der auf derselben Seite wie die letzte Überschrift stehen muss (z. B. Diagramm-Erklärung).
 */
function pruefePdf(name: string, p: Pdf, maxSeiten: number, muss?: string) {
  const seiten = seitenAuslesen(p);
  const fehler: string[] = [];
  if (seiten.length > maxSeiten) fehler.push(`${seiten.length} Seiten statt höchstens ${maxSeiten}`);
  seiten.forEach((s, i) => { if (!s.length) fehler.push(`Seite ${i + 1} ist leer`); });
  seiten.forEach((s, si) => {
    s.forEach((z, i) => {
      if (!z.istText || !z.text.startsWith(MARKE)) return;
      if (z.y > UNTEN) fehler.push(`„${z.text}“ unter dem Seitenende (y=${z.y.toFixed(0)})`);
      // Überschrift-Block: weitere fette Zeilen gleicher Größe (Umbruch) und der Unterstrich gehören dazu
      let j = i + 1;
      while (j < s.length && s[j].istText && s[j].fett && s[j].groesse === z.groesse && !s[j].text.startsWith(MARKE)) j++;
      if (j < s.length && !s[j].istText && / w [\d.]+ [\d.]+ m [\d.]+ [\d.]+ l S$/.test(s[j].text)) j++;
      if (j >= s.length) fehler.push(`„${z.text}“ steht allein am Ende von Seite ${si + 1}`);
    });
  });
  // Pflichttext muss auf der Seite der letzten Überschrift nach ihr stehen
  if (muss) {
    const si = seiten.findLastIndex((s) => s.some((z) => z.istText && z.text.startsWith(MARKE)));
    const s = seiten[si] ?? [];
    const ab = s.findLastIndex((z) => z.istText && z.text.startsWith(MARKE));
    if (!s.some((z, k) => k > ab && z.istText && z.text.includes(muss))) fehler.push(`„${muss}“ nicht auf derselben Seite wie die Überschrift`);
  }
  return fehler.length ? `${name}: ${fehler.join('; ')}` : '';
}

const TEXT = 'Ein Absatz mit etwas Inhalt, der unter der Überschrift stehen soll. '.repeat(4);
const LANG = MARKE + 'Eine sehr lange Überschrift, die ganz sicher auf zwei Zeilen umbrochen werden muss, weil sie so lang ist';
const reihen: Reihe[] = [{ name: 'Kopf', farbe: '#cc3333', punkte: [{ zeit: 0, wert: 3 }, { zeit: 86400000, wert: 7 }] }];
const KOPF = ['Datum / Zeit', 'Stelle mit sehr langem Spaltennamen', 'Stärke'], ANTEILE = [30, 50, 20];
// Vorspann oben, damit Seite 1 Inhalt hat; dann die Schreibhöhe um `versatz` nach unten schieben
const neu = (versatz: number) => { const p = new Pdf(); p.absatz('Vorspann.'); p.luft(versatz); return p; };

// Schreibhöhe von Seitenanfang bis knapp über Seitenende abtasten
const versaetze = [0, 300];
for (let v = 540; v <= UNTEN - RAND - 20; v += 3) versaetze.push(v);

const faelle: Record<string, (v: number) => [Pdf, number, string?]> = {
  'kurze Überschrift + Absatz': (v) => { const p = neu(v); p.ueberschrift(MARKE + 'kurz'); p.absatz(TEXT); return [p, 2]; },
  'zweizeilige Überschrift + Absatz': (v) => { const p = neu(v); p.ueberschrift(LANG); p.absatz(TEXT); return [p, 2]; },
  'Ebene 1 + Ebene 3 + Absatz': (v) => {
    const p = neu(v); p.ueberschrift(MARKE + 'Titel', 1, 31 + 40); p.ueberschrift(MARKE + 'Unter', 3); p.absatz(TEXT); return [p, 2];
  },
  'mehrere Überschriften hintereinander': (v) => {
    const p = neu(v);
    for (let i = 0; i < 4; i++) { p.ueberschrift(`${MARKE}Abschnitt ${i}`); p.absatz('Kurz.'); }
    return [p, 2];
  },
  'Überschrift + Diagramm': (v) => {
    const p = neu(v); p.ueberschrift(MARKE + 'Kurve', 3, p.kurvenPlatz(reihen)); p.kurve(reihen, { von: 0, bis: 86400000 });
    return [p, 2, 'Oben = st'];
  },
  'Überschrift + Tabelle': (v) => {
    const p = neu(v); p.ueberschrift(MARKE + 'Tabelle', 2, p.tabellenPlatz(KOPF, ANTEILE));
    p.tabelle(KOPF, [['01.12.2026', 'Kopf', 5], ['02.12.2026', 'Nacken', 6]], ANTEILE);
    return [p, 2, '01.12.2026'];
  },
  'Überschrift + Monatskalender': (v) => {
    const p = neu(v);
    const monate = [{ titel: 'Dezember 2026', versatz: 1, tage: Array.from({ length: 31 }, (_, i) => ({ tag: i + 1, farbe: '#88cc88' })) }];
    p.ueberschrift(MARKE + 'Kalender', 3, p.monatePlatz(monate)); p.monate(monate);
    return [p, 2, 'Dezember 2026'];
  },
  // Diagramm höher als eine ganze Seite: Überschrift wandert höchstens einmal mit, kein Endlos-Umbruch
  'Diagramm höher als eine Seite': (v) => {
    const p = neu(v); p.ueberschrift(MARKE + 'Riesenkurve', 3, p.kurvenPlatz(reihen, 900));
    p.kurve(reihen, { von: 0, bis: 86400000, hoehe: 900 });
    return [p, 3];
  },
};

for (const [name, bau] of Object.entries(faelle)) {
  const fehler = versaetze.map((v) => { const [p, max, muss] = bau(v); return pruefePdf(`Versatz ${v}`, p, max, muss); }).filter(Boolean);
  pruef(!fehler.length, `${name} (${versaetze.length} Lagen)${fehler.length ? ' – ' + fehler.slice(0, 3).join(' | ') : ''}`);
}

// Diagramm höher als eine Seite, Überschrift mitten auf der Seite: Überschrift und Diagrammanfang auf derselben Seite
{
  const p = neu(400); p.ueberschrift(MARKE + 'Riesenkurve', 3, p.kurvenPlatz(reihen, 900));
  p.kurve(reihen, { von: 0, bis: 86400000, hoehe: 900 });
  const s = seitenAuslesen(p);
  const seite = s.findIndex((z) => z.some((x) => x.text.startsWith(MARKE)));
  pruef(seite === 1 && s[1].length > 3, `Riesen-Diagramm beginnt mit seiner Überschrift auf Seite 2 (Überschrift auf Seite ${seite + 1})`);
}

// Ohne Überschriften bleibt alles wie vorher: ein kurzer Text = eine Seite
{
  const p = new Pdf(); p.absatz('Nur ein Satz.');
  pruef(seitenAuslesen(p).length === 1, 'Kurzer Text ergibt genau eine Seite');
}

console.log(JSON.stringify(ergebnisse));
