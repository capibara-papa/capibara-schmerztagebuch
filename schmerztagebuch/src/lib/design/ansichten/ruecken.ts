// ansichten/ruecken.ts – Rücken und Wirbelsäule: Außenansicht, HWS/BWS/LWS (Wirbel einzeln), Rücken in der Tiefe, Iliosakralgelenk.
// Gezeichnet ist die RECHTE Körperseite; für links wird gespiegelt. Reine Ortsangaben, keine Diagnosen.
// (Aufgeteilt aus anatomie.ts und orthopaedie.ts, Inhalt unverändert.)

import { E, R, G, W, L, S, B, type P } from '../form';
import type { Ansicht, AZone } from '../typen';

// =====================================================================
// RÜCKEN UND WIRBELSÄULE (von hinten; linke Körperseite links im Bild)
// =====================================================================
const RUECKEN: P[] = [[126, 0], [174, 0], [178, 14], [214, 28], [252, 40], [276, 60], [282, 92], [262, 122], [258, 172], [250, 230],
  [252, 282], [262, 340], [258, 390], [246, 418], [54, 418], [42, 390], [38, 340], [48, 282], [50, 230], [42, 172], [38, 122], [18, 92], [24, 60], [48, 40], [86, 28], [122, 14]];
const ruecken: Ansicht = {
  titel: 'Rücken und Wirbelsäule', box: [0, 0, 300, 420],
  umriss: [G(RUECKEN)],
  linien: [
    L([[150, 78], [150, 200], [150, 336]]),                              // Rinne über der Wirbelsäule
    L([[66, 80], [116, 70], [110, 146], [90, 168], [72, 124]]),           // Schulterblatt links
    L(S([[66, 80], [116, 70], [110, 146], [90, 168], [72, 124]])),        // Schulterblatt rechts
    L([[62, 100], [118, 92]]), L(S([[62, 100], [118, 92]])),             // Schulterblattgräte
    L([[70, 404], [110, 396], [150, 410], [190, 396], [230, 404]]),       // Gesäßansatz
  ],
  zonen: [
    { name: 'Nacken links', d: R(104, 26, 24, 46, 11) },
    { name: 'Nacken rechts', d: R(172, 26, 24, 46, 11) },
    { name: 'Halswirbelsäule', d: R(132, 8, 36, 66, 9), tiefer: 'hws' },
    { name: 'Schulterblatt links', d: G([[64, 74], [120, 62], [114, 150], [88, 172], [70, 124]]) },
    { name: 'Schulterblatt rechts', d: G(S([[64, 74], [120, 62], [114, 150], [88, 172], [70, 124]])) },
    { name: 'Brustwirbelsäule', d: R(131, 78, 38, 172, 9), tiefer: 'bws' },
    { name: 'Rückenstrecker links (Brustbereich)', d: R(102, 172, 24, 78, 10) },
    { name: 'Rückenstrecker rechts (Brustbereich)', d: R(174, 172, 24, 78, 10) },
    { name: 'Lendenwirbelsäule', d: R(128, 254, 44, 80, 10), tiefer: 'lws' },
    { name: 'Rückenstrecker links (Lendenbereich)', d: R(98, 256, 26, 76, 11) },
    { name: 'Rückenstrecker rechts (Lendenbereich)', d: R(176, 256, 26, 76, 11) },
    { name: 'Flanke links', d: G([[54, 190], [92, 186], [94, 320], [56, 330]]) },
    { name: 'Flanke rechts', d: G(S([[54, 190], [92, 186], [94, 320], [56, 330]])) },
    { name: 'Kreuzbein', d: G([[124, 338], [176, 338], [166, 380], [150, 392], [134, 380]]) },
    { name: 'Iliosakralgelenk links', d: E(108, 352, 12, 21) },
    { name: 'Iliosakralgelenk rechts', d: E(192, 352, 12, 21) },
    { name: 'Steißbein', d: E(150, 403, 7, 9) },
  ],
};

/**
 * Wirbel untereinander als runde Polster mit weichen Fugen (Wunsch S4, 03.12.2026: „weicher“).
 * Jeder Wirbel ist ein EIGENER Umriss: Die Aufteilung „aus einem Guss“ (flaechen.ts) gibt ihm so genau sein
 * Polster, statt den Rücken in eckige Scheiben zu schneiden. Der Rückenstreifen steht als letzter Umriss
 * (ein Umriss zählt für die Stelle, in dem ihr Mittelpunkt zuerst liegt) und ist nur Hintergrund; die Streifen
 * daneben haben eigene Umrisse.
 * unten: optionale Stelle unter dem letzten Wirbel (LWS → Kreuzbein), ebenfalls mit eigenem Umriss.
 */
