// kopf3d.ts – Drehbares 3D-Modell von Kopf und Gehirn (für Kopfschmerzen).
//
// Grobmodell, Treffer und Namen werden hier selbst berechnet (nichts aus dem Internet). Das schöne Bild malt kopf3d-szene.ts mit three.js; dies hier bleibt Rückfall und Treffer-Grundlage:
//   • Das Gehirn besteht aus drei Körpern (Großhirn, Kleinhirn, Hirnstamm), jeder ein verformtes
//     Kugelnetz aus kleinen Vierecken. Windungen und die Längsfurche sind eingerechnet.
//   • Der Kopf ist als durchscheinende Hülle mit Nase angedeutet – nur zur Orientierung.
//   • szene() dreht das Modell und liefert die sichtbaren Flächen von hinten nach vorn sortiert;
//     die Komponente Kopf3D.svelte malt sie auf eine Zeichenfläche und findet die angetippte Fläche.
// Achsen des Modells: x = zur LINKEN Seite der Person, y = nach oben, z = nach vorn (Gesicht).
// Reine Zeichnung zum Zeigen einer Stelle – keine Diagnose.

export type V3 = [number, number, number];

/** Eine kleine Fläche des Modells */
export interface Flaeche {
  p: V3[];            // Eckpunkte
  mitte: V3;          // Mittelpunkt
  n: V3;              // Richtung nach außen
  region: string;     // z. B. „Stirnlappen“ ('' = Kopfhülle, nicht antippbar)
  seite: string;      // „rechts“, „links“ oder „Mitte“
}

/** Farben der Hirnbereiche (auch für die Legende) */
export const REGIONEN: Record<string, string> = {
  // Pastelltöne (14.12.2026); in der Legende mit dunklem Rand, damit sie auf jedem Hintergrund sichtbar sind
  Stirnlappen: '#E9C4B4', Scheitellappen: '#C8D8B5', 'Schläfenlappen': '#A9C7E6',
  Hinterhauptlappen: '#E7D8A9', Kleinhirn: '#DAC2DF', Hirnstamm: '#D8CFC3',
};

const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const kreuz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punkt = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const einheit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/**
 * Kugelnetz: ruft für jede Richtung (dx, dy, dz) die Formfunktion auf und baut Vierecke daraus.
 * bereich(d) bestimmt Region und Seite einer Fläche aus ihrer Richtung.
 */
function netz(nu: number, nv: number, mittelpunkt: V3, form: (d: V3, t: number, f: number) => V3,
  bereich: (d: V3) => { region: string; seite: string }): Flaeche[] {
  const gitter: V3[][] = [], richtung: V3[][] = [];
  for (let i = 0; i <= nu; i++) {
    const t = (Math.PI * i) / nu;
    gitter.push([]); richtung.push([]);
    for (let j = 0; j <= nv; j++) {
      const f = (2 * Math.PI * j) / nv;
      const d: V3 = [Math.sin(t) * Math.sin(f), Math.cos(t), Math.sin(t) * Math.cos(f)];
      richtung[i].push(d);
      gitter[i].push(form(d, t, f));
    }
  }
  const flaechen: Flaeche[] = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const p = [gitter[i][j], gitter[i][j + 1], gitter[i + 1][j + 1], gitter[i + 1][j]];
    const mitte: V3 = [0, 1, 2].map((k) => (p[0][k] + p[1][k] + p[2][k] + p[3][k]) / 4) as V3;
    let n = einheit(kreuz(minus(p[2], p[0]), minus(p[3], p[1])));
    if (punkt(n, minus(mitte, mittelpunkt)) < 0) n = [-n[0], -n[1], -n[2]]; // immer nach außen
    const dm = einheit([0, 1, 2].map((k) => richtung[i][j][k] + richtung[i + 1][j + 1][k]) as V3);
    flaechen.push({ p, mitte, n, ...bereich(dm) });
  }
  return flaechen;
}

const seiteVon = (x: number) => (x > 0.07 ? 'links' : x < -0.07 ? 'rechts' : 'Mitte');

/** Bauplan eines Körpers: Netzfeinheit, Mittelpunkt, Formfunktion und Bereichs-Zuordnung */
export interface Koerper {
  nu: number; nv: number;                              // Anzahl Ringe (oben→unten) und Spalten (rundherum)
  mittelpunkt: V3;                                     // Mitte des Körpers (für „nach außen“)
  form: (d: V3, t: number, f: number) => V3;           // Richtung → Punkt auf der Oberfläche
  bereich: (d: V3) => { region: string; seite: string }; // Richtung → Hirnbereich und Seite
}

