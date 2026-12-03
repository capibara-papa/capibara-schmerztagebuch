// ansichten/rumpf.ts – Rumpf vorn: Brust und Bauch (außen), Brustkorb, Brust, Bauchwand, Leiste/Becken in der Tiefe.
// Gezeichnet ist die RECHTE Körperseite; für links wird gespiegelt. Reine Ortsangaben, keine Diagnosen.
// (Aufgeteilt aus anatomie.ts und orthopaedie.ts, Inhalt unverändert.)

import { E, R, G, W, L, S, B, Ring, type P } from '../form';
import type { Ansicht } from '../typen';

// =====================================================================
// RUMPF VORN – Brust, Bauch, Leiste (Arme abgeschnitten)
// =====================================================================
const RUMPF: P[] = [[124, 0], [176, 0], [180, 12], [214, 22], [252, 30], [276, 48], [282, 76], [262, 108], [256, 160], [248, 210], [246, 240],
  [252, 290], [260, 340], [258, 380], [240, 428], [160, 428], [150, 416], [140, 428], [60, 428], [42, 380], [40, 340], [48, 290],
  [54, 240], [52, 210], [44, 160], [38, 108], [18, 76], [24, 48], [48, 30], [86, 22], [120, 12]];
const rumpf: Ansicht = {
  titel: 'Brust und Bauch', box: [0, 0, 300, 430],
  umriss: [G(RUMPF)],
  linien: [
    L([[128, 24], [90, 32], [52, 34]]), L(S([[128, 24], [90, 32], [52, 34]])),       // Schlüsselbeine
    L([[64, 128], [100, 146], [138, 136]]), L(S([[64, 128], [100, 146], [138, 136]])), // unterer Brustmuskelrand
    L([[150, 160], [150, 230]]),                                                       // Bauchmitte
    E(150, 250, 4),                                                                    // Nabel
    L([[70, 326], [110, 360], [140, 404]]), L(S([[70, 326], [110, 360], [140, 404]])), // Leistenbeuge
  ],
  zonen: [
    { name: 'Brustbein', d: R(138, 34, 24, 118, 10) },
    { name: 'Brust rechts', d: G([[60, 44], [134, 36], [134, 134], [72, 140], [50, 100]]) },
    { name: 'Brust links', d: G(S([[60, 44], [134, 36], [134, 134], [72, 140], [50, 100]])) },
    { name: 'Rippenbogen rechts', d: G([[56, 146], [134, 156], [104, 196], [62, 196]]) },
    { name: 'Rippenbogen links', d: G(S([[56, 146], [134, 156], [104, 196], [62, 196]])) },
    { name: 'Oberbauch Mitte (Magengrube)', d: G([[140, 160], [160, 160], [180, 210], [120, 210]]) },
    { name: 'Oberbauch rechts', d: G([[68, 202], [116, 202], [122, 236], [66, 238]]) },
    { name: 'Oberbauch links', d: G(S([[68, 202], [116, 202], [122, 236], [66, 238]])) },
    { name: 'Nabelregion', d: E(150, 250, 26, 22) },
    { name: 'Flanke rechts', d: G([[54, 214], [66, 212], [62, 300], [50, 300]]) },
    { name: 'Flanke links', d: G(S([[54, 214], [66, 212], [62, 300], [50, 300]])) },
    { name: 'Unterbauch rechts', d: G([[66, 256], [122, 270], [118, 318], [66, 318]]) },
    { name: 'Unterbauch links', d: G(S([[66, 256], [122, 270], [118, 318], [66, 318]])) },
    { name: 'Unterbauch Mitte', d: G([[126, 276], [174, 276], [172, 324], [128, 324]]) },
    { name: 'Leiste rechts', d: G([[56, 330], [118, 334], [126, 376], [96, 380]]) },
    { name: 'Leiste links', d: G(S([[56, 330], [118, 334], [126, 376], [96, 380]])) },
    { name: 'Schambein', d: E(150, 344, 24, 12) },
    // Genitalbereich je Figur (Wunsch 18.11.2026: „der Penis ist nicht zu finden“). Vorn: rechte Körperseite links im Bild.
    { name: 'Genitalbereich', d: G([[130, 362], [170, 362], [164, 410], [136, 410]]), nur: ['divers'] },
    { name: 'Penis', d: G([[141, 360], [159, 360], [158, 396], [142, 396]]), nur: ['mann'] },
    { name: 'Hoden rechts', d: E(140, 403, 9, 8), nur: ['mann'] },
    { name: 'Hoden links', d: E(160, 403, 9, 8), nur: ['mann'] },
    { name: 'Vulva / Schamlippen', d: G([[134, 362], [166, 362], [160, 410], [140, 410]]), nur: ['frau'] },
  ],
};