function wirbel(titel: string, kurz: string, anzahl: number, hoehe: number, erste = 1, extra: Record<number, string> = {}, unten?: string): Ansicht {
  const abstand = 8, h = hoehe, oben = 14;
  const gesamt = oben * 2 + anzahl * (h + abstand) + (unten ? 8 : 0);
  // Streifen neben der Wirbelsäule: eigene Umrisse, damit keine Grenzlinie durch die Wirbel läuft
  const seiten = [R(16, oben, 44, gesamt - 2 * oben, 14), R(140, oben, 44, gesamt - 2 * oben, 14)];
  const zonen: AZone[] = [
    { name: `Neben der ${titel} links`, d: seiten[0] },
    { name: `Neben der ${titel} rechts`, d: seiten[1] },
  ];
  const polster: string[] = [], fugen: string[] = [];
  for (let i = 0; i < anzahl; i++) {
    const nr = erste + i, y = oben + i * (h + abstand);
    const d = R(68, y + 1, 64, h - 2, Math.min(16, (h - 2) / 2));
    polster.push(d);
    zonen.push({ name: `${kurz} ${nr}${extra[nr] ? ` (${extra[nr]})` : ''}`, d });
    // weiche Fuge (Bandscheibe) zwischen zwei Wirbeln
    if (i < anzahl - 1) fugen.push(E(100, y + h + abstand / 2, 20, 2));
  }
  if (unten) {
    const d = E(100, gesamt - 20, 26, 7);
    polster.push(d);
    zonen.push({ name: unten, d });
  }
  return {
    titel, box: [0, 0, 200, gesamt],
    umriss: [...polster, ...seiten,
      // Rückenhaut als weicher Streifen
      G([[14, 6], [100, 2], [186, 6], [192, gesamt / 2], [186, gesamt - 6], [100, gesamt - 2], [14, gesamt - 6], [8, gesamt / 2]])],
    linien: [...polster, ...fugen], // Polster-Rand und Fugen über den Flächen sichtbar
    zonen,
  };
}
const hws = wirbel('Halswirbelsäule', 'HWK', 7, 30, 1, { 1: 'Atlas', 2: 'Axis' });
const bws = wirbel('Brustwirbelsäule', 'BWK', 12, 26);
const lws = wirbel('Lendenwirbelsäule', 'LWK', 5, 42, 1, {}, 'Übergang Lendenwirbelsäule / Kreuzbein');

