// ansichten/schulter.ts – Schulter: Außenansicht, Tiefenansichten von vorn/hinten, Rotatorenmanschette, AC-Gelenk,
// Schlüsselbein, Oberarmkopf, Gelenkpfanne und lange Bizepssehne.
// Gezeichnet ist die RECHTE Körperseite; für links wird gespiegelt. Reine Ortsangaben, keine Diagnosen.
// (Aufgeteilt aus anatomie.ts und orthopaedie.ts, Inhalt unverändert.)

import { E, G, W, L, V, S, B, Ring, type P } from '../form';
import type { Ansicht, Gewebe } from '../typen';

// =====================================================================
// SCHULTER – vorn und hinten (rechte Schulter; Hals rechts im Bild, Arm links)
// =====================================================================
const SCHULTER_V: P[] = [[250, -20], [252, 20], [222, 34], [172, 52], [128, 66], [96, 78], [66, 94], [44, 120], [34, 156], [36, 200], [42, 240], [46, 268],
  [170, 270], [292, 268], [292, -20]];
const schulter: Ansicht = {
  titel: 'Schulter', box: [0, 0, 620, 290],
  umriss: [G(SCHULTER_V), G(V(S(SCHULTER_V), 320))],
  linien: [
    L([[104, 80], [170, 62], [250, 52]]),                       // Schlüsselbein
    L([[66, 96], [100, 130], [116, 196]]),                       // vorderer Rand des Deltamuskels
    L([[112, 268], [114, 228], [130, 202], [170, 196]]),          // Achselfalte und Brustmuskelrand
    L(V(S([[110, 92], [170, 80], [250, 70]]), 320)),             // Schulterblattgräte
    L(V(S([[236, 100], [256, 140], [232, 200]]), 320)),          // innerer Schulterblattrand
    L(V(S([[112, 268], [116, 226], [134, 204]]), 320)),          // hintere Achselfalte
  ],
  texte: [{ x: 150, y: 284, t: 'vorn' }, { x: 470, y: 284, t: 'hinten' }],
  zonen: [
    { name: 'Schulter-Nacken-Übergang', d: G([[214, 42], [252, 28], [284, 26], [284, 60], [232, 64]]) },
    { name: 'Schlüsselbein', d: G([[120, 72], [240, 50], [246, 64], [126, 88]]) },
    { name: 'Schultereckgelenk (AC-Gelenk)', d: E(100, 86, 15, 11) },
    { name: 'Schulterhöhe außen (Deltamuskel)', d: G([[44, 118], [84, 96], [100, 122], [78, 176], [42, 176]]) },
    { name: 'Schulter vorn', d: G([[104, 104], [150, 98], [150, 152], [112, 160]]) },
    { name: 'Bizepssehne / Oberarm vorn', d: E(96, 202, 15, 24) },
    { name: 'Achsel', d: E(132, 222, 13, 16) },
    { name: 'Brustmuskel oben', d: G([[160, 96], [262, 80], [266, 150], [170, 160]]) },
    // hinten (gespiegelt gezeichnet, Außenseite rechts im Bild)
    { name: 'Nacken-Schulter (oben hinten)', d: G(V(S([[214, 42], [252, 28], [284, 26], [284, 60], [232, 64]]), 320)) },
    { name: 'Schulter hinten', d: G(V(S([[46, 116], [96, 94], [118, 140], [86, 180], [46, 176]]), 320)) },
    { name: 'Schulterblatt oben', d: G(V(S([[150, 98], [240, 84], [236, 116], [150, 122]]), 320)) },
    { name: 'Schulterblatt innerer Rand', d: G(V(S([[236, 120], [262, 118], [258, 196], [230, 198]]), 320)) },
    { name: 'Schulterblatt Mitte und unten', d: G(V(S([[150, 128], [226, 122], [224, 192], [160, 200]]), 320)) },
  ],
};

