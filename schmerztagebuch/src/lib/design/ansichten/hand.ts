// ansichten/hand.ts – Hand: Handfläche und Handrücken, Finger, Daumen, Handgelenk in der Tiefe.
// Gezeichnet ist die RECHTE Körperseite; für links wird gespiegelt. Reine Ortsangaben, keine Diagnosen.
// (Aufgeteilt aus anatomie.ts und orthopaedie.ts, Inhalt unverändert.)

import { E, R, G, W, L, B, glatt, falte, bogenband, type P } from '../form';
import type { Ansicht } from '../typen';

// =====================================================================
// HAND – Handfläche (rechte Hand, Daumen links im Bild) und Handrücken
// =====================================================================
const FINGER: { name: string; x: number; b: number; oben: number; basis: number }[] = [
  { name: 'Zeigefinger', x: 96, b: 32, oben: 40, basis: 160 }, { name: 'Mittelfinger', x: 134, b: 34, oben: 20, basis: 154 },
  { name: 'Ringfinger', x: 174, b: 32, oben: 36, basis: 158 }, { name: 'Kleiner Finger', x: 212, b: 28, oben: 66, basis: 170 },
];
/** Umrisspunkte der ganzen Hand (Handgelenk, Daumen, vier Finger, Kleinfingerkante) */
function handPunkte(): P[] {
  const p: P[] = [[114, 372], [112, 326], [98, 296], [82, 266], [58, 228], [40, 194], [28, 162], [30, 140], [42, 130], [56, 138], [70, 160], [86, 190], [96, 194]];
  FINGER.forEach((f, i) => {
    const r = f.b / 2;
    p.push([f.x, i === 0 ? f.basis - 6 : f.basis], [f.x, f.oben + r], [f.x + r * 0.3, f.oben + r * 0.3], [f.x + r, f.oben],
      [f.x + f.b - r * 0.3, f.oben + r * 0.3], [f.x + f.b, f.oben + r]);
    const naechster = FINGER[i + 1];
    if (naechster) p.push([(f.x + f.b + naechster.x) / 2, Math.max(f.basis, naechster.basis) - 2]); // Zwischenraum
  });
  p.push([240, 178], [244, 210], [246, 252], [236, 300], [228, 328], [228, 372]);
  return p;
}
const HAND = handPunkte();
/** Handrücken: dieselbe Hand verkleinert und gespiegelt (Daumen rechts) rechts daneben */
const klein = (p: P[]): P[] => p.map(([x, y]) => [Math.round(400 - (x - 28) * 0.46), Math.round(118 + y * 0.46)] as P);
const hand: Ansicht = {
  titel: 'Hand', box: [0, 0, 420, 400],
  umriss: [G(HAND), G(klein(HAND))],
  linien: [
    L([[100, 236], [130, 214], [168, 206]]),                  // Daumenballenfalte
    L([[118, 184], [170, 192], [234, 188]]),                  // obere Handfalte
    L([[118, 322], [226, 322]]),                              // Handgelenkfalte
    ...FINGER.map((f) => `M${f.x + 4},${f.oben + (f.basis - f.oben) * 0.33} h${f.b - 8} M${f.x + 4},${f.oben + (f.basis - f.oben) * 0.66} h${f.b - 8}`), // Fingergelenke
    L(klein([[104, 162], [150, 160], [200, 162], [238, 172]])), // Fingerknöchel auf dem Handrücken
  ],
  texte: [{ x: 170, y: 394, t: 'Handfläche' }, { x: 350, y: 312, t: 'Handrücken' }],
  zonen: [
    ...FINGER.map((f) => ({ name: f.name, d: R(f.x + 1, f.oben + 1, f.b - 2, f.basis - f.oben - 4, (f.b - 2) / 2), tiefer: 'finger' })),
    { name: 'Daumen', d: G([[70, 230], [40, 192], [30, 152], [44, 134], [62, 150]]), tiefer: 'daumen' },
    { name: 'Daumenballen', d: G([[76, 240], [100, 212], [136, 240], [128, 300], [100, 296]]) },
    { name: 'Kleinfingerballen', d: G([[204, 222], [242, 218], [238, 292], [210, 304]]) },
    { name: 'Handfläche Mitte', d: G([[100, 168], [238, 176], [200, 214], [140, 236], [104, 206]]) },
    { name: 'Handgelenk Daumenseite', d: R(114, 324, 38, 46, 12) },
    { name: 'Handgelenk Mitte', d: R(152, 324, 38, 46, 8) },
    { name: 'Handgelenk Kleinfingerseite', d: R(190, 324, 36, 46, 12) },
    { name: 'Handrücken', d: G(klein([[104, 172], [236, 182], [238, 290], [214, 322], [118, 322]])) },
  ],
};

/** Finger mit Gliedern als runde Polster (Ebene 3, Beugeseite) – S4 „weicher“, 03.12.2026: glatter Umriss, gebogene Falten */
const FINGERFORM: P[] = glatt([[80, 12], [102, 20], [111, 46], [111, 70], [112, 84], [110, 100], [109, 150], [111, 171], [109, 192], [109, 250],
  [112, 272], [112, 300], [112, 350]]);