// Richtung der Nase (für die Kopfhülle)
const nase = einheit([0, -0.22, 0.98]);

/**
 * Die Formen aller Körper – gebündelt und exportiert, damit ein späteres feineres Netz
 * (z. B. für eine echte 3D-Ansicht) genau dieselben Formen benutzt. Inhalt unverändert.
 */
export const KOERPER: { gross: Koerper; klein: Koerper; stamm: Koerper; kopf: Koerper } = {
  // Großhirn: Längsfurche oben in der Mitte, Windungen, unten abgeflacht, vorn etwas schmaler
  gross: {
    nu: 40, nv: 60, mittelpunkt: [0, 0.12, 0],
    form: (d, t, f) => {
      let r = 1;
      if (d[1] > -0.3) r *= 1 - 0.17 * Math.exp(-((d[0] / 0.075) ** 2));                     // Längsfurche
      r *= 1 + 0.032 * Math.sin(11 * t + 2.5 * Math.sin(6 * f)) * Math.cos(9 * f + 2 * Math.sin(7 * t)); // Windungen
      if (d[1] < 0.1 && Math.abs(d[0]) > 0.5 && d[2] > -0.3 && d[2] < 0.6) r *= 1.05;         // Schläfenlappen wölbt sich vor
      const schmal = 1 - 0.14 * Math.max(0, d[2]);
      return [0.7 * d[0] * r * schmal, 0.12 + 0.6 * d[1] * r * (d[1] < 0 ? 0.74 : 1), 0.86 * d[2] * r];
    },
    bereich: (d) => ({
      region: d[1] < 0.05 && Math.abs(d[0]) > 0.45 && d[2] > -0.5 && d[2] < 0.55 ? 'Schläfenlappen'
        : d[2] > 0.2 ? 'Stirnlappen' : d[2] < -0.6 ? 'Hinterhauptlappen' : 'Scheitellappen',
      seite: seiteVon(d[0]),
    }),
  },
  // Kleinhirn: hinten unten, mit feinen Querrillen
  klein: {
    nu: 18, nv: 30, mittelpunkt: [0, -0.38, -0.5],
    form: (d, t) => {
      const r = 1 + 0.035 * Math.sin(24 * t);
      return [0.47 * d[0] * r, -0.38 + 0.24 * d[1] * r, -0.5 + 0.31 * d[2] * r];
    },
    bereich: (d) => ({ region: 'Kleinhirn', seite: seiteVon(d[0]) }),
  },
  // Hirnstamm: schmaler Zapfen nach unten
  stamm: {
    nu: 12, nv: 14, mittelpunkt: [0, -0.62, -0.2],
    form: (d) => [0.11 * d[0], -0.62 + 0.36 * d[1], -0.2 + 0.12 * d[2]],
    bereich: () => ({ region: 'Hirnstamm', seite: 'Mitte' }),
  },
  // Kopfhülle mit Nase und schmalerem Kinn (nur Orientierung, nicht antippbar)
  kopf: {
    nu: 14, nv: 20, mittelpunkt: [0, -0.1, 0.04],
    form: (d) => {
      let r = 1 + 0.2 * Math.exp(-(1 - punkt(d, nase)) / 0.012);
      const kinn = d[1] < -0.3 ? 1 - 0.38 * ((-d[1] - 0.3) / 0.7) : 1;
      r *= 1;
      return [0.84 * d[0] * r * kinn, -0.1 + 1.08 * d[1] * r, 0.04 + 1.0 * d[2] * r * (d[1] < -0.3 ? 0.9 + 0.1 * kinn : 1)];
    },
    bereich: () => ({ region: '', seite: '' }),
  },
};

// Einen Körper aus seinem Bauplan als grobes Netz berechnen
const grob = (k: Koerper) => netz(k.nu, k.nv, k.mittelpunkt, k.form, k.bereich);

/** Das ganze Modell neu berechnen (Hirn = Großhirn + Kleinhirn + Hirnstamm, dazu die Kopfhülle) */
function bauen(): { hirn: Flaeche[]; kopf: Flaeche[] } {
  return { hirn: [...grob(KOERPER.gross), ...grob(KOERPER.klein), ...grob(KOERPER.stamm)], kopf: grob(KOERPER.kopf) };
}
let modell: ReturnType<typeof bauen> | null = null;

/** Das grobe Modell (wie bisher) – wird nur beim ersten Aufruf berechnet und dann zwischengespeichert */
export function grobModell(): { hirn: Flaeche[]; kopf: Flaeche[] } {
  modell ??= bauen();
  return modell;
}

