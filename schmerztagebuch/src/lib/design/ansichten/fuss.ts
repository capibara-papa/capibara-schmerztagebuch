// ansichten/fuss.ts – Fuß: von oben und Sohle (außen), Großzehe, Zehe, Vorfuß und Sprunggelenk in der Tiefe.
// Gezeichnet ist die RECHTE Körperseite; für links wird gespiegelt. Reine Ortsangaben, keine Diagnosen.
// (Aufgeteilt aus anatomie.ts und orthopaedie.ts, Inhalt unverändert.)

import { E, G, W, L, V, S, B, glatt, falte, bogenband, type P } from '../form';
import type { Ansicht } from '../typen';

// =====================================================================
// FUSS – von oben (rechter Fuß, Großzehe links im Bild) und Sohle
// =====================================================================
const FUSS_O: P[] = [[60, 76], [100, 64], [140, 56], [172, 62], [198, 76], [214, 104], [214, 144], [206, 200], [200, 250], [194, 300], [184, 336],
  [160, 362], [130, 366], [106, 350], [96, 320], [92, 280], [86, 240], [76, 200], [66, 160], [58, 120]];
const ZEHEN: { name: string; cx: number; cy: number; rx: number; ry: number }[] = [
  { name: 'Großzehe', cx: 82, cy: 46, rx: 22, ry: 30 }, { name: '2. Zehe', cx: 124, cy: 28, rx: 14, ry: 22 },
  { name: '3. Zehe', cx: 154, cy: 32, rx: 13, ry: 20 }, { name: '4. Zehe', cx: 180, cy: 44, rx: 12, ry: 17 },
  { name: '5. Zehe', cx: 202, cy: 62, rx: 11, ry: 14 },
];
/** Sohle: gespiegelt (Großzehe rechts im Bild), um 280 nach rechts verschoben */
const SOHLE = (x: number) => 2 * 140 - x + 280;
const fuss: Ansicht = {
  titel: 'Fuß', box: [0, 0, 560, 400],
  umriss: [...ZEHEN.map((z) => E(z.cx, z.cy, z.rx, z.ry)), G(FUSS_O),
    ...ZEHEN.map((z) => E(SOHLE(z.cx), z.cy, z.rx, z.ry)), G(V(S(FUSS_O, 140), 280))],
  linien: [
    ...ZEHEN.map((z) => E(z.cx, z.cy - z.ry * 0.45, z.rx * 0.55, z.ry * 0.32)),    // Zehennägel
    L([[118, 120], [150, 210], [180, 280]]),                                        // Sehnen auf dem Fußrücken
    L(V(S([[92, 150], [104, 220], [100, 290]], 140), 280)),                         // Fußgewölbe (Sohle)
    L(V(S([[78, 84], [140, 74], [204, 96]], 140), 280)),                            // Zehengrundfalte
  ],
  texte: [{ x: 140, y: 392, t: 'von oben' }, { x: 420, y: 392, t: 'Sohle' }],
  zonen: [
    ...ZEHEN.map((z) => ({ name: z.name, d: E(z.cx, z.cy, z.rx, z.ry), tiefer: z.name === 'Großzehe' ? 'grosszehe' : undefined })),
    { name: 'Großzehengrundgelenk (Ballen innen)', d: E(80, 106, 18, 18) },
    { name: 'Mittelfußköpfchen (Vorfuß oben)', d: G([[102, 86], [200, 92], [206, 130], [104, 124]]) },
    { name: 'Fußrücken', d: G([[92, 132], [206, 138], [200, 224], [100, 222]]) },
    { name: 'Sprunggelenk vorn', d: G([[102, 228], [196, 230], [190, 270], [106, 270]]) },
    { name: 'Innenknöchel', d: E(98, 286, 12, 16) },
    { name: 'Außenknöchel', d: E(192, 296, 12, 16) },
    { name: 'Achillessehne / Ferse hinten', d: G([[110, 312], [172, 312], [160, 352], [122, 352]]) },
    // Sohle (gespiegelt: Großzehe rechts im Bild)
    ...ZEHEN.map((z) => ({ name: `${z.name} unten`, d: E(SOHLE(z.cx), z.cy, z.rx * 0.8, z.ry * 0.8) })),
    { name: 'Großzehenballen', d: E(478, 106, 20, 20) },
    { name: 'Vorfußballen', d: G([[372, 88], [452, 92], [450, 134], [376, 130]]) },
    { name: 'Fußgewölbe (Innenseite)', d: G([[448, 146], [470, 150], [474, 252], [452, 250]]) },
    { name: 'Fußaußenrand', d: G([[352, 140], [380, 140], [384, 250], [364, 252]]) },
    { name: 'Sohle Mitte', d: G([[384, 146], [444, 146], [446, 248], [388, 248]]) },
    { name: 'Ferse unten', d: E(420, 316, 38, 38) },
  ],
};
const grosszehe: Ansicht = {
  titel: 'Großzehe', box: [0, 0, 180, 320],
  umriss: [G(glatt([[90, 12], [122, 20], [138, 50], [138, 92], [136, 124], [137, 190], [140, 213], [137, 236], [132, 310]], 90))], // S4: glatter
  linien: ['M62,40 Q90,26 118,40 L116,74 Q90,82 64,74Z', falte(46, 134, 107, 14), falte(44, 136, 212, 14)], // Nagel und gebogene Gelenkfalten
  zonen: [
    { name: 'Zehenkuppe / Nagel', d: E(90, 54, 40, 34) },
    { name: 'Endgelenk', d: bogenband(46, 134, 92, 122) },
    { name: 'Grundglied', d: bogenband(50, 130, 126, 190) },
    { name: 'Grundgelenk', d: bogenband(46, 134, 192, 232) },
    { name: 'Mittelfußknochen', d: bogenband(50, 130, 236, 304) },
  ],
};

