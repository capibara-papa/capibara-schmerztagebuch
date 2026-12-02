// typen.ts – gemeinsame Typen der Detail- und Tiefenansichten (nur Typen, kein Programmcode).
// Ansicht = eine Zeichnung mit antippbaren Zonen; Gewebe = Art einer Struktur (bestimmt die Farbe).
// Werden von anatomie.ts und orthopaedie.ts unverändert weitergereicht.

/** Gewebeart einer Struktur – bestimmt die Farbe in der Zeichnung */
export type Gewebe = 'knochen' | 'knorpel' | 'sehne' | 'band' | 'muskel' | 'schleimbeutel' | 'gelenk' | 'nerv';

export interface AZone {
  name: string;   // Anzeigename, z. B. „Kniescheibe“
  d: string;      // SVG-Pfad
  tiefer?: string; // Kennung einer noch genaueren Ansicht (nächste Ebene)
  gewebe?: Gewebe; // Gewebeart (Knochen, Sehne …) – färbt die Stelle in den orthopädischen Ansichten
  nur?: ('mann' | 'frau' | 'divers')[]; // nur bei dieser Figur zeigen (18.11.2026: Genitalbereich je Figur)
}

export interface Ansicht {
  titel: string;
  box: [number, number, number, number];
  umriss: string[];                               // Silhouette, nicht antippbar
  zonen: AZone[];
  linien?: string[];                              // feine Zeichenlinien über den Zonen (nicht antippbar)
  bild?: { d: string; gewebe: Gewebe }[];         // gezeichnete Strukturen als Hintergrund (nicht antippbar)
  texte?: { x: number; y: number; t: string }[]; // kleine Beschriftungen („vorn“, „hinten“)
}