/** Punkt drehen: erst um die Hochachse (drehung), dann nach vorn/hinten kippen (neigung) */
export function drehen(v: V3, drehung: number, neigung: number): V3 {
  const x = v[0] * Math.cos(drehung) + v[2] * Math.sin(drehung);
  const z0 = -v[0] * Math.sin(drehung) + v[2] * Math.cos(drehung);
  return [x, v[1] * Math.cos(neigung) - z0 * Math.sin(neigung), v[1] * Math.sin(neigung) + z0 * Math.cos(neigung)];
}

/** Eine gezeichnete Fläche: Bildpunkte, Farbe und die zugehörige Modellfläche */
export interface Bildflaeche { punkte: [number, number][]; farbe: string; rand: string; quelle: Flaeche | null }

const LICHT = einheit([0.35, 0.55, 0.76]);

/**
 * Szene für die aktuelle Drehung: zuerst die durchscheinende Kopfhülle, dann die sichtbaren
 * Hirnflächen von hinten nach vorn (so überdecken die vorderen die hinteren).
 */
export function szene(drehung: number, neigung: number, groesse: number): Bildflaeche[] {
  const modell = grobModell(); // einmal berechnet, danach aus dem Zwischenspeicher
  const m = groesse / 2, s = groesse * 0.4;
  const bild = (v: V3): [number, number] => [m + v[0] * s, m * 1.04 - v[1] * s];
  const aus: Bildflaeche[] = [];
  for (const f of modell.kopf) {
    aus.push({ punkte: f.p.map((p) => bild(drehen(p, drehung, neigung))), farbe: 'rgba(140,140,130,0.045)', rand: 'rgba(120,120,110,0.16)', quelle: null });
  }
  const sichtbar: { z: number; b: Bildflaeche }[] = [];
  for (const f of modell.hirn) {
    const n = drehen(f.n, drehung, neigung);
    if (n[2] <= 0) continue; // Rückseite
    const hell = 0.46 + 0.6 * Math.max(0, punkt(n, LICHT));
    const c = REGIONEN[f.region];
    const rgb = [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * hell)));
    const farbe = `rgb(${rgb.join(',')})`;
    sichtbar.push({ z: drehen(f.mitte, drehung, neigung)[2], b: { punkte: f.p.map((p) => bild(drehen(p, drehung, neigung))), farbe, rand: farbe, quelle: f } });
  }
  sichtbar.sort((a, b) => a.z - b.z);
  return [...aus, ...sichtbar.map((x) => x.b)];
}

/** Bildpunkt eines Modellpunkts und ob er gerade auf der Vorderseite liegt */
export function bildpunkt(v: V3, drehung: number, neigung: number, groesse: number): { x: number; y: number; vorn: boolean } {
  const d = drehen(v, drehung, neigung), m = groesse / 2, s = groesse * 0.4;
  return { x: m + d[0] * s, y: m * 1.04 - d[1] * s, vorn: d[2] > -0.05 };
}

/** Liegt der Bildpunkt (x, y) in der Fläche? */
export function trifft(b: Bildflaeche, x: number, y: number): boolean {
  let innen = false;
  const p = b.punkte;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) innen = !innen;
  }
  return innen;
}

/** Name einer Stelle, z. B. „Kopf: 3D-Punkt – Stirnlappen rechts (oben vorn)“ */
export function stellenName(f: Flaeche): string {
  const [, y, z] = f.mitte;
  const lage = [y > 0.42 ? 'oben' : y < 0.02 ? 'unten' : '', z > 0.35 ? 'vorn' : z < -0.35 ? 'hinten' : ''].filter(Boolean).join(' ');
  return `Kopf: 3D-Punkt – ${f.region}${f.seite === 'Mitte' ? ' Mitte' : ' ' + f.seite}${lage ? ` (${lage})` : ''}`;
}

// ---------- Gemerkte Punkte (damit der genaue Ort mit dem Schmerzeintrag gespeichert wird) ----------
/** Name der Stelle → genauer Ort im Modell */
export const punkte3d: Record<string, V3> = {};

/** Für das Speichern: den 3D-Punkt zu einem der Namen liefern (falls einer gesetzt wurde) */
export function punkt3dZu(namen: string[]): { punkt3d?: { name: string; x: number; y: number; z: number }[] } {
  const liste = namen.filter((n) => punkte3d[n]).map((n) => ({ name: n, x: +punkte3d[n][0].toFixed(3), y: +punkte3d[n][1].toFixed(3), z: +punkte3d[n][2].toFixed(3) }));
  return liste.length ? { punkt3d: liste } : {};
}
