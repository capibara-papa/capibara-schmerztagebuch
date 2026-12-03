// koerper.ts – gemeinsame Körperdaten für Körpergrafik und Tagesfigur (Ebene 1).
// Die Silhouette ist EIN weicher Umriss; die Zonen sind Rechtecke, die auf den
// Umriss zugeschnitten werden (clipPath). So wirkt die Figur menschlich und
// die Zonen bleiben einfach zu pflegen und zu erweitern.
//
// Es gibt zwei Figuren: Frau und Mann (Einstellung „figur“). Beide nutzen dieselben
// Zonen, nur Umriss und feine Linien unterscheiden sich.
//
// Koordinaten: Zeichenfläche 200 × 440.
// Vorderansicht: rechte Körperseite der Person = LINKS im Bild (wie ein Gegenüber).
// Rückansicht:   linke Körperseite der Person  = LINKS im Bild.

export type Figurtyp = 'frau' | 'mann' | 'divers'; // divers: neutrale Figur ohne Geschlechtsmerkmale

export interface Zone {
  name: string;              // wird angezeigt, vorgelesen und gespeichert
  x: number; y: number; w: number; h: number;
  zoom?: string;             // Kennung der anatomischen Detailansicht (anatomie.ts) bei Doppeltippen
}

type P = [number, number];

// ---------- Silhouetten ----------
// Je Figur die rechte Bildhälfte von oben (Hals) über Schulter, Arm, Hand, Achsel,
// Rumpf und Bein bis zur Körpermitte unten; die linke Hälfte wird gespiegelt.
// Erwachsene Proportionen (etwa 8 Kopfhöhen) mit angedeuteten Muskelkonturen:
// Schulterkappe, Oberarm, Unterarm, Taille, Oberschenkel, Knie, Wade, Knöchel.
const HAELFTE: Record<Exclude<Figurtyp, 'divers'>, P[]> = {
  // Mann: breite Schultern, gerader Rumpf, schmale Hüfte
  mann: [
    [108, 58], [109, 69], [115, 75], [127, 79], [140, 83], [150, 89], [156, 99], [158, 113], [158, 130], [159, 146],
    [160, 160], [164, 176], [165, 193], [163, 212], [161, 228], [165, 241], [167, 255], [165, 268], [160, 278], [153, 276],
    [150, 262], [149, 246], [149, 231], [147, 211], [143, 189], [141, 167], [140, 147], [138, 129], [135, 117],
    [133, 128], [131, 148], [127, 171], [126, 187], [129, 205], [133, 223], [135, 245], [134, 271], [131, 297],
    [128, 318], [128, 334], [131, 351], [130, 373], [125, 398], [124, 412], [129, 425], [126, 432],
    [110, 432], [107, 424], [108, 410], [107, 385], [108, 361], [107, 339], [106, 320], [104, 297], [102, 271], [100, 254],
  ],
  // Frau: schmalere Schultern, deutliche Taille, breitere Hüfte und Oberschenkel
  frau: [
    [107, 58], [108, 69], [113, 75], [123, 79], [134, 83], [143, 89], [148, 99], [150, 113], [150, 130], [151, 146],
    [152, 160], [156, 176], [158, 193], [157, 212], [156, 228], [160, 241], [162, 255], [160, 268], [155, 278], [148, 276],
    [145, 262], [144, 246], [144, 231], [142, 211], [138, 189], [136, 167], [135, 147], [133, 129], [130, 117],
    [129, 128], [127, 146], [122, 166], [121, 180], [126, 198], [134, 218], [138, 242], [137, 268], [133, 296],
    [128, 318], [127, 334], [130, 351], [128, 373], [123, 398], [122, 412], [127, 425], [124, 432],
    [109, 432], [106, 424], [107, 410], [106, 385], [107, 361], [106, 339], [105, 320], [103, 297], [101, 271], [100, 256],
  ],
};