// =====================================================================
// ZEHE – 2. bis 5. Zehe (drei Glieder), von oben
// =====================================================================
const zehe: Ansicht = {
  titel: 'Zehe', box: [0, 0, 180, 340],
  umriss: [W([[90, 14], [122, 22], [136, 52], [134, 96], [130, 136], [132, 196], [138, 234], [134, 268], [128, 328], [52, 328], [46, 268], [42, 234], [48, 196], [50, 136], [46, 96], [44, 52], [58, 22]])],
  linien: ['M64,42 Q90,28 116,42 L114,74 Q90,82 66,74Z', falte(50, 130, 125, 7), falte(48, 132, 194, 7), falte(46, 134, 262, 7)], // gebogene Gelenkfalten (S4)
  zonen: [
    { name: 'Zehenkuppe / Nagel', gewebe: 'knochen', d: E(90, 54, 38, 32) },
    { name: 'Endgelenk', gewebe: 'gelenk', d: W([[50, 94], [130, 94], [130, 122], [50, 122]]) },
    { name: 'Mittelglied', gewebe: 'knochen', d: W([[54, 128], [126, 128], [126, 190], [54, 190]]) },
    { name: 'Mittelgelenk', gewebe: 'gelenk', d: W([[50, 194], [130, 194], [132, 224], [48, 224]]) },
    { name: 'Grundglied', gewebe: 'knochen', d: W([[52, 230], [128, 230], [128, 258], [52, 258]]) },
    { name: 'Grundgelenk (Ballen)', gewebe: 'gelenk', d: W([[48, 264], [132, 264], [134, 296], [46, 296]]) },
    { name: 'Mittelfußknochen', gewebe: 'knochen', d: W([[52, 300], [128, 300], [126, 332], [54, 332]]) },
  ],
};

// =====================================================================
// VORFUSS – Mittelfußknochen, Ballen, Nerven (rechter Fuß von oben, Innenseite rechts)
// =====================================================================
const strahl = (x0: number, x1: number, y0: number, y1: number) => B([[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1]], [20, 17, 15]);
const vorfuss_tief: Ansicht = {
  titel: 'Vorfuß – Mittelfußknochen, Ballen, Nerven', box: [0, 0, 320, 360],
  umriss: ['M62,116 C58,66 96,30 152,26 C210,22 266,38 286,82 C296,108 292,142 288,172 C282,222 274,272 264,318 C252,342 198,352 150,350 C102,348 64,336 56,316 C46,272 42,222 48,172 Z'],
  zonen: [
    { name: 'Mittelfußknochen 1 (zur Großzehe)', gewebe: 'knochen', d: strahl(252, 236, 290, 128) },
    { name: 'Mittelfußknochen 2', gewebe: 'knochen', d: strahl(214, 206, 300, 126) },
    { name: 'Mittelfußknochen 3', gewebe: 'knochen', d: strahl(176, 172, 302, 128) },
    { name: 'Mittelfußknochen 4', gewebe: 'knochen', d: strahl(138, 138, 296, 134) },
    { name: 'Mittelfußknochen 5 (Außenrand)', gewebe: 'knochen', d: strahl(100, 106, 282, 142) },
    { name: 'Großzehengrundgelenk', gewebe: 'gelenk', tiefer: 'grosszehe', d: E(252, 108, 27, 22) },
    { name: 'Mittelfußköpfchen 2 bis 4 (Ballen)', gewebe: 'gelenk',
      d: [E(206, 106, 19, 16), E(172, 108, 19, 16), E(138, 114, 19, 16)].join(' ') },
    { name: 'Kleinzehenballen', gewebe: 'gelenk', d: E(104, 122, 19, 16) },
    { name: 'Sesambeine unter der Großzehe', gewebe: 'knochen', d: [E(246, 164, 10, 9), E(266, 164, 10, 9)].join(' ') },
    { name: 'Nerv zwischen den Köpfchen (Morton)', gewebe: 'nerv',
      d: [B([[189, 96], [189, 150], [187, 200]], 10), B([[155, 98], [155, 152], [153, 202]], 10)].join(' ') },
    { name: 'Quergewölbe (Bandplatte)', gewebe: 'band', d: B([[100, 148], [172, 136], [250, 140]], 17) },
    { name: 'Plantarplatte (unter den Köpfchen)', gewebe: 'band', d: B([[112, 88], [180, 78], [248, 82]], 15) },
    { name: 'Lange Sehnen zu den Zehen', gewebe: 'sehne',
      d: [B([[248, 170], [246, 240], [248, 310]], 11), B([[206, 172], [204, 242], [206, 312]], 11), B([[170, 174], [168, 244], [170, 312]], 11)].join(' ') },
  ],
  texte: [{ x: 170, y: 18, t: 'Richtung Zehen' }, { x: 62, y: 356, t: 'außen' }, { x: 258, y: 356, t: 'innen (Großzehe)' }],
};