// =====================================================================
// SCHULTER VON VORN – Knochen, Gelenke, Sehnen (rechte Schulter; Arm links im Bild, Hals rechts)
// =====================================================================
const schulter_vorn_tief: Ansicht = {
  titel: 'Schulter von vorn – Knochen, Gelenke, Sehnen', box: [0, 0, 420, 360],
  // Hautumriss als Orientierung
  umriss: [W([[300, -20], [294, 26], [258, 44], [196, 52], [136, 58], [92, 72], [58, 98], [38, 142], [34, 200], [38, 262], [44, 330], [46, 380],
    [154, 380], [152, 318], [160, 278], [176, 262], [182, 300], [184, 380], [440, 380], [440, -20]])],
  bild: [
    // Rippen angedeutet (nicht antippbar)
    { d: B([[306, 140], [340, 136], [380, 140], [430, 152]], 12), gewebe: 'knochen' },
    { d: B([[312, 182], [340, 178], [380, 180], [430, 192]], 12), gewebe: 'knochen' },
    { d: B([[312, 226], [340, 220], [380, 222], [430, 234]], 12), gewebe: 'knochen' },
    { d: B([[300, 270], [340, 262], [380, 264], [430, 276]], 12), gewebe: 'knochen' },
  ],
  zonen: [
    { name: 'Schulterblatt (von vorn)', gewebe: 'knochen', d: W([[178, 112], [226, 92], [296, 96], [316, 130], [304, 220], [280, 300], [256, 298], [214, 214], [180, 178]]) },
    { name: 'Brustmuskel-Ansatz am Oberarm', gewebe: 'muskel', d: W([[124, 236], [170, 222], [240, 196], [300, 190], [306, 236], [240, 252], [176, 266], [126, 262]]) },
    { name: 'Deltamuskel (Schulterkappe)', gewebe: 'muskel', d: W([[62, 96], [78, 84], [72, 132], [72, 196], [90, 262], [80, 268], [50, 206], [42, 146]]) },
    { name: 'Oberarmschaft', gewebe: 'knochen', d: W([[88, 176], [140, 178], [132, 250], [128, 380], [86, 380], [86, 250]]) },
    { name: 'Schlüsselbein', gewebe: 'knochen', tiefer: 'schluesselbein', d: B([[184, 72], [240, 64], [310, 78], [372, 92], [430, 96]], [18, 17, 16, 18, 22]) },
    { name: 'Schulterdach (Akromion)', gewebe: 'knochen', d: W([[78, 82], [108, 66], [150, 62], [174, 72], [166, 90], [134, 94], [96, 96]]) },
    { name: 'Schultereckgelenk (AC-Gelenk)', gewebe: 'gelenk', tiefer: 'ac_gelenk', d: E(179, 76, 7, 13) },
    { name: 'Schleimbeutel unter dem Schulterdach', gewebe: 'schleimbeutel', d: W([[84, 102], [118, 96], [156, 97], [166, 102], [152, 106], [118, 104], [88, 110]]) },
    { name: 'Oberarmkopf', gewebe: 'knochen', tiefer: 'oberarmkopf', d: E(118, 150, 40, 40) },
    { name: 'Gelenkspalt und Gelenkpfanne', gewebe: 'knorpel', tiefer: 'gelenkpfanne', d: E(168, 148, 9, 32) },
    { name: 'Rabenschnabelfortsatz', gewebe: 'knochen', d: W([[176, 114], [190, 100], [206, 98], [212, 108], [198, 120], [182, 126]]) },
    { name: 'Subscapularis-Sehne (vordere Manschette)', gewebe: 'sehne', tiefer: 'rotatoren', d: B([[112, 156], [140, 152], [176, 150], [206, 152]], [16, 18, 22, 26]) },
    { name: 'Supraspinatus-Sehne (obere Manschette)', gewebe: 'sehne', tiefer: 'rotatoren', d: B([[82, 128], [96, 114], [124, 108], [158, 110], [176, 114]], [11, 11, 11, 11, 11]) },
    { name: 'Lange Bizepssehne', gewebe: 'sehne', tiefer: 'bizepssehne', d: B([[166, 118], [140, 114], [116, 126], [108, 156], [106, 200], [106, 246]], 9) },
  ],
  texte: [{ x: 60, y: 352, t: 'außen' }, { x: 360, y: 352, t: 'Brustkorb' }],
};