const finger: Ansicht = {
  titel: 'Finger', box: [0, 0, 160, 360],
  umriss: [G(FINGERFORM)],
  linien: [falte(56, 104, 82, 14), falte(56, 104, 171, 14), falte(54, 106, 271, 14)],
  zonen: [
    { name: 'Fingerkuppe', d: E(80, 42, 26, 24) },
    { name: 'Endgelenk', d: bogenband(52, 108, 70, 94) },
    { name: 'Mittelglied', d: bogenband(56, 104, 98, 156) },
    { name: 'Mittelgelenk', d: bogenband(53, 107, 158, 184) },
    { name: 'Grundglied', d: bogenband(56, 104, 188, 254) },
    { name: 'Grundgelenk (Knöchel)', d: bogenband(52, 108, 256, 286) },
    { name: 'Mittelhand', d: bogenband(54, 106, 290, 344) },
  ],
};
const DAUMENFORM: P[] = glatt([[80, 12], [106, 22], [115, 50], [115, 76], [116, 90], [114, 104], [113, 166], [116, 187], [114, 208], [118, 260],
  [124, 310], [112, 350]]);
const daumen: Ansicht = {
  titel: 'Daumen', box: [0, 0, 160, 360],
  umriss: [G(DAUMENFORM)],
  linien: [falte(50, 110, 87, 14), falte(50, 110, 189, 14)],
  zonen: [
    { name: 'Daumenkuppe', d: E(80, 44, 28, 26) },
    { name: 'Endgelenk', d: bogenband(50, 110, 74, 100) },
    { name: 'Grundglied', d: bogenband(52, 108, 104, 172) },
    { name: 'Grundgelenk', d: bogenband(50, 110, 174, 204) },
    { name: 'Mittelhandknochen', d: bogenband(50, 110, 208, 290) },
    { name: 'Sattelgelenk (Daumenwurzel)', d: E(80, 318, 30, 22) },
  ],
};

// =====================================================================
// HANDGELENK – Blick auf den Handrücken (rechte Hand: Daumen links)
// =====================================================================
const handgelenk_tief: Ansicht = {
  titel: 'Handgelenk und Handwurzel – Knochen und Gelenke', box: [0, 0, 380, 450],
  umriss: [],
  zonen: [
    { name: '1. Mittelhandknochen (Daumen)', gewebe: 'knochen', d: B([[92, 214], [64, 172], [42, 132]], 24) },
    { name: '2. Mittelhandknochen (Zeigefinger)', gewebe: 'knochen', d: B([[152, 222], [146, 150], [142, 76]], 23) },
    { name: '3. Mittelhandknochen (Mittelfinger)', gewebe: 'knochen', d: B([[198, 216], [198, 140], [198, 66]], 23) },
    { name: '4. Mittelhandknochen (Ringfinger)', gewebe: 'knochen', d: B([[242, 220], [250, 150], [256, 82]], 21) },
    { name: '5. Mittelhandknochen (Kleinfinger)', gewebe: 'knochen', d: B([[276, 230], [294, 166], [308, 104]], 21) },
    { name: 'Speiche (unteres Ende)', gewebe: 'knochen', d: W([[104, 332], [200, 326], [206, 390], [204, 460], [104, 460], [98, 390]]) },
    { name: 'Elle (unteres Ende mit Griffelfortsatz)', gewebe: 'knochen', d: W([[222, 338], [288, 330], [298, 390], [292, 460], [226, 460], [220, 390]]) },
    { name: 'Gelenk zwischen Speiche und Elle', gewebe: 'gelenk', d: E(212, 360, 7, 26) },
    { name: 'Gelenkscheibe an der Kleinfingerseite (Diskus)', gewebe: 'knorpel', d: W([[224, 314], [286, 308], [290, 326], [226, 332]]) },
    { name: 'Kahnbein (häufige Bruchstelle)', gewebe: 'knochen', d: E(140, 296, 30, 23) },
    { name: 'Mondbein', gewebe: 'knochen', d: E(198, 294, 24, 22) },
    { name: 'Dreieckbein', gewebe: 'knochen', d: E(250, 288, 23, 20) },
    { name: 'Erbsenbein', gewebe: 'knochen', d: E(284, 272, 12, 12) },
    { name: 'Großes Vieleckbein', gewebe: 'knochen', d: E(112, 248, 22, 20) },
    { name: 'Kleines Vieleckbein', gewebe: 'knochen', d: E(154, 248, 18, 18) },
    { name: 'Kopfbein', gewebe: 'knochen', d: E(198, 246, 23, 25) },
    { name: 'Hakenbein', gewebe: 'knochen', d: E(246, 246, 23, 21) },
    { name: 'Daumensattelgelenk', gewebe: 'gelenk', d: E(96, 226, 15, 9) },
    { name: 'Sehnenfach an der Daumenseite', gewebe: 'sehne', tiefer: 'sehne_abschnitte', d: B([[84, 420], [78, 340], [72, 268]], 13) },
    { name: 'Karpaltunnel (Mittelnerv, auf der Handinnenseite)', gewebe: 'nerv', d: B([[176, 440], [190, 350], [196, 276]], 10) },
  ],
  texte: [{ x: 50, y: 444, t: 'Daumenseite' }, { x: 330, y: 444, t: 'Kleinfingerseite' }, { x: 200, y: 30, t: 'Finger' }],
};

export { hand, finger, daumen, handgelenk_tief };
