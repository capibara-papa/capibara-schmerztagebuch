// ansichten/unterschenkel.ts – Unterschenkel: Außenansicht (vorn/hinten) und Unterschenkel in der Tiefe.
// Gezeichnet ist die RECHTE Körperseite; für links wird gespiegelt. Reine Ortsangaben, keine Diagnosen.
// (Aufgeteilt aus anatomie.ts und orthopaedie.ts, Inhalt unverändert.)

import { E, G, W, L, V, B, type P } from '../form';
import type { Ansicht } from '../typen';

// =====================================================================
// UNTERSCHENKEL – vorn und hinten (rechtes Bein, unter dem Knie bis zu den Knöcheln)
// =====================================================================
// Vorn: Außenseite links; unten die beiden Knöchel
const USCH_V: P[] = [[98, -20], [150, -22], [204, -20], [210, 40], [212, 80], [206, 130], [196, 180], [186, 230], [184, 262], [190, 284], [184, 300],
  [118, 300], [110, 286], [114, 262], [112, 230], [104, 180], [96, 130], [90, 80], [92, 40]];
// Hinten: Innenseite links, kräftige Wade oben, unten Achillessehne und Ferse
const USCH_H: P[] = [[96, -20], [150, -22], [204, -20], [212, 40], [216, 80], [210, 130], [194, 180], [180, 230], [176, 262], [180, 286], [186, 300],
  [114, 300], [120, 286], [124, 262], [120, 230], [106, 180], [88, 130], [82, 80], [88, 40]];
const unterschenkel: Ansicht = {
  titel: 'Unterschenkel', box: [0, 0, 620, 320],
  umriss: [G(USCH_V), G(V(USCH_H, 320))],
  linien: [
    L([[150, 10], [152, 150], [148, 280]]),                     // Schienbeinkante
    L(V([[104, 40], [134, 120], [150, 190]], 320)),             // Wadenmuskel innen
    L(V([[198, 40], [168, 120], [150, 190]], 320)),             // Wadenmuskel außen
  ],
  texte: [{ x: 150, y: 316, t: 'vorn' }, { x: 470, y: 316, t: 'hinten' }],
  zonen: [
    { name: 'Schienbein vorn', d: G([[140, 10], [164, 10], [162, 290], [142, 290]]) },
    { name: 'Schienbeinkante innen', d: G([[166, 10], [202, 20], [186, 280], [166, 288]]) },
    { name: 'Außenseite (Wadenbein)', d: G([[98, 20], [136, 10], [138, 288], [116, 280]]) },
    { name: 'Wade innen', d: G(V([[92, 24], [148, 12], [146, 190], [108, 190]], 320)) },
    { name: 'Wade außen', d: G(V([[152, 12], [206, 24], [194, 190], [154, 190]], 320)) },
    { name: 'Wade unten', d: G(V([[112, 196], [188, 196], [178, 236], [122, 236]], 320)) },
    { name: 'Achillessehne', d: G(V([[134, 240], [166, 240], [164, 296], [136, 296]], 320)) },
  ],
};

// =====================================================================
// UNTERSCHENKEL – rechtes Bein, vorn links im Bild, hinten rechts
// =====================================================================
const unterschenkel_tief: Ansicht = {
  titel: 'Unterschenkel – Knochen, Muskeln, Sehnen', box: [0, 0, 420, 420],
  umriss: [
    'M54,16 C96,8 140,10 170,22 C182,70 180,140 172,210 C164,276 158,336 162,392 L62,392 C66,336 60,276 52,210 C44,140 42,70 54,16 Z',
    'M250,16 C292,8 336,10 366,22 C378,70 376,140 368,210 C360,276 354,336 358,392 L258,392 C262,336 256,276 248,210 C240,140 238,70 250,16 Z',
  ],
  zonen: [
    { name: 'Schienbein (Tibia)', gewebe: 'knochen', d: B([[136, 34], [132, 140], [130, 250], [134, 352]], [48, 44, 40, 36]) },
    { name: 'Wadenbein (Fibula)', gewebe: 'knochen', d: B([[68, 54], [64, 148], [66, 248], [72, 348]], 16) },
    { name: 'Membran zwischen den Knochen', gewebe: 'band', d: B([[100, 66], [98, 152], [100, 250], [104, 340]], 9) },
    { name: 'Vorderer Schienbeinmuskel (Tibialis anterior)', gewebe: 'muskel', d: B([[110, 44], [104, 132], [108, 222], [118, 300]], [30, 32, 26, 18]) },
    { name: 'Wadenbeinmuskeln (Peroneus)', gewebe: 'muskel', d: B([[80, 66], [76, 152], [80, 242], [88, 312]], [22, 22, 20, 15]) },
    { name: 'Schienbeinkante (Knochenhaut)', gewebe: 'knochen', d: B([[152, 36], [148, 140], [146, 250], [150, 350]], 12) },
    { name: 'Wadenbeinnerv (Peroneus)', gewebe: 'nerv', d: B([[88, 36], [70, 58], [62, 98], [68, 146]], 10) },
    { name: 'Zwillingswadenmuskel innen (Gastrocnemius)', gewebe: 'muskel', d: W([[310, 28], [346, 44], [352, 130], [338, 206], [312, 220], [300, 140]]) },
    { name: 'Zwillingswadenmuskel außen (Gastrocnemius)', gewebe: 'muskel', d: W([[300, 28], [264, 44], [258, 130], [272, 206], [298, 220], [310, 140]]) },
    { name: 'Schollenmuskel (Soleus)', gewebe: 'muskel', d: W([[274, 200], [338, 200], [340, 268], [304, 284], [270, 268]]) },
    { name: 'Achillessehne', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B([[304, 288], [304, 330], [306, 372]], [34, 24, 22]) },
    { name: 'Fersenbein-Ansatz der Achillessehne', gewebe: 'knochen', d: W([[286, 374], [328, 374], [330, 392], [284, 392]]) },
    { name: 'Schleimbeutel an der Ferse', gewebe: 'schleimbeutel', d: E(306, 368, 17, 10) },
    { name: 'Kniekehle (Ursprung der Wadenmuskeln)', gewebe: 'sehne', d: B([[270, 26], [306, 20], [342, 26]], 18) },
  ],
  texte: [{ x: 110, y: 412, t: 'vorn' }, { x: 306, y: 412, t: 'hinten' }],
};

export { unterschenkel, unterschenkel_tief };
