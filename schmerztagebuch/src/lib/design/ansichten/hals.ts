// ansichten/hals.ts – Hals und Nacken: Außenansicht (vorn/hinten) und Hals von der Seite in der Tiefe.
// Gezeichnet ist die RECHTE Körperseite; für links wird gespiegelt. Reine Ortsangaben, keine Diagnosen.
// (Aufgeteilt aus anatomie.ts und orthopaedie.ts, Inhalt unverändert.)

import { E, R, G, W, L, V, S, B, type P } from '../form';
import type { Ansicht } from '../typen';

// =====================================================================
// HALS – vorn und Nacken hinten (Kinn oben, Schulteransatz unten)
// =====================================================================
const HALS_V: P[] = [[56, -20], [150, -22], [244, -20], [240, 30], [226, 52], [206, 68], [202, 110], [206, 166], [222, 196], [262, 220], [292, 246], [296, 296],
  [4, 296], [8, 246], [38, 220], [78, 196], [94, 166], [98, 110], [94, 68], [74, 52], [60, 30]];
const HALS_H: P[] = [[60, -20], [150, -22], [240, -20], [238, 30], [222, 56], [206, 76], [204, 120], [210, 168], [226, 198], [262, 220], [292, 246], [296, 296],
  [4, 296], [8, 246], [38, 220], [74, 198], [90, 168], [96, 120], [94, 76], [78, 56], [62, 30]];
const hals: Ansicht = {
  titel: 'Hals und Nacken', box: [0, 0, 620, 320],
  umriss: [G(HALS_V), G(V(HALS_H, 320))],
  linien: [
    L([[74, 52], [110, 82], [150, 90], [190, 82], [226, 52]]),           // Unterkieferrand und Kinn
    L([[104, 98], [124, 170], [140, 232]]), L(S([[104, 98], [124, 170], [140, 232]])), // seitliche Halsmuskeln
    L([[40, 240], [90, 228], [138, 238]]), L(S([[40, 240], [90, 228], [138, 238]])),   // Schlüsselbeine
    L(V([[86, 58], [150, 74], [214, 58]], 320)),                          // Haaransatz
    L(V([[150, 84], [150, 290]], 320)),                                   // Nackenrinne
  ],
  texte: [{ x: 150, y: 316, t: 'vorn' }, { x: 470, y: 316, t: 'hinten' }],
  zonen: [
    // vorn (rechte Halsseite = links im Bild)
    { name: 'Unter dem Kinn', d: G([[116, 94], [184, 94], [176, 124], [124, 124]]) },
    { name: 'Kehlkopf', d: E(150, 154, 15, 20) },
    { name: 'Halsseite rechts', d: G([[100, 106], [134, 128], [138, 212], [100, 180]]) },
    { name: 'Halsseite links', d: G(S([[100, 106], [134, 128], [138, 212], [100, 180]])) },
    { name: 'Drosselgrube (über dem Brustbein)', d: E(150, 216, 17, 13) },
    { name: 'Übergang Hals–Schulter rechts', d: G([[30, 232], [82, 206], [98, 190], [120, 234], [68, 238]]) },
    { name: 'Übergang Hals–Schulter links', d: G(S([[30, 232], [82, 206], [98, 190], [120, 234], [68, 238]])) },
    // hinten (linke Körperseite = links im Bild)
    { name: 'Nacken oben (Schädelansatz)', d: G(V([[100, 62], [200, 62], [196, 96], [104, 96]], 320)) },
    { name: 'Nacken links', d: G(V([[98, 102], [138, 102], [138, 204], [96, 178]], 320)) },
    { name: 'Nacken rechts', d: G(V(S([[98, 102], [138, 102], [138, 204], [96, 178]]), 320)) },
    { name: 'Halswirbelsäule', d: R(460, 100, 20, 124, 9), tiefer: 'hws' },
    { name: 'Übergang Nacken–Schulter links', d: G(V([[30, 232], [80, 206], [96, 190], [132, 234], [68, 240]], 320)) },
    { name: 'Übergang Nacken–Schulter rechts', d: G(V(S([[30, 232], [80, 206], [96, 190], [132, 234], [68, 240]]), 320)) },
  ],
};

