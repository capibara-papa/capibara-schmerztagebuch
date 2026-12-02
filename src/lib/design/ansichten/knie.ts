// ansichten/knie.ts – Knie: Außenansicht (vorn/hinten), Kniescheibe, Knie in der Tiefe und Menisken.
// Gezeichnet ist die RECHTE Körperseite; für links wird gespiegelt. Reine Ortsangaben, keine Diagnosen.
// (Aufgeteilt aus anatomie.ts und orthopaedie.ts, Inhalt unverändert.)

import { E, G, W, L, V, S, B, Ring, type P } from '../form';
import type { Ansicht, Gewebe } from '../typen';

// =====================================================================
// KNIE – vorn und hinten nebeneinander (rechtes Knie, vom Oberschenkel bis zur Wade)
// =====================================================================
// Vorn: Außenseite links, Innenseite rechts (mit dem typischen Muskelwulst innen über dem Knie)
const KNIE_V: P[] = [[92, -20], [150, -22], [208, -20], [212, 40], [218, 78], [222, 108], [218, 138], [212, 164], [210, 190], [214, 220], [214, 258], [208, 300],
  [154, 303], [100, 300], [94, 258], [92, 220], [94, 192], [90, 166], [86, 138], [84, 100], [86, 56], [88, 24]];
// Hinten: Innenseite links (Wadenmuskel innen etwas kräftiger)
const KNIE_H: P[] = [[92, -20], [150, -22], [208, -20], [212, 40], [214, 80], [214, 120], [212, 160], [214, 196], [216, 236], [210, 300],
  [150, 303], [92, 300], [84, 240], [84, 198], [88, 160], [86, 120], [86, 80], [88, 40]];
const knie: Ansicht = {
  titel: 'Knie', box: [0, 0, 620, 320],
  umriss: [G(KNIE_V), G(V(KNIE_H, 320))],
  linien: [
    L([[196, 58], [214, 100], [194, 122]]),                 // Muskelwulst innen über dem Knie
    L([[118, 92], [150, 100], [182, 92]]),                  // Ansatz der Oberschenkelsehne
    L([[150, 236], [149, 270], [147, 300]]),                // Schienbeinkante
    L(V([[104, 160], [150, 172], [196, 160]], 320)),        // Kniekehlenfalte
    L(V([[118, 200], [134, 250], [150, 290]], 320)),        // Wadenmuskel innen
    L(V([[182, 200], [168, 250], [150, 290]], 320)),        // Wadenmuskel außen
  ],
  texte: [{ x: 150, y: 316, t: 'vorn' }, { x: 470, y: 316, t: 'hinten' }],
  zonen: [
    // vorn: Innenseite (medial) liegt beim rechten Knie rechts im Bild
    { name: 'Oberhalb der Kniescheibe', d: G([[118, 58], [150, 50], [182, 58], [178, 92], [150, 100], [122, 92]]) },
    { name: 'Kniescheibe', d: E(150, 130, 27, 31), tiefer: 'kniescheibe' },
    { name: 'Patellasehne', d: G([[138, 163], [162, 163], [161, 204], [139, 204]]) },
    { name: 'Schienbeinkopf vorn', d: E(150, 222, 17, 13) },
    { name: 'Gelenkspalt außen', d: G([[94, 168], [124, 165], [131, 178], [124, 191], [96, 190]]) },
    { name: 'Gelenkspalt innen', d: G([[176, 165], [208, 166], [210, 190], [176, 191], [169, 178]]) },
    { name: 'Außenband', d: G([[88, 112], [112, 112], [116, 160], [90, 160]]) },
    { name: 'Innenband', d: G([[188, 112], [214, 112], [212, 160], [186, 160]]) },
    { name: 'Wadenbeinköpfchen (außen)', d: E(110, 213, 12, 12) },
    { name: 'Pes anserinus (innen unten)', d: E(190, 216, 15, 12) },
    // hinten: beim rechten Knie liegt die Innenseite LINKS im Bild
    { name: 'Oberhalb der Kniekehle', d: G(V([[118, 70], [182, 70], [178, 112], [122, 112]], 320)) },
    { name: 'Kniekehle Mitte', d: E(470, 150, 26, 22) },
    { name: 'Kniekehle innen', d: G(V([[92, 118], [122, 118], [124, 184], [92, 186]], 320)) },
    { name: 'Kniekehle außen (Bizepssehne)', d: G(V([[178, 118], [208, 118], [208, 186], [176, 184]], 320)) },
    { name: 'Wade oben', d: G(V([[110, 200], [190, 200], [186, 262], [114, 262]], 320)) },
  ],
};