/** Weiche Kurve durch alle Punkte (Catmull-Rom → Bézier), geschlossen */
function glatt(p: P[]): string {
  const n = p.length;
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0]},${p2[1]}`;
  }
  return d + 'Z';
}

/** Ganzer Körperumriss (ohne Kopf) der gewählten Figur */
export function umriss(figur: Figurtyp): string {
  const h = HAELFTE[figur === 'divers' ? 'mann' : figur]; // divers: neutrale Grundform
  const links = h.slice(0, -1).reverse().map(([x, y]) => [200 - x, y] as P);
  return glatt([...h, ...links]);
}
/** Für ältere Stellen im Code: Umriss der Figur „Mann“ */
export const KOERPER = umriss('mann');
/** Kopf als Ellipse (bei beiden Figuren gleich) */
export const KOPF = { cx: 100, cy: 36, rx: 22, ry: 27 };
/**
 * Kopfform für die Zeichnung: Schädel oben breiter, Wangen und Kinn schmaler (statt einer einfachen Ellipse).
 * Die Maße in KOPF bleiben die Grundlage für Berechnungen (z. B. feinort.ts).
 */
export const KOPF_FORM = 'M100,8 C113,8 122,17 122,31 C122,40 120,48 115,55 C111,61 105,64.5 100,64.5 C95,64.5 89,61 85,55 C80,48 78,40 78,31 C78,17 87,8 100,8Z';
/** Ohren links und rechts am Kopf (gehören zur Zone „Kopf“ bzw. „Hinterkopf“) */
export const OHREN = [{ cx: 78, cy: 38, rx: 4.5, ry: 8 }, { cx: 122, cy: 38, rx: 4.5, ry: 8 }];
/** Nur der äußere Rand der Ohren (damit keine Linie über das Gesicht läuft) und die Ohrmuschel */
export const OHR_LINIEN = [
  'M79.5,30.3 A4.5,8 0 1,0 79.5,45.7', 'M77.6,34 Q76,38 77.8,42',
  'M120.5,30.3 A4.5,8 0 1,1 120.5,45.7', 'M122.4,34 Q124,38 122.2,42',
];

// ---------- Feine Linien (nur Zeichnung, nicht antippbar) ----------
// Anatomische Andeutungen: Schlüsselbeine, Brustbein, Rippenbogen, Bauchmuskeln, Leisten,
// Schulterkappe, Kniescheiben, Schienbeine, Finger und Zehen bzw. Wirbelsäule, Schulterblätter,
// Lendengrübchen, Ellenbogen, Kniekehlen, Waden und Achillessehnen.
/** Linie der rechten Bildhälfte auch gespiegelt auf die linke Hälfte zeichnen (Punkte als [x, y]) */
const beide = (p: P[]) => [p, p.map(([x, y]) => [200 - x, y] as P)].map((q) => 'M' + q.map(([x, y]) => `${x},${y}`).join(' L')).join(' ');
/** Finger (vorn) und Ellenbogenspitze (hinten) – die Arme liegen je nach Figur etwas weiter innen (dx) */
const finger = (dx: number) => [154, 158, 162].map((x, i) => beide([[x + dx, 263 + (i === 1 ? 1 : 0)], [x + dx, 275 + (i === 1 ? 2 : 0)]])).join(' ');
const ellenbogen = (dx: number) => `M${148 + dx},165 Q${152 + dx},160 ${156 + dx},165 M${52 - dx},165 Q${48 - dx},160 ${44 - dx},165`;
const GEMEINSAM_VORN = [
  'M84,83 Q92,87 99,85 M101,85 Q108,87 116,83',            // Schlüsselbeine
  'M100,88 L100,132',                                       // Brustbein
  'M86,146 Q100,130 114,146',                               // Rippenbogen
  'M100,140 L100,200',                                      // Mittellinie des Bauches
  'M98.4,184 a1.6,1.6 0 1,0 3.2,0 a1.6,1.6 0 1,0 -3.2,0',   // Bauchnabel
  'M74,212 Q84,236 97,250 M126,212 Q116,236 103,250',       // Leisten
  'M100,252 L100,262',                                      // Schritt
  'M62,90 Q66,104 63,118 M138,90 Q134,104 137,118',         // Schulterkappe gegen Brust
  'M74,322 Q80,316 86,322 Q87,331 80,336 Q73,331 74,322 M114,322 Q120,316 126,322 Q127,331 120,336 Q113,331 114,322', // Kniescheiben
  'M82,344 Q84,372 86,396 M118,344 Q116,372 114,396',       // Schienbeinkanten
  'M80,270 Q84,296 82,314 M120,270 Q116,296 118,314',       // Oberschenkelmuskel
  'M76,428 L76,432 M80,428 L80,432 M84,428 L84,432 M116,428 L116,432 M120,428 L120,432 M124,428 L124,432',   // Zehen
];
const GEMEINSAM_HINTEN = [
  'M100,70 L100,208',                                       // Wirbelsäule
  'M80,98 Q88,94 95,102 Q93,124 84,130 Q78,116 80,98 M120,98 Q112,94 105,102 Q107,124 116,130 Q122,116 120,98', // Schulterblätter
  'M72,92 Q86,100 99,80 M128,92 Q114,100 101,80',           // Trapezmuskel
  'M78,150 Q90,176 98,204 M122,150 Q110,176 102,204',       // Rückenstrecker / breiter Rückenmuskel
  'M93,206 a1.4,1.4 0 1,0 2.8,0 a1.4,1.4 0 1,0 -2.8,0 M104.2,206 a1.4,1.4 0 1,0 2.8,0 a1.4,1.4 0 1,0 -2.8,0', // Lendengrübchen
  'M100,212 L100,250',                                      // Gesäßspalte
  'M74,330 Q80,334 86,330 M114,330 Q120,334 126,330',       // Kniekehlen
  'M76,346 Q80,372 84,388 M88,346 Q86,372 84,388 M112,346 Q114,372 116,388 M124,346 Q120,372 116,388', // Wadenmuskeln
  'M84,390 L84,414 M116,390 L116,414',                      // Achillessehnen
];
const LINIEN: Record<Figurtyp, { vorn: string[]; hinten: string[] }> = {
  divers: { vorn: [...GEMEINSAM_VORN, finger(0)], hinten: [...GEMEINSAM_HINTEN, ellenbogen(0)] }, // ohne Brust- und Gesäßlinien
  mann: {
    vorn: [...GEMEINSAM_VORN, finger(0),
      'M70,112 Q84,126 99,118 M101,118 Q116,126 130,112',                      // Brustmuskeln
      'M90,156 L110,156 M89,170 L111,170 M90,186 L110,186'],                   // Bauchmuskel-Felder
    hinten: [...GEMEINSAM_HINTEN, ellenbogen(0), 'M70,246 Q84,254 99,248 M101,248 Q116,254 130,246'],  // Gesäßfalte
  },
  frau: {
    vorn: [...GEMEINSAM_VORN, finger(-5),
      // Brust: zwei Rundungen
      'M77,106 C73,124 82,136 93,134 C98,133 100,128 100,122 M123,106 C127,124 118,136 107,134 C102,133 100,128 100,122'],
    hinten: [...GEMEINSAM_HINTEN, ellenbogen(-6), 'M66,248 Q82,258 99,250 M101,250 Q118,258 134,248'],  // Gesäßfalte
  },
};
// ---------- Haare (nur Figur „Frau“) ----------
// Längere Haare: liegen HINTER Kopf und Körper, sichtbar oberhalb des Kopfes und
// seitlich neben dem Hals bis auf die Schultern. Von hinten zusätzlich halb
// durchsichtig über dem Hinterkopf (Zone bleibt sichtbar und antippbar).
const HAARE_HINTEN_KOPF = 'M100,5 C122,5 129,22 128,42 C127,62 130,80 134,94 C120,98 110,94 100,96 C90,94 80,98 66,94 C70,80 73,62 72,42 C71,22 78,5 100,5 Z';
const HAARE: Record<Figurtyp, { hinter: string; kappe?: string; ueber?: { vorn?: string[]; hinten?: string[] } } | null> = {
  // Mann: kurze Haare – vorn als Kappe über der Stirn, hinten über dem Hinterkopf
  mann: {
    hinter: '',
    kappe: 'M78.5,32 C76,14 88,6.5 100,6.5 C112,6.5 124,14 121.5,32 C119,24 114,19 107,18 C100,20 90,19 85,22 C81,25 79.5,28 78.5,32Z',
    ueber: { hinten: ['M78.5,36 C76,14 88,6.5 100,6.5 C112,6.5 124,14 121.5,36 C116,45 108,48 100,48 C92,48 84,45 78.5,36Z'] },
  },
  divers: null,
  frau: {
    hinter: 'M100,4 C123,4 131,22 130,42 C129,62 132,80 138,96 L124,98 C118,90 114,78 113,60 L87,60 C86,78 82,90 76,98 L62,96 C68,80 71,62 70,42 C69,22 77,4 100,4 Z',
    ueber: {
      vorn: ['M79,24 Q90,14 102,16 Q113,15 121,24'],                       // Pony-/Scheitellinie
      hinten: [HAARE_HINTEN_KOPF],                                          // Haare über dem Hinterkopf
    },
  },
};
/** Haare der Figur: Umriss hinter dem Körper und Zusatzlinien darüber (oder null) */
export const haare = (figur: Figurtyp) => HAARE[figur];

/** Feine Zeichenlinien für Figur und Seite */
export const linien = (figur: Figurtyp, seite: 'vorn' | 'hinten') => LINIEN[figur][seite];

const z = (name: string, x: number, y: number, w: number, h: number, zoom?: string): Zone => ({ name, x, y, w, h, zoom });

// ---------- Hauptzonen vorn ----------
export const VORN: Zone[] = [
  z('Kopf', 70, 6, 60, 54, 'kopf'), z('Hals', 85, 58, 30, 22, 'hals'),
  z('Rechte Schulter', 0, 78, 78, 30, 'schulter'), z('Linke Schulter', 122, 78, 78, 30, 'schulter'),
  z('Brustkorb', 78, 80, 44, 58, 'rumpf'), z('Bauch', 66, 138, 68, 62, 'rumpf'),
  z('Rechte Hüfte', 60, 200, 32, 38, 'huefte'), z('Linke Hüfte', 108, 200, 32, 38, 'huefte'),
  z('Leiste / Genitalbereich', 92, 200, 16, 52, 'rumpf'),
  z('Rechter Oberarm', 0, 108, 66, 54, 'ellenbogen'), z('Rechter Ellenbogen', 0, 162, 66, 22, 'ellenbogen'),
  z('Rechter Unterarm', 0, 184, 66, 46, 'ellenbogen'), z('Rechte Hand', 0, 230, 66, 50, 'hand'),
  z('Linker Oberarm', 134, 108, 66, 54, 'ellenbogen'), z('Linker Ellenbogen', 134, 162, 66, 22, 'ellenbogen'),
  z('Linker Unterarm', 134, 184, 66, 46, 'ellenbogen'), z('Linke Hand', 134, 230, 66, 50, 'hand'),
  z('Rechter Oberschenkel', 60, 238, 40, 82, 'huefte'), z('Rechtes Knie', 60, 320, 40, 26, 'knie'),
  z('Rechter Unterschenkel', 60, 346, 40, 56, 'unterschenkel'), z('Rechter Fuß', 60, 402, 40, 32, 'fuss'),
  z('Linker Oberschenkel', 100, 238, 40, 82, 'huefte'), z('Linkes Knie', 100, 320, 40, 26, 'knie'),
  z('Linker Unterschenkel', 100, 346, 40, 56, 'unterschenkel'), z('Linker Fuß', 100, 402, 40, 32, 'fuss'),
];

// ---------- Hauptzonen hinten ----------
export const HINTEN: Zone[] = [
  z('Hinterkopf', 70, 6, 60, 54, 'kopf'), z('Nacken', 85, 58, 30, 22, 'hals'),
  z('Linke Schulter (hinten)', 0, 78, 78, 30, 'schulter'), z('Rechte Schulter (hinten)', 122, 78, 78, 30, 'schulter'),
  z('Oberer Rücken', 78, 80, 44, 40, 'ruecken'), z('Mittlerer Rücken', 66, 120, 68, 40, 'ruecken'),
  z('Unterer Rücken', 66, 160, 68, 40, 'ruecken'),
  z('Linke Gesäßhälfte', 60, 200, 40, 48, 'huefte'), z('Rechte Gesäßhälfte', 100, 200, 40, 48, 'huefte'),
  z('Linker Oberarm (hinten)', 0, 108, 66, 54, 'ellenbogen'), z('Linker Ellenbogen (hinten)', 0, 162, 66, 22, 'ellenbogen'),
  z('Linker Unterarm (hinten)', 0, 184, 66, 46, 'ellenbogen'), z('Linke Hand (Rücken)', 0, 230, 66, 50, 'hand'),
  z('Rechter Oberarm (hinten)', 134, 108, 66, 54, 'ellenbogen'), z('Rechter Ellenbogen (hinten)', 134, 162, 66, 22, 'ellenbogen'),
  z('Rechter Unterarm (hinten)', 134, 184, 66, 46, 'ellenbogen'), z('Rechte Hand (Rücken)', 134, 230, 66, 50, 'hand'),
  z('Linker Oberschenkel (hinten)', 60, 248, 40, 72, 'huefte'), z('Linke Kniekehle', 60, 320, 40, 26, 'knie'),
  z('Linke Wade', 60, 346, 40, 56, 'unterschenkel'), z('Linke Ferse', 60, 402, 40, 32, 'fuss'),
  z('Rechter Oberschenkel (hinten)', 100, 248, 40, 72, 'huefte'), z('Rechte Kniekehle', 100, 320, 40, 26, 'knie'),
  z('Rechte Wade', 100, 346, 40, 56, 'unterschenkel'), z('Rechte Ferse', 100, 402, 40, 32, 'fuss'),
];

// ---------- Welche Detailansicht gehört zu einer Hauptzone? ----------
// Bezeichnung der Region je Ansicht und Geschlecht des Wortes (für „Rechtes Knie“, „Rechter Fuß“ …)
const REGION: Record<string, { wort: string; art: 'n' | 'm' | 'f' | null }> = {
  knie: { wort: 'Knie', art: 'n' }, fuss: { wort: 'Fuß', art: 'm' }, hand: { wort: 'Hand', art: 'f' },
  schulter: { wort: 'Schulter', art: 'f' }, ellenbogen: { wort: 'Arm', art: 'm' }, huefte: { wort: 'Hüfte', art: 'f' },
  unterschenkel: { wort: 'Unterschenkel', art: 'm' }, kopf: { wort: 'Kopf', art: null }, hals: { wort: 'Hals', art: null },
  rumpf: { wort: 'Rumpf', art: null }, ruecken: { wort: 'Rücken', art: null },
};

/**
 * Detailansicht zu einer Hauptzone: Kennung, ob gespiegelt (linke Körperseite) und der
 * Namensvorsatz für alle Stellen darin (z. B. „Linkes Knie“).
 */
export function ansichtZu(zone: Zone): { id: string; spiegeln: boolean; vorsatz: string } | null {
  if (!zone.zoom) return null;
  const r = REGION[zone.zoom];
  const links = zone.name.startsWith('Link');
  if (!r.art) return { id: zone.zoom, spiegeln: false, vorsatz: r.wort };
  const endung = { n: 'es', m: 'er', f: 'e' }[r.art];
  return { id: zone.zoom, spiegeln: links, vorsatz: `${links ? 'Link' : 'Recht'}${endung} ${r.wort}` };
}

// Vorsätze, die selbst keine Hauptzone sind, zeigen auf eine passende Stelle der Figur
const ERSATZ: Record<string, string> = {
  'Rechter Arm': 'Rechter Ellenbogen', 'Linker Arm': 'Linker Ellenbogen', Rumpf: 'Bauch', 'Rücken': 'Mittlerer Rücken',
};

/**
 * Wo liegt eine Stelle auf der Figur? Für die Tagesfigur (Beschriftung).
 * Detailstellen („Rechtes Knie: Kniescheibe“) zeigen auf ihre Hauptzone.
 */
export function ort(name: string): { x: number; y: number; hinten: boolean } | null {
  let haupt = name.includes(': ') ? name.split(': ')[0] : name;
  haupt = ERSATZ[haupt] ?? haupt;
  const mitte = (q: Zone) => ({ x: q.x + q.w / 2, y: q.y + q.h / 2 });
  const v = VORN.find((q) => q.name === haupt);
  if (v) return { ...mitte(v), hinten: false };
  const h = HINTEN.find((q) => q.name === haupt || q.name === `${haupt} (hinten)`);
  return h ? { ...mitte(h), hinten: true } : null;
}
