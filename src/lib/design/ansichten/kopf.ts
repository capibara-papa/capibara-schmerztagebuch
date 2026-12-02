// ansichten/kopf.ts – Kopf: Gesicht und Hinterkopf (außen), Kopf von der Seite, Hinterkopf von hinten, Kiefergelenk.
// Gezeichnet ist die RECHTE Körperseite; für links wird gespiegelt. Reine Ortsangaben, keine Diagnosen.
// (Aufgeteilt aus anatomie.ts und orthopaedie.ts, Inhalt unverändert.)

import { E, G, W, L, V, S, B, type P } from '../form';
import type { Ansicht } from '../typen';

// =====================================================================
// KOPF – Gesicht vorn und Hinterkopf
// =====================================================================
const GESICHT: P[] = [[130, 16], [170, 22], [198, 44], [212, 80], [214, 120], [210, 160], [204, 196], [192, 230], [170, 262], [146, 284], [130, 290],
  [114, 284], [90, 262], [68, 230], [56, 196], [50, 160], [46, 120], [48, 80], [62, 44], [90, 22]];
// Hinterkopf geht ohne Kinn direkt in den Nacken über
const HINTERKOPF: P[] = [[130, 16], [170, 22], [198, 44], [212, 80], [216, 120], [212, 160], [204, 196], [190, 224], [168, 246],
  [166, 284], [196, 308], [224, 336], [36, 336], [64, 308], [94, 284], [92, 246], [70, 224], [56, 196], [48, 160], [44, 120], [48, 80], [62, 44], [90, 22]];
/** Ohr (rechte Seite der Zeichnung = links im Bild); für die andere Seite gespiegelt */
const OHR: P[] = [[50, 122], [38, 118], [30, 128], [28, 150], [32, 172], [40, 186], [50, 184], [50, 150]];
const HALSANSATZ: P[] = [[98, 236], [162, 236], [166, 284], [196, 308], [224, 336], [36, 336], [64, 308], [94, 284]];
const kopf: Ansicht = {
  titel: 'Kopf und Gesicht', box: [0, 0, 540, 352],
  umriss: [G(HALSANSATZ), G(OHR), G(S(OHR, 130)), G(GESICHT),
    G(V(OHR, 270)), G(V(S(OHR, 130), 270)), G(V(HINTERKOPF, 270))],
  linien: [
    L([[84, 116], [102, 108], [120, 114]]), L([[140, 114], [158, 108], [176, 116]]),        // Augenbrauen
    'M88,134 Q104,124 120,134 Q104,142 88,134Z M140,134 Q156,124 172,134 Q156,142 140,134Z', // Augen
    L([[128, 142], [124, 172], [118, 184], [130, 190], [142, 184]]),                        // Nase
    'M108,226 Q130,218 152,226 Q130,240 108,226Z',                                         // Mund
    L([[40, 134], [36, 150], [42, 170]]), L(S([[40, 134], [36, 150], [42, 170]], 130)),     // Ohrmuschel
    L(V([[80, 214], [130, 230], [180, 214]], 270)),                                         // Haaransatz im Nacken
    L(V([[130, 232], [130, 330]], 270)),                                                     // Nackenrinne
  ],
  texte: [{ x: 130, y: 349, t: 'vorn' }, { x: 400, y: 349, t: 'hinten' }],
  zonen: [
    { name: 'Scheitel', d: G([[96, 28], [130, 20], [164, 28], [160, 50], [100, 50]]) },
    { name: 'Stirn', d: G([[70, 58], [130, 50], [190, 58], [188, 104], [72, 104]]) },
    { name: 'Schläfe rechts', d: G([[52, 104], [68, 100], [72, 150], [54, 150]]) },
    { name: 'Schläfe links', d: G([[192, 100], [208, 104], [206, 150], [188, 150]]) },
    { name: 'Augenbereich rechts', d: E(104, 132, 20, 14) },
    { name: 'Augenbereich links', d: E(156, 132, 20, 14) },
    { name: 'Nase / Nebenhöhlen', d: G([[120, 148], [140, 148], [146, 196], [114, 196]]) },
    { name: 'Wange rechts', d: E(88, 186, 20, 22) },
    { name: 'Wange links', d: E(172, 186, 20, 22) },
    { name: 'Ohr rechts', d: G(OHR) },
    { name: 'Ohr links', d: G(S(OHR, 130)) },
    { name: 'Kiefergelenk rechts', d: E(64, 176, 10, 12) },
    { name: 'Kiefergelenk links', d: E(196, 176, 10, 12) },
    { name: 'Mund / Zähne', d: E(130, 226, 26, 13) },
    { name: 'Unterkiefer / Kinn', d: G([[92, 246], [130, 244], [168, 246], [158, 272], [130, 286], [102, 272]]) },
    { name: 'Hinterkopf oben', d: G(V([[72, 50], [130, 26], [188, 50], [200, 130], [60, 130]], 270)) },
    { name: 'Hinterkopf unten', d: G(V([[60, 136], [200, 136], [190, 210], [70, 210]], 270)) },
    { name: 'Schädelbasis / Nackenansatz', d: G(V([[88, 216], [172, 216], [164, 262], [96, 262]], 270)) },
    // Ohren von hinten (links im Bild = linkes Ohr der Person)
    { name: 'Hinter dem Ohr links', d: G(V(OHR, 270)) },
    { name: 'Hinter dem Ohr rechts', d: G(V(S(OHR, 130), 270)) },
  ],
};