// =====================================================================
// HALS UND NACKEN VON DER SEITE – rechte Seite; Kopf oben, Schulter unten rechts,
// Gesicht links im Bild, Nacken rechts
// =====================================================================
const hals_tief: Ansicht = {
  titel: 'Hals und Nacken – Muskeln, Wirbel, Nerven', box: [0, 0, 340, 500],
  umriss: [
    // Kopf im Profil (Gesicht links), damit sofort klar ist, was man sieht
    W([[170, 20], [226, 32], [254, 72], [252, 112], [230, 136], [186, 146], [140, 142], [112, 122], [100, 96], [106, 54], [134, 28]]),
    // Hals und Schultern
    'M128,134 C122,182 120,242 124,300 C128,350 122,392 106,420 C78,442 50,458 36,494 L312,494 C300,454 276,438 252,420 C234,400 230,360 234,310 C238,250 234,188 224,140 Z',
  ],
  zonen: [
    { name: 'Kapuzenmuskel oben (Trapezius)', gewebe: 'muskel', d: W([[224, 158], [248, 196], [252, 280], [244, 352], [252, 408], [214, 418], [210, 336], [208, 240]]) },
    { name: 'Kopfwender (Sternocleidomastoideus)', gewebe: 'muskel', d: B([[136, 168], [132, 248], [136, 330], [152, 412]], [30, 34, 36, 40]) },
    { name: 'Schulterblattheber (Levator scapulae)', gewebe: 'muskel', d: B([[214, 170], [224, 256], [238, 340], [254, 404]], [22, 22, 24, 26]) },
    { name: 'Tiefe Nackenmuskeln', gewebe: 'muskel', d: B([[204, 168], [208, 238], [214, 318], [224, 394]], 20) },
    { name: 'Nackenansatz-Sehnen am Schädel', gewebe: 'sehne', d: B([[170, 146], [206, 150], [240, 162]], 22) },
    { name: 'Schädelbasis (Hinterhauptbein)', gewebe: 'knochen', d: W([[136, 124], [208, 126], [246, 146], [226, 162], [160, 154], [130, 142]]) },
    { name: 'Nackenband', gewebe: 'band', d: B([[198, 160], [200, 248], [204, 336], [212, 414]], 11) },
    { name: 'Halswirbelkörper', gewebe: 'knochen', tiefer: 'wirbel_segment', d: B([[170, 174], [166, 248], [170, 324], [180, 398]], [40, 42, 44, 46]) },
    { name: 'Bandscheiben', gewebe: 'knorpel', tiefer: 'wirbel_segment',
      d: [202, 240, 278, 316, 354, 392].map((y) => E(171, y, 21, 7)).join(' ') },
    { name: 'Kleine Wirbelgelenke (Facetten)', gewebe: 'gelenk', tiefer: 'wirbel_segment',
      d: [210, 250, 290, 330, 370].map((y) => E(197, y, 11, 9)).join(' ') },
    { name: 'Dornfortsätze', gewebe: 'knochen',
      d: [214, 254, 294, 334, 374].map((y) => W([[208, y - 7], [228, y - 5], [230, y + 5], [208, y + 7]])).join(' ') },
    { name: 'Querfortsätze', gewebe: 'knochen',
      d: [210, 250, 290, 330].map((y) => W([[144, y - 6], [128, y - 4], [126, y + 4], [144, y + 6]])).join(' ') },
    { name: 'Nervenwurzeln (Armnerven)', gewebe: 'nerv', d: B([[154, 294], [140, 344], [124, 398], [112, 444]], [13, 12, 11, 10]) },
    { name: 'Kehlkopf', gewebe: 'knorpel', d: W([[88, 226], [116, 222], [120, 268], [92, 276]]) },
    { name: 'Erste Rippe', gewebe: 'knochen', d: B([[142, 428], [190, 436], [238, 438]], 15) },
  ],
  linien: [
    L([[112, 72], [98, 86], [110, 94]]),            // Nase
    L([[110, 104], [120, 118], [138, 122]]),        // Kinn
    L([[138, 62], [128, 70], [138, 76]]),           // Auge angedeutet
  ],
  texte: [{ x: 58, y: 490, t: 'vorn (Kehle)' }, { x: 288, y: 490, t: 'hinten (Nacken)' }],
};

export { hals, hals_tief };
