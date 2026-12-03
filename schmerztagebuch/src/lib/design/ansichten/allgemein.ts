// ansichten/allgemein.ts – Regionsübergreifende Tiefenansichten: Sehne und Band (wo genau?) und ein Wirbelsegment von der Seite.
// Gezeichnet ist die RECHTE Körperseite; für links wird gespiegelt. Reine Ortsangaben, keine Diagnosen.
// (Aufgeteilt aus anatomie.ts und orthopaedie.ts, Inhalt unverändert.)

import { E, W, B } from '../form';
import type { Ansicht, Gewebe } from '../typen';

// =====================================================================
// SEHNE – genaue Stelle vom Knochenansatz bis zum Muskel (allgemein, für jede Sehne)
// =====================================================================
const sehne_abschnitte: Ansicht = {
  titel: 'Sehne – wo genau?', box: [0, 0, 440, 210],
  umriss: [],
  bild: [{ d: W([[-20, 40], [40, 46], [74, 70], [84, 105], [74, 140], [40, 164], [-20, 170]]), gewebe: 'knochen' }],
  zonen: [
    { name: 'Muskelbauch', gewebe: 'muskel', d: W([[300, 84], [340, 62], [390, 56], [440, 62], [460, 105], [440, 148], [390, 154], [340, 148], [300, 126]]) },
    { name: 'Übergang von der Sehne in den Muskel', gewebe: 'muskel', d: W([[244, 90], [300, 80], [318, 105], [300, 130], [244, 120]]) },
    { name: 'Sehnenmitte', gewebe: 'sehne', d: W([[178, 92], [244, 88], [252, 105], [244, 122], [178, 118]]) },
    { name: 'Sehne kurz vor dem Ansatz', gewebe: 'sehne', d: W([[108, 92], [178, 91], [186, 105], [178, 119], [108, 118]]) },
    { name: 'Ansatz am Knochen', gewebe: 'knorpel', d: E(92, 105, 20, 24) },
  ],
  texte: [{ x: 30, y: 196, t: 'Knochen' }, { x: 180, y: 196, t: 'Sehne' }, { x: 380, y: 196, t: 'Muskel' }],
};

// =====================================================================
// BAND – genaue Stelle zwischen zwei Knochen (allgemein, für jedes Band)
// =====================================================================
const band_abschnitte: Ansicht = {
  titel: 'Band – wo genau?', box: [0, 0, 260, 360],
  umriss: [],
  bild: [
    { d: W([[40, -20], [220, -20], [214, 40], [180, 76], [130, 84], [80, 76], [46, 40]]), gewebe: 'knochen' },
    { d: W([[80, 284], [130, 276], [180, 284], [214, 320], [220, 380], [40, 380], [46, 320]]), gewebe: 'knochen' },
  ],
  zonen: [
    { name: 'Oberes Drittel des Bandes', gewebe: 'band', d: W([[102, 94], [158, 94], [156, 150], [104, 150]]) },
    { name: 'Bandmitte', gewebe: 'band', d: W([[104, 152], [156, 152], [156, 208], [104, 208]]) },
    { name: 'Unteres Drittel des Bandes', gewebe: 'band', d: W([[104, 210], [156, 210], [158, 266], [102, 266]]) },
    { name: 'Oberer Ansatz am Knochen', gewebe: 'knorpel', d: E(130, 86, 36, 16) },
    { name: 'Unterer Ansatz am Knochen', gewebe: 'knorpel', d: E(130, 274, 36, 16) },
  ],
  texte: [{ x: 130, y: 24, t: 'Knochen' }, { x: 130, y: 346, t: 'Knochen' }],
};

// =====================================================================
// WIRBEL – ein Bewegungssegment von der Seite (Bauchseite links, Rückenseite rechts)
// =====================================================================
const WIRBEL_UNTEN: { d: string; gewebe: Gewebe }[] = [
  { d: W([[60, 176], [140, 170], [220, 176], [224, 218], [220, 260], [140, 266], [60, 260], [56, 218]]), gewebe: 'knochen' },
  { d: W([[262, 200], [330, 210], [336, 250], [300, 260], [262, 244]]), gewebe: 'knochen' },
  { d: B([[330, 230], [380, 250], [424, 274]], [26, 22, 18]), gewebe: 'knochen' },
];
const wirbel_segment: Ansicht = {
  titel: 'Wirbel, Bandscheibe und Nerv – von der Seite', box: [0, 0, 440, 340],
  umriss: [],
  bild: WIRBEL_UNTEN,
  zonen: [
    { name: 'Vorderes Längsband', gewebe: 'band', d: B([[46, 16], [42, 150], [46, 300]], 10) },
    { name: 'Wirbelkörper', gewebe: 'knochen', d: W([[60, 36], [140, 30], [220, 36], [224, 78], [220, 120], [140, 126], [60, 120], [56, 78]]) },
    { name: 'Bandscheibe vorn', gewebe: 'knorpel', d: W([[58, 128], [140, 133], [140, 163], [58, 168]]) },
    { name: 'Bandscheibe hinten (zum Nervenkanal)', gewebe: 'knorpel', d: W([[142, 133], [224, 128], [234, 148], [224, 168], [142, 163]]) },
    { name: 'Nervenkanal (Rückenmark)', gewebe: 'nerv', d: B([[248, 6], [244, 150], [248, 320]], 20) },
    { name: 'Wirbelbogen', gewebe: 'knochen', d: W([[262, 60], [330, 70], [336, 110], [300, 120], [262, 104]]) },
    { name: 'Nervenwurzel (Nervenaustritt)', gewebe: 'nerv', d: B([[258, 148], [284, 150], [306, 168], [322, 196]], [16, 16, 13, 10]) },
    { name: 'Kleines Wirbelgelenk (Facettengelenk)', gewebe: 'gelenk', d: E(318, 148, 15, 22) },
    { name: 'Dornfortsatz', gewebe: 'knochen', d: B([[330, 90], [380, 110], [424, 134]], [26, 22, 18]) },
    { name: 'Band zwischen den Dornfortsätzen', gewebe: 'band', d: B([[392, 140], [388, 186], [392, 236]], 15) },
  ],
  texte: [{ x: 70, y: 332, t: 'Bauchseite' }, { x: 380, y: 332, t: 'Rückenseite' }],
};

export { sehne_abschnitte, band_abschnitte, wirbel_segment };