// =====================================================================
// BRUSTKORB VON VORN – Rippen, Rippenknorpel, Brustbein (rechte Hälfte,
// Körpermitte rechts im Bild; die Rippen laufen von der Wirbelsäule links
// schräg nach unten zum Brustbein)
// =====================================================================
/** Eine Rippe: Bogen von der Seite (links) schraeg nach unten zum Brustbein (rechts) */
const rippe = (x0: number, y0: number, y1: number) => B([[x0, y0], [x0 + 54, y0 + 10], [x0 + 120, y0 + 24], [238, y1 - 10], [296, y1]], 13);
/** Rippenknorpel: kurzes Stueck vom Rippenende zum Brustbein */
const knorpelstueck = (y: number) => B([[298, y], [316, y + 3], [330, y + 6]], 11);

const brustkorb_tief: Ansicht = {
  titel: 'Brustkorb von vorn – Rippen, Knorpel, Brustbein', box: [0, 0, 400, 440],
  // Umriss einer Brustkorbhaelfte: Koerpermitte als gerade Kante rechts
  umriss: ['M358,38 L358,398 C300,428 234,426 180,402 C116,374 66,316 42,240 C22,170 28,102 60,56 L358,38 Z'],
  zonen: [
    // Muskeln zuerst: sie liegen zwar oben drauf, sollen die Rippen aber nicht verdecken
    { name: 'Großer Brustmuskel (darüber)', gewebe: 'muskel', d: W([[72, 78], [170, 66], [262, 78], [276, 142], [230, 196], [140, 202], [78, 166]]) },
    { name: 'Zwischenrippenmuskeln', gewebe: 'muskel',
      d: [100, 136, 172, 208, 244].map((y) => B([[96, y], [170, y + 16], [250, y + 24]], 9)).join(' ') },
    { name: 'Schlüsselbein', gewebe: 'knochen', tiefer: 'schluesselbein', d: B([[76, 72], [160, 58], [250, 60], [326, 66]], [17, 16, 16, 20]) },
    { name: 'Brustbein-Schlüsselbein-Gelenk', gewebe: 'gelenk', d: E(336, 64, 13, 15) },
    { name: 'Brustbein – Handgriff (oben)', gewebe: 'knochen', d: W([[318, 76], [356, 74], [356, 124], [320, 126]]) },
    { name: 'Brustbein – Körper (Mitte)', gewebe: 'knochen', d: W([[322, 132], [356, 130], [354, 300], [324, 302]]) },
    { name: 'Schwertfortsatz (unteres Ende)', gewebe: 'knochen', d: W([[328, 308], [352, 306], [346, 346], [330, 346]]) },
    { name: '1. Rippe', gewebe: 'knochen', d: rippe(78, 84, 92) },
    { name: '2. Rippe', gewebe: 'knochen', d: rippe(68, 120, 132) },
    { name: '3. Rippe', gewebe: 'knochen', d: rippe(60, 156, 172) },
    { name: '4. Rippe', gewebe: 'knochen', d: rippe(54, 192, 212) },
    { name: '5. Rippe', gewebe: 'knochen', d: rippe(52, 228, 252) },
    { name: '6. Rippe', gewebe: 'knochen', d: rippe(56, 264, 292) },
    { name: '7. Rippe', gewebe: 'knochen', d: rippe(66, 300, 330) },
    { name: 'Rippenbogen (8. bis 10. Rippe)', gewebe: 'knochen', d: B([[84, 334], [146, 364], [214, 384], [282, 372], [322, 350]], [22, 24, 22, 18, 14]) },
    { name: 'Rippenknorpel am Brustbein', gewebe: 'knorpel',
      d: [92, 132, 172, 212, 252, 292, 330].map((y) => knorpelstueck(y)).join(' ') },
    { name: 'Zwerchfell-Ansatz am Rippenbogen', gewebe: 'muskel', d: B([[92, 350], [172, 382], [258, 392], [326, 364]], 15) },
  ],
  texte: [{ x: 56, y: 436, t: 'seitlich' }, { x: 332, y: 436, t: 'Körpermitte' }],
};