// =====================================================================
// KOPF VON DER SEITE – Kaumuskeln, Nervenaustritte, Nebenhöhlen (Gesicht links)
// =====================================================================
const kopf_tief: Ansicht = {
  titel: 'Kopf von der Seite – Muskeln, Nerven, Nebenhöhlen', box: [0, 0, 360, 400],
  umriss: [
    // Kopf im Profil, Gesicht nach links: Stirn, Nase, Mund, Kinn
    'M180,26 C246,28 290,74 298,132 C304,184 288,224 260,250 C238,270 212,282 198,292 L156,292 C152,268 146,252 136,242 C126,232 110,236 106,224 C102,212 110,202 108,192 C106,182 94,180 94,172 C94,160 76,158 70,150 C64,142 92,138 96,126 C98,100 104,70 124,50 C140,34 158,26 180,26 Z',
    'M158,292 C156,318 150,342 138,366 L252,366 C240,342 234,318 232,292 Z',
  ],
  linien: [
    L([[118, 124], [104, 132], [118, 140]]),           // Auge
    L([[98, 196], [116, 202], [136, 200]]),            // Mund
  ],
  zonen: [
    { name: 'Stirnbein', gewebe: 'knochen', d: W([[112, 70], [168, 46], [186, 56], [176, 108], [118, 118]]) },
    { name: 'Scheitelbein', gewebe: 'knochen', d: W([[194, 46], [258, 66], [286, 118], [236, 124], [188, 104]]) },
    { name: 'Hinterhauptbein', gewebe: 'knochen', d: W([[264, 136], [296, 166], [286, 214], [248, 234], [244, 178]]) },
    { name: 'Schädelnaht (Kranznaht)', gewebe: 'band', d: B([[184, 44], [178, 82], [182, 120]], 11) },
    { name: 'Schläfenmuskel', gewebe: 'muskel', d: W([[150, 108], [224, 110], [238, 152], [206, 176], [160, 166], [144, 134]]) },
    { name: 'Jochbein (Wangenknochen)', gewebe: 'knochen', d: B([[112, 160], [152, 152], [194, 156]], 22) },
    { name: 'Kiefergelenk', gewebe: 'gelenk', tiefer: 'kiefergelenk', d: E(228, 170, 19, 16) },
    { name: 'Unterkiefer', gewebe: 'knochen', d: B([[112, 230], [156, 252], [206, 256], [230, 228], [232, 190]], [20, 22, 22, 20, 18]) },
    { name: 'Kaumuskel (Masseter)', gewebe: 'muskel', d: W([[172, 186], [218, 184], [222, 230], [190, 246], [166, 228]]) },
    { name: 'Ohr', d: W([[238, 156], [262, 162], [264, 200], [244, 216], [234, 188]]) },
    { name: 'Stirnhöhle', d: W([[106, 96], [142, 90], [144, 116], [108, 120]]) },
    { name: 'Kieferhöhle', d: E(128, 176, 26, 22) },
    { name: 'Nervenaustritt über dem Auge (Stirnnerv)', gewebe: 'nerv', d: E(114, 114, 11, 9) },
    { name: 'Nervenaustritt unter dem Auge', gewebe: 'nerv', d: E(112, 158, 11, 9) },
    { name: 'Nervenaustritt am Kinn', gewebe: 'nerv', d: E(116, 228, 11, 9) },
    { name: 'Hinterhauptnerv (Occipitalis)', gewebe: 'nerv', d: B([[280, 212], [270, 246], [256, 282]], 11) },
    { name: 'Nackenansatz-Sehnen am Schädel', gewebe: 'sehne', tiefer: 'hals_tief', d: B([[212, 266], [244, 274], [276, 266]], 20) },
  ],
  texte: [{ x: 70, y: 392, t: 'Gesicht' }, { x: 300, y: 392, t: 'Hinterkopf' }],
};