// =====================================================================
// SCHULTER VON HINTEN – Schulterblatt und Muskeln (rechte Schulter; Wirbelsäule links, Arm rechts)
// =====================================================================
const schulter_hinten_tief: Ansicht = {
  titel: 'Schulter von hinten – Schulterblatt und Muskeln', box: [0, 0, 420, 360],
  umriss: [W([[120, -20], [126, 26], [162, 44], [224, 52], [284, 58], [328, 72], [362, 98], [382, 142], [386, 200], [382, 262], [376, 330], [374, 380],
    [266, 380], [268, 318], [260, 278], [244, 262], [238, 300], [236, 380], [-20, 380], [-20, -20]])],
  bild: [
    // Wirbelsäule angedeutet
    ...[40, 76, 112, 148, 184, 220, 256, 292, 328].map((y) => ({ d: E(34, y, 13, 14), gewebe: 'knochen' as Gewebe })),
    { d: W([[282, 182], [334, 180], [338, 250], [336, 380], [294, 380], [290, 250]]), gewebe: 'knochen' },
  ],
  zonen: [
    { name: 'Rautenmuskeln (zwischen Wirbelsäule und Schulterblatt)', gewebe: 'muskel', d: W([[52, 80], [132, 104], [136, 226], [52, 186]]) },
    { name: 'Trapezmuskel (oberer Rand)', gewebe: 'muskel', d: W([[52, 24], [130, 44], [226, 54], [286, 60], [282, 72], [150, 70], [52, 62]]) },
    { name: 'Schulterblatt (Fläche)', gewebe: 'knochen', d: W([[150, 74], [200, 80], [262, 110], [272, 150], [258, 184], [210, 250], [170, 304], [150, 290], [140, 180], [138, 100]]) },
    { name: 'Obergrätenmuskel (Supraspinatus)', gewebe: 'muskel', tiefer: 'rotatoren', d: W([[152, 80], [200, 84], [252, 92], [286, 104], [282, 114], [240, 106], [196, 108], [152, 116]]) },
    { name: 'Untergrätenmuskel (Infraspinatus)', gewebe: 'muskel', tiefer: 'rotatoren', d: W([[150, 134], [200, 126], [256, 122], [298, 134], [296, 148], [262, 164], [222, 196], [160, 204]]) },
    { name: 'Kleiner Rundmuskel (Teres minor)', gewebe: 'muskel', tiefer: 'rotatoren', d: B([[180, 222], [226, 204], [266, 176], [300, 160]], [22, 20, 16, 12]) },
    { name: 'Großer Rundmuskel (Teres major)', gewebe: 'muskel', d: B([[174, 276], [220, 256], [270, 244], [302, 240]], [34, 28, 20, 14]) },
    { name: 'Schulterblattgräte', gewebe: 'knochen', d: B([[144, 126], [196, 116], [250, 104], [292, 88]], [12, 12, 13, 14]) },
    { name: 'Schulterdach (Akromion) von hinten', gewebe: 'knochen', d: W([[282, 76], [312, 66], [340, 72], [348, 88], [326, 98], [292, 98]]) },
    { name: 'Oberer Schulterblattwinkel (Ansatz des Schulterblatthebers)', gewebe: 'knochen', d: E(148, 78, 13, 12) },
    { name: 'Innerer Schulterblattrand', gewebe: 'knochen', d: B([[138, 104], [138, 180], [146, 270]], 13) },
    { name: 'Unterer Schulterblattwinkel', gewebe: 'knochen', d: E(162, 296, 14, 13) },
    { name: 'Oberarmkopf von hinten', gewebe: 'knochen', tiefer: 'oberarmkopf', d: E(308, 148, 38, 38) },
    { name: 'Gelenkspalt hinten (hintere Kapsel)', gewebe: 'knorpel', tiefer: 'gelenkpfanne', d: E(266, 148, 8, 28) },
    { name: 'Trizeps-Ursprung (unter der Pfanne)', gewebe: 'sehne', d: B([[266, 184], [282, 216], [300, 262], [310, 310]], [10, 13, 18, 22]) },
    { name: 'Deltamuskel hinten', gewebe: 'muskel', d: W([[352, 96], [370, 124], [378, 190], [362, 262], [348, 256], [354, 190], [350, 130]]) },
  ],
  texte: [{ x: 34, y: 352, t: 'Wirbelsäule' }, { x: 356, y: 352, t: 'außen' }],
};