// =====================================================================
// BRUST (BRUSTDRÜSE) – von vorn, Vierteleinteilung wie beim Arzt
// Achsel links im Bild, Körpermitte rechts
// =====================================================================
const V4 = (a1: number, a2: number) => {
  const p = (a: number): P => [150 + 104 * Math.cos((a * Math.PI) / 180), 176 + 112 * Math.sin((a * Math.PI) / 180)];
  const [x1, y1] = p(a1), [x2, y2] = p(a2);
  return `M150,176 L${x1.toFixed(1)},${y1.toFixed(1)} A104,112 0 0 1 ${x2.toFixed(1)},${y2.toFixed(1)} Z`;
};
const brust_tief: Ansicht = {
  titel: 'Brust – Viertel, Warzenhof, Achselausläufer', box: [0, 0, 300, 360],
  umriss: [E(150, 176, 108, 116), W([[100, 112], [60, 62], [82, 28], [120, 52], [112, 106]])],
  zonen: [
    { name: 'Oberes äußeres Viertel (zur Achsel)', gewebe: 'muskel', d: V4(180, 270) },
    { name: 'Oberes inneres Viertel (zur Körpermitte)', gewebe: 'muskel', d: V4(270, 360) },
    { name: 'Unteres äußeres Viertel', gewebe: 'muskel', d: V4(90, 180) },
    { name: 'Unteres inneres Viertel', gewebe: 'muskel', d: V4(0, 90) },
    { name: 'Achselausläufer (Ausläufer zur Achsel)', gewebe: 'muskel', d: W([[94, 104], [62, 66], [82, 38], [114, 58], [106, 98]]) },
    { name: 'Lymphknoten in der Achsel', gewebe: 'gelenk', d: E(84, 56, 16, 13) },
    { name: 'Unterbrustfalte', gewebe: 'band', d: Ring(150, 176, 84, 104, 112, 248, 1.08) },
    { name: 'Warzenhof', gewebe: 'knorpel', d: E(150, 176, 35) },
    { name: 'Brustwarze', gewebe: 'nerv', d: E(150, 176, 13) },
  ],
  texte: [{ x: 50, y: 348, t: 'Achsel' }, { x: 252, y: 348, t: 'Körpermitte' }],
};

// =====================================================================
// BAUCHWAND VON VORN – Muskeln und Schwachstellen (beide Seiten)
// =====================================================================
const bauchwand_tief: Ansicht = {
  titel: 'Bauchwand von vorn – Muskeln, Nabel, Leistenkanal', box: [0, 0, 340, 440],
  umriss: [W([[170, 14], [252, 26], [300, 72], [314, 170], [308, 268], [288, 352], [244, 410], [170, 426], [96, 410], [52, 352], [32, 268], [26, 170], [40, 72], [88, 26]])],
  linien: [
    L([[108, 104], [134, 110], [160, 108]]), L([[180, 108], [206, 110], [232, 104]]),   // Zwischensehnen
    L([[108, 164], [134, 170], [160, 168]]), L([[180, 168], [206, 170], [232, 164]]),
    L([[108, 228], [134, 234], [160, 232]]), L([[180, 232], [206, 234], [232, 228]]),
  ],
  zonen: [
    { name: 'Gerader Bauchmuskel rechts', gewebe: 'muskel', d: W([[112, 40], [162, 44], [162, 200], [160, 350], [110, 346], [106, 200]]) },
    { name: 'Gerader Bauchmuskel links', gewebe: 'muskel', d: W([[178, 44], [228, 40], [234, 200], [230, 346], [180, 350], [178, 200]]) },
    { name: 'Mittellinie (Linea alba)', gewebe: 'sehne', d: B([[170, 36], [170, 180], [170, 356]], 15) },
    { name: 'Schräge Bauchmuskeln rechts (Flanke)', gewebe: 'muskel', d: W([[100, 56], [60, 110], [44, 200], [52, 300], [86, 356], [102, 320], [96, 200], [100, 110]]) },
    { name: 'Schräge Bauchmuskeln links (Flanke)', gewebe: 'muskel', d: W([[240, 56], [280, 110], [296, 200], [288, 300], [254, 356], [238, 320], [244, 200], [240, 110]]) },
    { name: 'Leistenband rechts', gewebe: 'band', d: B([[80, 330], [120, 366], [164, 386]], 14) },
    { name: 'Leistenband links', gewebe: 'band', d: B([[260, 330], [220, 366], [176, 386]], 14) },
    { name: 'Leistenkanal rechts (Bruchpforte)', gewebe: 'gelenk', tiefer: 'leiste_tief', d: E(120, 358, 24, 14) },
    { name: 'Leistenkanal links (Bruchpforte)', gewebe: 'gelenk', tiefer: 'leiste_tief', d: E(220, 358, 24, 14) },
    { name: 'Rippenbogen rechts (oberer Rand)', gewebe: 'knochen', d: B([[58, 86], [104, 58], [152, 44]], 13) },
    { name: 'Rippenbogen links (oberer Rand)', gewebe: 'knochen', d: B([[282, 86], [236, 58], [188, 44]], 13) },
    { name: 'Schambein / Schambeinfuge', gewebe: 'knochen', d: W([[142, 378], [198, 378], [200, 402], [140, 402]]) },
    { name: 'Nabel (Nabelring)', gewebe: 'band', d: E(170, 196, 23, 23) },
  ],
  texte: [{ x: 50, y: 434, t: 'rechts (Person)' }, { x: 290, y: 434, t: 'links (Person)' }],
};

