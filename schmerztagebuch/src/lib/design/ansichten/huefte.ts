// ansichten/huefte.ts – Hüfte und Becken: Außenansicht und Hüfte in der Tiefe.
// Gezeichnet ist die RECHTE Körperseite; für links wird gespiegelt. Reine Ortsangaben, keine Diagnosen.
// (Aufgeteilt aus anatomie.ts und orthopaedie.ts, Inhalt unverändert.)

import { E, G, W, L, B, Ring, type P } from '../form';
import type { Ansicht } from '../typen';

// =====================================================================
// HÜFTE UND BECKEN – rechte Hüfte von vorn (Taille oben, Oberschenkel unten)
// =====================================================================
// Rechte Beckenhälfte von vorn: Körpermitte am rechten Bildrand, unten das rechte Bein,
// rechts unten die Einbuchtung zum Schritt
const HUEFTE: P[] = [[46, -20], [176, -22], [300, -20], [300, 100], [300, 204], [262, 210], [238, 218], [226, 244], [218, 280], [214, 312],
  [154, 315], [96, 312], [84, 260], [68, 206], [46, 160], [32, 112], [36, 60]];
const huefte: Ansicht = {
  titel: 'Hüfte und Becken', box: [0, 0, 300, 320],
  umriss: [G(HUEFTE)],
  linien: [
    L([[42, 74], [100, 40], [180, 30], [250, 44]]),   // Beckenkamm
    L([[104, 84], [160, 126], [230, 206]]),           // Leistenbeuge
    L([[126, 214], [130, 262], [128, 308]]),          // Oberschenkelmuskel
  ],
  zonen: [
    { name: 'Beckenkamm', d: G([[58, 30], [150, 20], [242, 30], [240, 62], [150, 56], [60, 62]]) },
    { name: 'Hüfte außen (großer Rollhügel)', d: E(64, 140, 22, 34) },
    { name: 'Hüftgelenk vorn', d: E(120, 128, 30, 26) },
    { name: 'Leiste', d: G([[148, 94], [214, 112], [200, 150], [150, 140]]) },
    { name: 'Gesäß (hinten)', d: G([[160, 160], [236, 160], [228, 206], [164, 206]]) },
    { name: 'Oberschenkel vorn oben', d: G([[96, 170], [154, 174], [150, 300], [104, 300]]) },
    { name: 'Oberschenkel außen oben', d: G([[72, 182], [94, 178], [102, 300], [90, 300]]) },
    { name: 'Oberschenkel innen oben (Adduktoren)', d: G([[158, 218], [222, 216], [214, 300], [156, 300]]) },
  ],
};

// =====================================================================
// HÜFTE – von vorn (rechte Hüfte: außen ist links, Körpermitte rechts)
// =====================================================================
const huefte_tief: Ansicht = {
  titel: 'Hüfte von vorn – Becken, Hüftgelenk, Sehnen', box: [0, 0, 460, 440],
  umriss: [],
  zonen: [
    { name: 'Darmbeinschaufel (Beckenschaufel)', gewebe: 'knochen', d: W([[104, 44], [166, 16], [250, 10], [318, 30], [330, 92], [306, 136], [262, 158], [210, 140], [160, 122], [118, 94]]) },
    { name: 'Kreuzbein', gewebe: 'knochen', d: W([[340, 28], [400, 22], [470, 26], [470, 150], [410, 176], [356, 140]]) },
    { name: 'Iliosakralgelenk', gewebe: 'gelenk', tiefer: 'isg', d: B([[330, 34], [338, 92], [352, 142]], 11) },
    { name: 'Schambein', gewebe: 'knochen', d: B([[266, 226], [340, 240], [424, 244]], [42, 30, 26]) },
    { name: 'Schambeinfuge', gewebe: 'knorpel', d: E(438, 244, 11, 22) },
    { name: 'Sitzbein (Ursprung der hinteren Oberschenkelmuskeln)', gewebe: 'knochen', tiefer: 'sehne_abschnitte', d: W([[282, 270], [340, 268], [362, 304], [334, 336], [288, 316]]) },
    { name: 'Adduktoren-Ansatz am Schambein', gewebe: 'muskel', tiefer: 'sehne_abschnitte', d: B([[388, 262], [340, 340], [270, 440]], [22, 36, 50]) },
    { name: 'Oberschenkelschaft', gewebe: 'knochen', d: W([[86, 300], [152, 304], [154, 366], [152, 450], [94, 450], [92, 366]]) },
    { name: 'Schenkelhals (häufige Bruchstelle)', gewebe: 'knochen', d: B([[184, 232], [152, 258], [122, 286]], [44, 42, 48]) },
    { name: 'Großer Rollhügel', gewebe: 'knochen', d: W([[78, 238], [110, 226], [128, 250], [120, 292], [88, 298], [70, 270]]) },
    { name: 'Kleiner Rollhügel (Ansatz des Hüftbeugers)', gewebe: 'knochen', d: E(160, 320, 16, 14) },
    { name: 'Pfannendach (Knorpel der Hüftpfanne)', gewebe: 'knorpel', d: Ring(214, 200, 56, 74, -62, 78) },
    { name: 'Gelenklippe am Pfannenrand', gewebe: 'gelenk', d: Ring(214, 200, 56, 76, -96, -64) },
    { name: 'Hüftkopf', gewebe: 'knochen', d: E(214, 200, 54, 54) },
    { name: 'Gesäßmuskel-Sehnen am Rollhügel', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B([[140, 110], [108, 176], [94, 236]], [44, 28, 16]) },
    { name: 'Schleimbeutel am großen Rollhügel', gewebe: 'schleimbeutel', d: B([[64, 234], [56, 268], [66, 302]], 13) },
    { name: 'Hüftbeuger-Sehne (Iliopsoas)', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B([[268, 160], [240, 240], [176, 312]], [26, 18, 12]) },
    { name: 'Sehnenplatte außen (Tractus)', gewebe: 'sehne', d: B([[50, 310], [52, 370], [60, 450]], 12) },
  ],
  texte: [{ x: 40, y: 20, t: 'außen' }, { x: 420, y: 430, t: 'Körpermitte' }],
};

export { huefte, huefte_tief };