// =====================================================================
// ROTATORENMANSCHETTE – Blick von der Seite auf den Oberarmkopf (rechte Schulter: vorn ist rechts)
// =====================================================================
const rotatoren: Ansicht = {
  titel: 'Rotatorenmanschette – Blick von der Seite', box: [0, 0, 400, 360],
  umriss: [],
  bild: [
    { d: W([[168, 250], [232, 250], [226, 300], [224, 380], [176, 380], [174, 300]]), gewebe: 'knochen' }, // Oberarmschaft
    { d: E(200, 196, 66, 66), gewebe: 'knochen' },                                                           // Oberarmkopf
  ],
  zonen: [
    { name: 'Schulterdach (Akromion)', gewebe: 'knochen', d: B([[92, 112], [140, 78], [200, 64], [262, 78], [304, 108]], [20, 20, 20, 20, 18]) },
    { name: 'Schleimbeutel unter dem Schulterdach', gewebe: 'schleimbeutel', d: Ring(200, 196, 96, 106, -42, 44) },
    { name: 'Supraspinatus-Sehne (oben)', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: Ring(200, 196, 68, 94, -22, 30) },
    { name: 'Rotatorenintervall (Lücke vorn oben)', gewebe: 'band', d: Ring(200, 196, 68, 94, 32, 56) },
    { name: 'Subscapularis-Sehne (vorn)', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: Ring(200, 196, 68, 94, 58, 128) },
    { name: 'Infraspinatus-Sehne (hinten oben)', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: Ring(200, 196, 68, 94, -78, -24) },
    { name: 'Teres-minor-Sehne (hinten unten)', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: Ring(200, 196, 68, 94, -124, -80) },
    { name: 'Untere Kapseltasche', gewebe: 'band', d: Ring(200, 196, 68, 86, 130, 236) },
    { name: 'Rabenschnabelfortsatz', gewebe: 'knochen', d: E(322, 150, 24, 13) },
    { name: 'Knorpel des Oberarmkopfs', gewebe: 'knorpel', tiefer: 'oberarmkopf', d: E(200, 196, 44, 44) },
    { name: 'Lange Bizepssehne (läuft durch die Lücke)', gewebe: 'sehne', tiefer: 'bizepssehne', d: B([[248, 132], [262, 170], [254, 220], [234, 280], [220, 340]], 10) },
  ],
  texte: [{ x: 40, y: 352, t: 'hinten' }, { x: 362, y: 352, t: 'vorn' }, { x: 200, y: 24, t: 'oben' }],
};

// =====================================================================
// SCHULTERECKGELENK (AC-Gelenk) – von vorn (Schulterdach links, Schlüsselbein rechts)
// =====================================================================
const ac_gelenk: Ansicht = {
  titel: 'Schultereckgelenk (AC-Gelenk)', box: [0, 0, 420, 300],
  umriss: [],
  zonen: [
    { name: 'Schulterdach-Seite (Akromion)', gewebe: 'knochen', d: W([[-20, 70], [60, 58], [130, 62], [156, 84], [150, 112], [110, 122], [40, 124], [-20, 130]]) },
    { name: 'Äußeres Ende des Schlüsselbeins', gewebe: 'knochen', d: W([[194, 62], [260, 56], [340, 64], [440, 80], [440, 124], [340, 110], [260, 104], [196, 108], [186, 86]]) },
    { name: 'Rabenschnabelfortsatz', gewebe: 'knochen', d: W([[196, 262], [214, 232], [250, 222], [300, 226], [330, 250], [320, 300], [200, 300]]) },
    { name: 'Bänder zwischen Schlüsselbein und Rabenschnabelfortsatz', gewebe: 'band', d: W([[232, 108], [300, 110], [306, 170], [296, 226], [244, 224], [236, 170]]) },
    { name: 'Band zwischen Schulterdach und Rabenschnabelfortsatz', gewebe: 'band', d: B([[120, 122], [150, 170], [200, 240]], [18, 16, 16]) },
    { name: 'Gelenkspalt mit Knorpelscheibe', gewebe: 'knorpel', d: W([[160, 62], [182, 62], [184, 86], [180, 112], [160, 112], [164, 86]]) },
    { name: 'Gelenkkapsel oben', gewebe: 'band', d: B([[124, 52], [171, 44], [220, 50]], 13) },
    { name: 'Gelenkkapsel unten', gewebe: 'band', d: B([[136, 124], [171, 130], [208, 118]], 11) },
  ],
  texte: [{ x: 60, y: 30, t: 'Schulterdach' }, { x: 340, y: 30, t: 'Schlüsselbein' }],
};