// =====================================================================
// LEISTE, SCHAMBEIN UND BECKENBODEN – von vorn-unten
// =====================================================================
const leiste_tief: Ansicht = {
  titel: 'Leiste, Schambein und Beckenboden', box: [0, 0, 380, 400],
  umriss: [W([[190, 18], [288, 36], [344, 96], [356, 180], [330, 268], [276, 338], [190, 374], [104, 338], [50, 268], [24, 180], [36, 96], [92, 36]])],
  zonen: [
    { name: 'Darmbeinschaufel rechts', gewebe: 'knochen', d: W([[60, 60], [128, 40], [170, 74], [150, 126], [88, 134], [52, 104]]) },
    { name: 'Darmbeinschaufel links', gewebe: 'knochen', d: W([[320, 60], [252, 40], [210, 74], [230, 126], [292, 134], [328, 104]]) },
    { name: 'Leistenband rechts', gewebe: 'band', d: B([[72, 120], [124, 164], [168, 196]], 16) },
    { name: 'Leistenband links', gewebe: 'band', d: B([[308, 120], [256, 164], [212, 196]], 16) },
    { name: 'Leistenkanal rechts (Bruchpforte)', gewebe: 'gelenk', d: E(124, 160, 26, 15) },
    { name: 'Leistenkanal links (Bruchpforte)', gewebe: 'gelenk', d: E(256, 160, 26, 15) },
    { name: 'Schambeinast rechts', gewebe: 'knochen', d: B([[112, 196], [146, 212], [176, 220]], [30, 26, 22]) },
    { name: 'Schambeinast links', gewebe: 'knochen', d: B([[268, 196], [234, 212], [204, 220]], [30, 26, 22]) },
    { name: 'Schambeinfuge (Symphyse)', gewebe: 'knorpel', d: W([[176, 204], [204, 204], [204, 242], [176, 242]]) },
    { name: 'Adduktoren-Ansatz rechts', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B([[160, 240], [144, 282], [126, 328]], [28, 22, 18]) },
    { name: 'Adduktoren-Ansatz links', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B([[220, 240], [236, 282], [254, 328]], [28, 22, 18]) },
    { name: 'Beckenboden-Muskulatur', gewebe: 'muskel', d: W([[146, 256], [234, 256], [254, 300], [226, 336], [190, 344], [154, 336], [126, 300]]) },
    { name: 'Sitzbeinhöcker rechts', gewebe: 'knochen', d: E(122, 288, 25, 19) },
    { name: 'Sitzbeinhöcker links', gewebe: 'knochen', d: E(258, 288, 25, 19) },
    { name: 'Damm (zwischen Schambein und Steißbein)', gewebe: 'muskel', d: B([[190, 266], [190, 304], [190, 342]], 26) },
    { name: 'Schamnerv (Pudendusnerv) rechts', gewebe: 'nerv', d: B([[118, 300], [148, 324], [180, 338]], 9) },
    { name: 'Schamnerv (Pudendusnerv) links', gewebe: 'nerv', d: B([[262, 300], [232, 324], [200, 338]], 9) },
    { name: 'Steißbeinspitze', gewebe: 'knochen', d: E(190, 352, 16, 13) },
  ],
  texte: [{ x: 46, y: 394, t: 'rechts (Person)' }, { x: 330, y: 394, t: 'links (Person)' }],
};

export { rumpf, brustkorb_tief, brust_tief, bauchwand_tief, leiste_tief };