// =====================================================================
// HINTERKOPF VON HINTEN – Nerven, Knochenpunkte, Muskelansätze (21.11.2026: eigene Ansicht,
// vorher führten „Hinterkopf unten“ und „Nackenansatz“ in dieselbe Halsansicht).
// Von hinten gesehen: linke Körperseite links im Bild.
// =====================================================================
const hinterkopf_tief: Ansicht = {
  titel: 'Hinterkopf von hinten – Nerven, Knochenpunkte, Muskelansätze', box: [0, 0, 300, 340],
  umriss: [
    'M150,20 C214,20 252,70 254,130 C256,176 242,212 216,236 L212,262 C232,272 262,282 280,300 L280,330 L20,330 L20,300 C38,282 68,272 88,262 L84,236 C58,212 44,176 46,130 C48,70 86,20 150,20 Z',
  ],
  linien: [L([[150, 40], [150, 96]])],
  zonen: [
    { name: 'Hinterhauptbein', gewebe: 'knochen', d: W([[92, 112], [150, 94], [208, 112], [214, 168], [150, 178], [86, 168]]) },
    { name: 'Hinterhaupthöcker (Mitte)', gewebe: 'knochen', d: E(150, 190, 16, 11) },
    { name: 'Warzenfortsatz links', gewebe: 'knochen', d: E(70, 204, 13, 19) },
    { name: 'Warzenfortsatz rechts', gewebe: 'knochen', d: E(230, 204, 13, 19) },
    { name: 'Nackenmuskel-Ansatz links', gewebe: 'muskel', d: W([[98, 206], [136, 204], [138, 246], [96, 244]]) },
    { name: 'Nackenmuskel-Ansatz rechts', gewebe: 'muskel', d: W([[164, 204], [202, 206], [204, 244], [162, 246]]) },
    { name: 'Großer Hinterhauptnerv links', gewebe: 'nerv', d: B([[124, 252], [120, 212], [110, 150]], 12) },
    { name: 'Großer Hinterhauptnerv rechts', gewebe: 'nerv', d: B([[176, 252], [180, 212], [190, 150]], 12) },
    { name: 'Kleiner Hinterhauptnerv links', gewebe: 'nerv', d: B([[94, 252], [84, 220], [80, 178]], 10) },
    { name: 'Kleiner Hinterhauptnerv rechts', gewebe: 'nerv', d: B([[206, 252], [216, 220], [220, 178]], 10) },
    { name: 'Obere Halswirbel (Kopfgelenke)', gewebe: 'gelenk', tiefer: 'hals_tief', d: W([[136, 256], [164, 256], [166, 300], [134, 300]]) },
  ],
  texte: [{ x: 40, y: 322, t: 'links' }, { x: 260, y: 322, t: 'rechts' }],
};

// =====================================================================
// KIEFERGELENK – von der Seite (rechte Kopfseite: Ohr links, Gesicht rechts)
// =====================================================================
const kiefergelenk: Ansicht = {
  titel: 'Kiefergelenk und Kaumuskeln – von der Seite', box: [0, 0, 400, 350],
  umriss: [],
  bild: [{ d: W([[40, 60], [200, 10], [350, 50], [400, 140], [330, 152], [250, 140], [150, 152], [60, 160]]), gewebe: 'knochen' }],
  zonen: [
    { name: 'Schläfenmuskel', gewebe: 'muskel', d: W([[110, 46], [200, 26], [290, 48], [300, 110], [230, 132], [130, 114]]) },
    { name: 'Jochbogen', gewebe: 'knochen', d: B([[156, 150], [236, 146], [324, 158]], 16) },
    { name: 'Ohr / Gehörgang (direkt hinter dem Gelenk)', gewebe: 'knorpel', d: E(60, 190, 16, 24) },
    { name: 'Gelenkkapsel hinten', gewebe: 'band', d: B([[88, 162], [82, 190], [98, 214]], 10) },
    { name: 'Gelenkpfanne am Schläfenbein', gewebe: 'knochen', d: B([[96, 160], [124, 150], [152, 160]], 13) },
    { name: 'Gelenkscheibe (Diskus)', gewebe: 'knorpel', d: B([[100, 174], [124, 166], [148, 174]], 9) },
    { name: 'Gelenkköpfchen des Unterkiefers', gewebe: 'knochen', d: E(124, 192, 20, 13) },
    { name: 'Unterkieferast', gewebe: 'knochen', d: W([[106, 206], [146, 206], [156, 290], [112, 296]]) },
    { name: 'Kieferwinkel', gewebe: 'knochen', d: E(130, 306, 23, 18) },
    { name: 'Unterkieferkörper', gewebe: 'knochen', d: B([[154, 312], [262, 306], [344, 280]], [30, 30, 34]) },
    { name: 'Kaumuskel (Masseter)', gewebe: 'muskel', d: W([[152, 166], [232, 164], [228, 250], [198, 300], [152, 296]]) },
  ],
  texte: [{ x: 50, y: 344, t: 'Ohr' }, { x: 350, y: 344, t: 'Gesicht' }],
};

export { kopf, kopf_tief, hinterkopf_tief, kiefergelenk };