// =====================================================================
// SCHLÜSSELBEIN – von vorn (Schulter links, Brustbein rechts)
// =====================================================================
const schluesselbein: Ansicht = {
  titel: 'Schlüsselbein', box: [0, 0, 460, 200],
  umriss: [],
  bild: [
    { d: W([[-20, 60], [30, 62], [44, 84], [36, 106], [-20, 110]]), gewebe: 'knochen' },             // Schulterdach
    { d: W([[420, 70], [470, 66], [470, 200], [430, 210], [414, 150], [410, 100]]), gewebe: 'knochen' }, // Brustbein
  ],
  zonen: [
    { name: 'Äußeres Drittel', gewebe: 'knochen', d: B([[60, 86], [100, 92], [160, 102]], [26, 24, 22]) },
    { name: 'Mittleres Drittel (häufige Bruchstelle)', gewebe: 'knochen', d: B([[160, 102], [215, 106], [275, 96]], [22, 21, 22]) },
    { name: 'Inneres Drittel', gewebe: 'knochen', d: B([[275, 96], [330, 88], [384, 94]], [22, 24, 28]) },
    { name: 'Gelenk zum Schulterdach (AC-Gelenk)', gewebe: 'gelenk', tiefer: 'ac_gelenk', d: E(50, 85, 10, 16) },
    { name: 'Gelenk zum Brustbein', gewebe: 'gelenk', d: E(400, 96, 12, 20) },
  ],
  texte: [{ x: 40, y: 190, t: 'Schulter' }, { x: 416, y: 190, t: 'Brustbein' }],
};

// =====================================================================
// OBERARMKOPF – von vorn (rechter Arm: außen links, Gelenkfläche zeigt nach rechts zur Pfanne)
// =====================================================================
const oberarmkopf: Ansicht = {
  titel: 'Oberarmkopf', box: [0, 0, 360, 380],
  umriss: [],
  bild: [{ d: W([[92, 60], [150, 30], [220, 34], [270, 80], [276, 150], [244, 210], [226, 280], [222, 400], [130, 400], [124, 290], [100, 210], [78, 140]]), gewebe: 'knochen' }],
  zonen: [
    { name: 'Gelenkfläche (Knorpel)', gewebe: 'knorpel', d: W([[176, 40], [226, 42], [266, 82], [272, 146], [246, 196], [212, 206], [226, 150], [220, 96]]) },
    { name: 'Großer Höcker (Ansatz der oberen und hinteren Manschette)', gewebe: 'knochen', tiefer: 'rotatoren', d: W([[94, 70], [132, 44], [150, 70], [140, 130], [112, 170], [86, 140]]) },
    { name: 'Bizepsrinne', gewebe: 'sehne', tiefer: 'bizepssehne', d: B([[162, 60], [156, 120], [156, 190], [160, 270]], 15) },
    { name: 'Kleiner Höcker (Ansatz der vorderen Manschette)', gewebe: 'knochen', tiefer: 'rotatoren', d: E(192, 138, 20, 34) },
    { name: 'Oberarmhals (häufige Bruchstelle)', gewebe: 'knochen', d: W([[104, 214], [150, 222], [200, 222], [242, 214], [232, 262], [176, 268], [120, 262]]) },
    { name: 'Oberarmschaft oben', gewebe: 'knochen', d: W([[124, 280], [176, 286], [228, 280], [224, 400], [130, 400]]) },
  ],
  texte: [{ x: 40, y: 366, t: 'außen' }, { x: 320, y: 366, t: 'innen' }],
};

