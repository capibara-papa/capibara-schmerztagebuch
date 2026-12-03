// orthopaedie.ts – Orthopädische Tiefenansichten (Ebene 3 bis 5): Gewebefarben und Sammelstelle.
//
// Die Ansichten in anatomie.ts zeigen den Körper von außen (Hautoberfläche).
// Hier geht es darunter: Knochen, Gelenke, Sehnen, Bänder, Muskeln, Schleimbeutel –
// jede Struktur ist in ihrer Gewebefarbe gezeichnet und einzeln antippbar.
//
// Aufbau der Ebenen am Beispiel Schulter:
//   1 Körper › 2 Rechte Schulter (außen) › 3 Schulter von vorn (Knochen, Sehnen)
//     › 4 Rotatorenmanschette › 5 genaue Stelle an der Sehne
//
// Die Zeichnungen selbst liegen je Körperregion in ansichten/<region>.ts,
// die Verknüpfungen (TIEFER, FOKUS, erweitern) in wege.ts, die Zeichenhelfer in form.ts.
// Reine Zeichnung zum Zeigen einer Stelle – keine Diagnose, keine Bewertung.

import type { Gewebe } from './typen';

export type { Gewebe } from './typen';
export { FOKUS, erweitern } from './wege';

/** Farbe und Bezeichnung je Gewebe (für Zeichnung und Legende) */
export const GEWEBE: Record<Gewebe, { farbe: string; wort: string }> = {
  knochen: { farbe: '#EDE3C8', wort: 'Knochen' },
  knorpel: { farbe: '#B9DCEC', wort: 'Knorpel' },
  gelenk: { farbe: '#9FCBE0', wort: 'Gelenk' },
  sehne: { farbe: '#D9DEE6', wort: 'Sehne' },
  band: { farbe: '#C7D8B6', wort: 'Band / Kapsel' },
  muskel: { farbe: '#E6A79B', wort: 'Muskel' },
  schleimbeutel: { farbe: '#F1DB8A', wort: 'Schleimbeutel' },
  nerv: { farbe: '#F3C76B', wort: 'Nerv' },
};