// =====================================================================
// SPRUNGGELENK UND FUSS – von außen (rechter Fuß: Ferse links, Zehen rechts)
// =====================================================================
const sprunggelenk_tief: Ansicht = {
  titel: 'Sprunggelenk und Fuß von außen – Knochen, Bänder, Sehnen', box: [0, 0, 500, 380],
  umriss: [],
  zonen: [
    { name: 'Achillessehne', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B([[98, -20], [86, 90], [72, 200]], [30, 22, 20]) },
    { name: 'Schleimbeutel an der Ferse', gewebe: 'schleimbeutel', d: E(100, 170, 9, 20) },
    { name: 'Schienbein (unteres Ende)', gewebe: 'knochen', d: W([[186, -20], [254, -20], [256, 90], [266, 128], [226, 122], [180, 134], [184, 90]]) },
    { name: 'Sprungbein', gewebe: 'knochen', d: W([[186, 142], [240, 132], [292, 150], [304, 180], [252, 198], [196, 192]]) },
    { name: 'Oberes Sprunggelenk (Gelenkspalt)', gewebe: 'gelenk', d: B([[190, 136], [228, 126], [266, 134]], 8) },
    { name: 'Fersenbein', gewebe: 'knochen', d: W([[58, 204], [110, 180], [190, 200], [262, 210], [264, 252], [200, 282], [110, 292], [56, 264]]) },
    { name: 'Unteres Sprunggelenk', gewebe: 'gelenk', d: B([[198, 198], [232, 204], [264, 206]], 7) },
    { name: 'Kahnbein', gewebe: 'knochen', d: E(322, 176, 19, 24) },
    { name: 'Würfelbein', gewebe: 'knochen', d: W([[268, 216], [312, 206], [326, 240], [272, 256]]) },
    { name: 'Keilbeine', gewebe: 'knochen', d: W([[344, 158], [376, 164], [380, 206], [344, 206]]) },
    { name: 'Mittelfußknochen', gewebe: 'knochen', d: B([[384, 186], [434, 214], [484, 242]], [38, 34, 28]) },
    { name: '5. Mittelfußknochen (Basis außen, häufige Bruchstelle)', gewebe: 'knochen', d: B([[330, 252], [394, 266], [460, 274]], 17) },
    { name: 'Wadenbein mit Außenknöchel', gewebe: 'knochen', d: W([[150, -20], [182, -20], [184, 100], [192, 158], [172, 178], [152, 152]]) },
    { name: 'Syndesmose (Band zwischen Schien- und Wadenbein)', gewebe: 'band', tiefer: 'band_abschnitte', d: B([[180, 56], [186, 92], [192, 124]], 10) },
    { name: 'Vorderes Außenband (häufigste Bänderverletzung)', gewebe: 'band', tiefer: 'band_abschnitte', d: B([[186, 164], [214, 168], [242, 162]], 10) },
    { name: 'Mittleres Außenband (zum Fersenbein)', gewebe: 'band', tiefer: 'band_abschnitte', d: B([[176, 176], [172, 204], [162, 230]], 10) },
    { name: 'Hinteres Außenband', gewebe: 'band', tiefer: 'band_abschnitte', d: B([[160, 166], [144, 176], [126, 190]], 9) },
    { name: 'Wadenbeinsehnen hinter dem Außenknöchel', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B([[146, 50], [144, 150], [172, 204], [250, 244], [326, 262]], 9) },
    { name: 'Sehnenplatte der Fußsohle (Ansatz an der Ferse)', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B([[100, 300], [250, 306], [410, 292]], [15, 10, 10]) },
  ],
  texte: [{ x: 50, y: 372, t: 'Ferse' }, { x: 450, y: 372, t: 'Zehen' }],
};

export { fuss, grosszehe, zehe, vorfuss_tief, sprunggelenk_tief };
