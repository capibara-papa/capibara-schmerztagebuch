// ansichten/arm.ts – Arm und Ellenbogen: Außenansicht (Beuge-/Streckseite) und Ellenbogen in der Tiefe.
// Gezeichnet ist die RECHTE Körperseite; für links wird gespiegelt. Reine Ortsangaben, keine Diagnosen.
// (Aufgeteilt aus anatomie.ts und orthopaedie.ts, Inhalt unverändert.)

import { E, G, W, L, V, S, B, type P } from '../form';
import type { Ansicht } from '../typen';

// =====================================================================
// ARM / ELLENBOGEN – Beugeseite und Streckseite (rechter Arm, Mitte Oberarm bis Mitte Unterarm)
// =====================================================================
// Beugeseite: Daumenseite (außen) links, mit Muskelwulst am Unterarm; innerer Knochenvorsprung rechts
const ARM: P[] = [[76, -20], [122, -22], [166, -20], [170, 50], [174, 100], [184, 140], [180, 166], [174, 200], [166, 250], [160, 300],
  [122, 303], [86, 300], [78, 250], [64, 200], [60, 166], [64, 140], [70, 100], [72, 50]];
const ellenbogen: Ansicht = {
  titel: 'Arm und Ellenbogen', box: [0, 0, 500, 320],
  umriss: [G(ARM), G(V(S(ARM, 122), 250))],
  linien: [
    L([[90, 150], [122, 162], [154, 150]]),          // Ellenbeugenfalte
    L([[80, 176], [96, 220], [104, 290]]),           // Unterarmmuskel außen
    'M356,140 Q372,128 388,140',                     // Ellenbogenspitze
  ],
  texte: [{ x: 122, y: 316, t: 'Beugeseite' }, { x: 372, y: 316, t: 'Streckseite' }],
  zonen: [
    { name: 'Oberarm vorn (Bizeps)', d: G([[86, 14], [156, 14], [160, 108], [84, 108]]) },
    { name: 'Ellenbeuge', d: E(122, 152, 24, 18) },
    { name: 'Ellenbogen außen', d: E(78, 152, 13, 24) },
    { name: 'Ellenbogen innen', d: E(170, 150, 11, 24) },
    { name: 'Unterarm Beugeseite', d: G([[84, 184], [162, 184], [158, 290], [90, 290]]) },
    { name: 'Oberarm hinten (Trizeps)', d: G(V([[88, 14], [158, 14], [160, 108], [84, 108]], 250)) },
    { name: 'Ellenbogenspitze', d: E(372, 148, 20, 18) },
    { name: 'Unterarm Streckseite', d: G(V([[86, 184], [160, 184], [156, 290], [90, 290]], 250)) },
  ],
};

// =====================================================================
// ELLENBOGEN – links von vorn (Beugeseite), rechts von hinten (Streckseite); rechter Arm
// =====================================================================
const ellenbogen_tief: Ansicht = {
  titel: 'Ellenbogen – Knochen, Sehnenansätze, Bänder, Nerv', box: [0, 0, 760, 430],
  umriss: [],
  bild: [
    { d: W([[160, -20], [240, -20], [236, 90], [262, 150], [300, 176], [262, 216], [200, 210], [136, 216], [104, 172], [140, 150], [164, 90]]), gewebe: 'knochen' }, // Oberarmknochen
    { d: W([[132, 280], [188, 280], [180, 340], [176, 440], [140, 440], [138, 340]]), gewebe: 'knochen' },                                                           // Speiche
    { d: W([[214, 290], [272, 290], [262, 350], [258, 440], [224, 440], [222, 350]]), gewebe: 'knochen' },                                                           // Elle
    { d: W(V([[160, -20], [240, -20], [236, 90], [262, 150], [300, 176], [262, 216], [200, 210], [136, 216], [104, 172], [140, 150], [164, 90]], 380)), gewebe: 'knochen' },
    { d: W(V([[176, 246], [226, 246], [222, 340], [218, 440], [184, 440], [180, 340]], 380)), gewebe: 'knochen' },
  ],
  zonen: [
    // ---- links: von vorn (außen = Daumenseite ist links) ----
    { name: 'Strecksehnen-Ursprung außen (Tennisellenbogen)', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B([[112, 180], [98, 246], [96, 330]], [16, 24, 30]) },
    { name: 'Beugesehnen-Ursprung innen (Golferellenbogen)', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B([[292, 184], [306, 252], [298, 336]], [16, 26, 30]) },
    { name: 'Äußerer Gelenkknorren', gewebe: 'knochen', d: E(122, 170, 20, 20) },
    { name: 'Innerer Gelenkknorren', gewebe: 'knochen', d: E(284, 174, 22, 22) },
    { name: 'Oberarmköpfchen (Gelenkfläche außen)', gewebe: 'knorpel', d: E(164, 196, 27, 22) },
    { name: 'Oberarmrolle (Gelenkfläche innen)', gewebe: 'knorpel', d: W([[196, 178], [230, 174], [260, 182], [260, 212], [230, 220], [196, 214]]) },
    { name: 'Gelenkspalt', gewebe: 'gelenk', d: B([[134, 230], [200, 226], [270, 230]], 9) },
    { name: 'Speichenköpfchen', gewebe: 'knochen', d: W([[130, 244], [160, 238], [190, 244], [188, 270], [160, 276], [132, 270]]) },
    { name: 'Ringband um das Speichenköpfchen', gewebe: 'band', d: B([[126, 282], [160, 288], [194, 282]], 10) },
    { name: 'Kronenfortsatz der Elle', gewebe: 'knochen', d: W([[206, 240], [240, 236], [272, 242], [270, 286], [214, 286]]) },
    { name: 'Äußeres Seitenband', gewebe: 'band', tiefer: 'band_abschnitte', d: B([[132, 188], [126, 224], [134, 256]], 9) },
    { name: 'Inneres Seitenband', gewebe: 'band', tiefer: 'band_abschnitte', d: B([[276, 194], [274, 222], [266, 248]], 10) },
    { name: 'Bizepssehne (Ansatz an der Speiche)', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B([[196, 40], [190, 170], [176, 306]], [34, 18, 11]) },
    // ---- rechts: von hinten (außen ist rechts) ----
    { name: 'Trizepssehne', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B(V([[200, 30], [200, 110], [200, 172]], 380), [64, 46, 34]) },
    { name: 'Ellenbogenspitze (Olekranon)', gewebe: 'knochen', d: W(V([[168, 174], [200, 166], [232, 174], [236, 228], [200, 246], [164, 228]], 380)) },
    { name: 'Schleimbeutel an der Ellenbogenspitze', gewebe: 'schleimbeutel', d: E(580, 206, 15, 20) },
    { name: 'Innerer Knorren von hinten', gewebe: 'knochen', d: E(500, 174, 20, 20) },
    { name: 'Äußerer Knorren von hinten', gewebe: 'knochen', d: E(662, 172, 20, 20) },
    { name: 'Ellennerv in der Rinne (Musikantenknochen)', gewebe: 'nerv', d: B(V([[136, 110], [128, 178], [146, 250], [170, 320]], 380), 9) },
  ],
  texte: [{ x: 200, y: 424, t: 'von vorn' }, { x: 580, y: 424, t: 'von hinten' }],
};

export { ellenbogen, ellenbogen_tief };