const kniescheibe: Ansicht = {
  titel: 'Kniescheibe', box: [0, 0, 300, 300],
  // Kniescheibe: oben breit, unten zur Spitze zulaufend
  umriss: [G([[150, 56], [198, 66], [224, 104], [226, 150], [206, 202], [174, 236], [150, 248], [126, 236], [94, 202], [74, 150], [76, 104], [102, 66]])],
  linien: [L([[112, 92], [150, 80], [188, 92]])],
  zonen: [
    { name: 'Oberer Rand', d: G([[92, 104], [150, 64], [208, 104], [150, 116]]) },
    { name: 'Unterer Rand (Spitze)', d: G([[108, 204], [150, 184], [192, 204], [150, 240]]) },
    { name: 'Außenrand', d: G([[82, 118], [108, 114], [116, 150], [106, 190], [88, 180], [78, 150]]) },
    { name: 'Innenrand', d: G(S([[82, 118], [108, 114], [116, 150], [106, 190], [88, 180], [78, 150]])) },
    { name: 'Mitte / hinter der Kniescheibe', d: E(150, 150, 30, 32) },
  ],
};

// =====================================================================
// KNIE – links mit Kniescheibe und Sehnen, rechts das Gelenk innen (rechtes Knie von vorn: außen ist links)
// =====================================================================
const KNIE_KNOCHEN = (dx: number): { d: string; gewebe: Gewebe }[] => [
  { d: W(V([[150, -20], [250, -20], [246, 80], [262, 130], [286, 170], [270, 204], [200, 196], [130, 204], [114, 170], [138, 130], [154, 80]], dx)), gewebe: 'knochen' }, // Oberschenkelknochen
  { d: W(V([[118, 226], [200, 220], [282, 226], [278, 262], [244, 330], [238, 440], [168, 440], [160, 330], [122, 262]], dx)), gewebe: 'knochen' },                      // Schienbein
  { d: B(V([[110, 290], [108, 350], [110, 440]], dx), 22), gewebe: 'knochen' },                                                                                           // Wadenbein
];
const knie_tief: Ansicht = {
  titel: 'Knie von vorn – Kniescheibe, Sehnen, Bänder, Menisken', box: [0, 0, 720, 430],
  umriss: [],
  bild: [...KNIE_KNOCHEN(0), ...KNIE_KNOCHEN(340)],
  zonen: [
    // ---- links: mit Kniescheibe und Sehnen ----
    { name: 'Sehnenplatte außen (Tractus)', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B([[98, 40], [94, 140], [104, 236]], 13) },
    { name: 'Außenband', gewebe: 'band', tiefer: 'band_abschnitte', d: B([[118, 160], [110, 220], [112, 278]], 11) },
    { name: 'Innenband', gewebe: 'band', tiefer: 'band_abschnitte', d: B([[284, 160], [290, 220], [276, 292]], [11, 13, 11]) },
    { name: 'Wadenbeinköpfchen', gewebe: 'knochen', d: E(110, 286, 17, 15) },
    { name: 'Quadrizepssehne (über der Kniescheibe)', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B([[200, 30], [200, 76], [200, 112]], [56, 44, 38]) },
    { name: 'Kniescheibe', gewebe: 'knochen', tiefer: 'kniescheibe', d: W([[200, 106], [228, 120], [234, 150], [220, 176], [200, 186], [180, 176], [166, 150], [172, 120]]) },
    { name: 'Schleimbeutel vor der Kniescheibe', gewebe: 'schleimbeutel', d: E(200, 146, 14, 18) },
    { name: 'Patellasehne', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B([[200, 188], [200, 232], [200, 268]], [30, 25, 23]) },
    { name: 'Schienbeinhöcker (Ansatz der Patellasehne)', gewebe: 'knochen', d: E(200, 284, 17, 14) },
    { name: 'Pes anserinus (Sehnenansatz innen unten)', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: E(258, 304, 15, 22) },
    // ---- rechts: Gelenk innen (ohne Kniescheibe) ----
    { name: 'Knorpel der Oberschenkelrolle außen', gewebe: 'knorpel', d: W(V([[120, 150], [160, 138], [194, 148], [194, 196], [166, 206], [134, 202], [116, 178]], 340)) },
    { name: 'Knorpel der Oberschenkelrolle innen', gewebe: 'knorpel', d: W(V([[206, 148], [240, 138], [280, 150], [284, 178], [266, 202], [234, 206], [206, 196]], 340)) },
    { name: 'Knorpel am Schienbeinkopf außen', gewebe: 'knorpel', d: W(V([[122, 230], [160, 226], [196, 230], [196, 248], [158, 252], [124, 248]], 340)) },
    { name: 'Knorpel am Schienbeinkopf innen', gewebe: 'knorpel', d: W(V([[204, 230], [240, 226], [278, 230], [276, 248], [242, 252], [204, 248]], 340)) },
    { name: 'Außenmeniskus', gewebe: 'gelenk', tiefer: 'meniskus', d: B(V([[118, 216], [158, 213], [194, 218]], 340), [17, 12, 7]) },
    { name: 'Innenmeniskus', gewebe: 'gelenk', tiefer: 'meniskus', d: B(V([[206, 218], [242, 213], [282, 216]], 340), [7, 12, 17]) },
    { name: 'Hinteres Kreuzband', gewebe: 'band', tiefer: 'band_abschnitte', d: B(V([[216, 158], [203, 190], [190, 224]], 340), 12) },
    { name: 'Vorderes Kreuzband', gewebe: 'band', tiefer: 'band_abschnitte', d: B(V([[186, 158], [199, 190], [212, 224]], 340), 12) },
  ],
  texte: [{ x: 200, y: 424, t: 'mit Kniescheibe und Sehnen' }, { x: 540, y: 424, t: 'Gelenk innen' }, { x: 40, y: 20, t: 'außen' }, { x: 320, y: 20, t: 'innen' }],
};