// =====================================================================
// RÜCKEN VON HINTEN – Muskeln, Wirbelsäule, Kreuzbein (beide Seiten)
// =====================================================================
const ruecken_tief: Ansicht = {
  titel: 'Rücken von hinten – Muskeln, Wirbelsäule, Becken', box: [0, 0, 340, 460],
  umriss: ['M170,8 C222,10 268,30 288,66 C304,96 300,140 294,186 C288,236 282,286 286,330 C290,376 300,408 310,436 L30,436 C40,408 50,376 54,330 C58,286 52,236 46,186 C40,140 36,96 52,66 C72,30 118,6 170,8 Z'],
  zonen: [
    { name: 'Kapuzenmuskel (Trapezius)', gewebe: 'muskel', d: W([[170, 24], [254, 54], [282, 120], [250, 196], [170, 214], [90, 196], [58, 120], [86, 54]]) },
    { name: 'Rautenmuskeln (zwischen den Schulterblättern)', gewebe: 'muskel',
      d: [W([[146, 98], [126, 110], [130, 184], [148, 172]]), W([[194, 98], [214, 110], [210, 184], [192, 172]])].join(' ') },
    { name: 'Schulterblatt rechts', gewebe: 'knochen', d: W([[70, 84], [122, 96], [126, 150], [104, 192], [76, 170], [58, 124]]) },
    { name: 'Schulterblatt links', gewebe: 'knochen', d: W([[270, 84], [218, 96], [214, 150], [236, 192], [264, 170], [282, 124]]) },
    { name: 'Breiter Rückenmuskel rechts (Latissimus)', gewebe: 'muskel', d: W([[66, 166], [128, 186], [150, 240], [142, 306], [94, 300], [58, 240]]) },
    { name: 'Breiter Rückenmuskel links (Latissimus)', gewebe: 'muskel', d: W([[274, 166], [212, 186], [190, 240], [198, 306], [246, 300], [282, 240]]) },
    { name: 'Rückenstrecker rechts', gewebe: 'muskel', d: B([[156, 80], [152, 180], [150, 280], [154, 356]], [28, 32, 34, 30]) },
    { name: 'Rückenstrecker links', gewebe: 'muskel', d: B([[184, 80], [188, 180], [190, 280], [186, 356]], [28, 32, 34, 30]) },
    { name: 'Quadratischer Lendenmuskel rechts (Flanke)', gewebe: 'muskel', d: W([[108, 250], [136, 254], [134, 330], [104, 326]]) },
    { name: 'Quadratischer Lendenmuskel links (Flanke)', gewebe: 'muskel', d: W([[232, 250], [204, 254], [206, 330], [236, 326]]) },
    { name: 'Lendenfaszie', gewebe: 'sehne', d: W([[136, 286], [204, 286], [210, 352], [130, 352]]) },
    { name: '12. Rippe rechts', gewebe: 'knochen', d: B([[86, 232], [118, 244], [142, 250]], 12) },
    { name: '12. Rippe links', gewebe: 'knochen', d: B([[254, 232], [222, 244], [198, 250]], 12) },
    { name: 'Brustwirbelsäule', gewebe: 'knochen', tiefer: 'wirbel_segment',
      d: [84, 112, 140, 168, 196, 224].map((y) => W([[160, y - 11], [180, y - 11], [180, y + 11], [160, y + 11]])).join(' ') },
    { name: 'Lendenwirbelsäule', gewebe: 'knochen', tiefer: 'wirbel_segment',
      d: [256, 288, 320, 352].map((y) => W([[156, y - 13], [184, y - 13], [184, y + 13], [156, y + 13]])).join(' ') },
    { name: 'Beckenkamm rechts (Darmbeinkamm)', gewebe: 'knochen', d: B([[80, 348], [114, 338], [148, 340]], 17) },
    { name: 'Beckenkamm links (Darmbeinkamm)', gewebe: 'knochen', d: B([[260, 348], [226, 338], [192, 340]], 17) },
    { name: 'Kreuzbein', gewebe: 'knochen', tiefer: 'isg', d: W([[146, 368], [194, 368], [188, 416], [170, 426], [152, 416]]) },
    { name: 'Iliosakralgelenk rechts', gewebe: 'gelenk', tiefer: 'isg', d: B([[142, 368], [136, 392], [134, 414]], 13) },
    { name: 'Iliosakralgelenk links', gewebe: 'gelenk', tiefer: 'isg', d: B([[198, 368], [204, 392], [206, 414]], 13) },
    { name: 'Steißbein', gewebe: 'knochen', d: E(170, 434, 13, 11) },
    { name: 'Ischiasnerv-Austritt rechts', gewebe: 'nerv', d: B([[128, 398], [116, 418], [110, 436]], 11) },
    { name: 'Ischiasnerv-Austritt links', gewebe: 'nerv', d: B([[212, 398], [224, 418], [230, 436]], 11) },
  ],
  texte: [{ x: 48, y: 452, t: 'rechts (Person)' }, { x: 292, y: 452, t: 'links (Person)' }],
};

// =====================================================================
// ILIOSAKRALGELENK – von hinten (Kreuzbein links, Darmbein rechts)
// =====================================================================
const isg: Ansicht = {
  titel: 'Iliosakralgelenk (Kreuz-Darmbein-Gelenk)', box: [0, 0, 360, 360],
  umriss: [],
  zonen: [
    { name: 'Kreuzbein-Seite', gewebe: 'knochen', d: W([[-20, 16], [124, 18], [144, 180], [104, 344], [-20, 344]]) },
    { name: 'Darmbein-Seite', gewebe: 'knochen', d: W([[204, 18], [380, 16], [380, 344], [226, 344], [190, 180]]) },
    { name: 'Gelenkspalt oben', gewebe: 'gelenk', d: B([[164, 26], [168, 100], [167, 176]], 30) },
    { name: 'Gelenkspalt unten', gewebe: 'gelenk', d: B([[167, 182], [160, 256], [150, 334]], 30) },
    { name: 'Bänder hinten oben', gewebe: 'band', d: B([[104, 76], [166, 64], [232, 76]], 17) },
    { name: 'Bänder hinten unten', gewebe: 'band', d: B([[100, 268], [160, 278], [226, 268]], 17) },
    { name: 'Hinterer Darmbeinstachel (Grübchen)', gewebe: 'knochen', d: E(244, 156, 19, 19) },
  ],
  texte: [{ x: 60, y: 356, t: 'Kreuzbein' }, { x: 300, y: 356, t: 'Becken' }],
};

export { ruecken, hws, bws, lws, ruecken_tief, isg };