// =====================================================================
// GELENKPFANNE – Blick von der Seite in die Pfanne (rechte Schulter: vorn ist rechts)
// =====================================================================
const gelenkpfanne: Ansicht = {
  titel: 'Gelenkpfanne, Gelenklippe und Kapsel', box: [0, 0, 380, 380],
  umriss: [],
  zonen: [
    { name: 'Kapsel hinten', gewebe: 'band', d: Ring(190, 195, 112, 140, -150, -30, 1.25) },
    { name: 'Kapsel vorn', gewebe: 'band', d: Ring(190, 195, 112, 140, 30, 150, 1.25) },
    { name: 'Kapsel unten (Kapseltasche)', gewebe: 'band', d: Ring(190, 195, 112, 140, 152, 208, 1.25) },
    { name: 'Kapsel oben', gewebe: 'band', d: Ring(190, 195, 112, 140, -28, 28, 1.25) },
    { name: 'Gelenklippe oben (Anker der Bizepssehne)', gewebe: 'knorpel', tiefer: 'bizepssehne', d: Ring(190, 195, 82, 110, -40, 40, 1.25) },
    { name: 'Gelenklippe vorn', gewebe: 'knorpel', d: Ring(190, 195, 82, 110, 42, 138, 1.25) },
    { name: 'Gelenklippe unten', gewebe: 'knorpel', d: Ring(190, 195, 82, 110, 140, 220, 1.25) },
    { name: 'Gelenklippe hinten', gewebe: 'knorpel', d: Ring(190, 195, 82, 110, -138, -42, 1.25) },
    { name: 'Pfanne oben (Knorpel)', gewebe: 'gelenk', d: Ring(190, 195, 0.1, 80, -90, 90, 1.25) },
    { name: 'Pfanne unten (Knorpel)', gewebe: 'gelenk', d: Ring(190, 195, 0.1, 80, 90, 270, 1.25) },
  ],
  texte: [{ x: 26, y: 372, t: 'hinten' }, { x: 356, y: 372, t: 'vorn' }, { x: 190, y: 14, t: 'oben' }],
};

// =====================================================================
// LANGE BIZEPSSEHNE – von vorn (rechter Arm: Pfanne rechts oben, Arm nach unten)
// =====================================================================
const bizepssehne: Ansicht = {
  titel: 'Lange Bizepssehne', box: [0, 0, 320, 400],
  umriss: [],
  bild: [
    { d: W([[232, 40], [262, 30], [300, 50], [310, 110], [296, 160], [252, 150], [240, 100]]), gewebe: 'knochen' }, // Pfanne / Schulterblatt
    { d: W([[104, 190], [186, 192], [176, 260], [172, 420], [112, 420], [110, 260]]), gewebe: 'knochen' },         // Oberarmschaft
    { d: E(150, 130, 68, 66), gewebe: 'knochen' },                                                                  // Oberarmkopf
  ],
  zonen: [
    { name: 'Bizeps-Muskelbauch', gewebe: 'muskel', d: W([[112, 330], [140, 318], [170, 330], [178, 380], [170, 420], [112, 420], [104, 380]]) },
    { name: 'Übergang in den Muskel', gewebe: 'muskel', d: B([[138, 286], [140, 304], [141, 324]], [16, 26, 44]) },
    { name: 'Unterhalb der Rinne', gewebe: 'sehne', d: B([[134, 232], [136, 258], [138, 286]], 14) },
    { name: 'In der Bizepsrinne', gewebe: 'sehne', d: B([[136, 150], [132, 190], [134, 232]], 14) },
    { name: 'Eintritt in die Rinne (Umlenkung)', gewebe: 'sehne', d: B([[172, 92], [150, 108], [136, 150]], 14) },
    { name: 'Verlauf im Gelenk (über dem Oberarmkopf)', gewebe: 'sehne', d: B([[236, 78], [204, 76], [172, 92]], 14) },
    { name: 'Ursprung am Pfannenrand (Bizepsanker)', gewebe: 'knorpel', d: E(244, 76, 15, 18) },
  ],
  texte: [{ x: 276, y: 20, t: 'Gelenkpfanne' }, { x: 56, y: 392, t: 'außen' }],
};

export { schulter, schulter_vorn_tief, schulter_hinten_tief, rotatoren, ac_gelenk, schluesselbein, oberarmkopf, gelenkpfanne, bizepssehne };