// =====================================================================
// MENISKEN – Blick von oben auf den Schienbeinkopf (rechtes Knie: vorn ist oben, außen links)
// =====================================================================
const meniskus: Ansicht = {
  titel: 'Menisken – Blick von oben', box: [0, 0, 420, 340],
  umriss: [],
  bild: [{ d: E(210, 172, 196, 140), gewebe: 'knochen' }],
  zonen: [
    { name: 'Knorpel unter dem Außenmeniskus', gewebe: 'knorpel', d: E(118, 172, 48, 54) },
    { name: 'Knorpel unter dem Innenmeniskus', gewebe: 'knorpel', d: E(304, 172, 52, 62) },
    { name: 'Außenmeniskus – Vorderhorn', gewebe: 'gelenk', d: Ring(118, 172, 50, 84, 300, 380, 1.12) },
    { name: 'Außenmeniskus – mittlerer Teil', gewebe: 'gelenk', d: Ring(118, 172, 50, 84, 240, 298, 1.12) },
    { name: 'Außenmeniskus – Hinterhorn', gewebe: 'gelenk', d: Ring(118, 172, 50, 84, 160, 238, 1.12) },
    { name: 'Innenmeniskus – Vorderhorn', gewebe: 'gelenk', d: Ring(304, 172, 54, 88, -30, 48, 1.18) },
    { name: 'Innenmeniskus – mittlerer Teil', gewebe: 'gelenk', d: Ring(304, 172, 54, 88, 50, 128, 1.18) },
    { name: 'Innenmeniskus – Hinterhorn', gewebe: 'gelenk', d: Ring(304, 172, 54, 88, 130, 210, 1.18) },
    { name: 'Ansatz des vorderen Kreuzbands', gewebe: 'band', tiefer: 'band_abschnitte', d: E(208, 138, 17, 22) },
    { name: 'Ansatz des hinteren Kreuzbands', gewebe: 'band', tiefer: 'band_abschnitte', d: E(214, 222, 17, 20) },
  ],
  texte: [{ x: 210, y: 16, t: 'vorn' }, { x: 210, y: 334, t: 'hinten' }, { x: 26, y: 330, t: 'außen' }, { x: 394, y: 330, t: 'innen' }],
};

export { knie, kniescheibe, knie_tief, meniskus };
