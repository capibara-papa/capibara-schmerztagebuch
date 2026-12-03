// skalen.ts – zentrale Festlegung der beiden Skalen (verbindlich, Abschnitt 6).
// Alle Regler, Knöpfe und Smileys holen Farbe und Bezeichnung NUR von hier,
// damit überall dasselbe angezeigt wird.
//
// Reglerrichtung (festgelegt 14.11.2026): links gut (grün), rechts schlecht (rot).
//   Befinden: links 1, rechts 10   (geändert 15.11.2026: 1 = Sehr gut, 10 = Extrem schlecht)
//   Schmerz:  links 1,  rechts 10  (geändert 15.11.2026: 1 = Keine Schmerzen, wie bei Befinden 1 = bestes)

export type SkalenArt = 'befinden' | 'schmerz';
export type Farbstaerke = 'sanft' | 'kraeftig';

// ---- Befinden 1–10 (niedriger = besser, wie bei Schmerz) -----------------
// Index 0 = Wert 1 (Sehr gut, grün) … Index 9 = Wert 10 (Extrem schlecht, rot)
const BEFINDEN_KRAEFTIG = ['#9BE22F', '#66CF3E', '#4CAF50', '#8CC63F', '#C3C82E',
                           '#F2C318', '#FB9B3C', '#F57C00', '#EF5A2A', '#E53935'];
const BEFINDEN_SANFT    = ['#AED98A', '#93CB86', '#8DBE85', '#A9C77F', '#C9CC7D',
                           '#E3CB78', '#E6B672', '#E2A36A', '#DE8F6E', '#D97C76'];
const BEFINDEN_TEXT = ['Sehr gut', 'Gut', 'Ziemlich gut', 'Ganz okay', 'Mittel',
                       'Eher schlecht', 'Deutlich beeinträchtigt', 'Schlecht', 'Sehr schlecht', 'Extrem schlecht'];

// ---- Schmerz 1–10 (höher = stärker) --------------------------------------
// Index 0 = Wert 1 (Keine Schmerzen, grün) … Index 9 = Wert 10 (Unerträglich, rot)
const SCHMERZ_KRAEFTIG = ['#9BE22F', '#4CAF50', '#A8C93A', '#BCCB34', '#F2C318',
                          '#F57C00', '#EF5A2A', '#E8492E', '#E53935', '#C62828'];
const SCHMERZ_SANFT    = ['#AED98A', '#8DBE85', '#B9CC80', '#C9CC7D', '#E3CB78',
                          '#E2A36A', '#DE8F6E', '#DB8470', '#D97C76', '#C9605A'];
const SCHMERZ_TEXT = ['Keine Schmerzen', 'Kaum Schmerzen', 'Leichte Schmerzen', 'Leicht bis mittel',
                      'Mittlere Schmerzen', 'Deutliche Schmerzen', 'Starke Schmerzen', 'Sehr starke Schmerzen',
                      'Extreme Schmerzen', 'Unerträgliche Schmerzen'];

/** Farbe für „noch nicht gewählt“ – bewusst neutral grau */
export const FARBE_LEER = '#C8CCC4';

/** Kleinster und größter Wert einer Skala */
export function bereich(art: SkalenArt): { min: number; max: number } {
  return { min: 1, max: 10 }; // beide Skalen: 1 = bestes, 10 = schlechtestes
}

/** Farbe zu einem Wert; null (nicht gewählt) ergibt Grau */
export function farbe(art: SkalenArt, wert: number | null, staerke: Farbstaerke): string {
  if (wert === null) return FARBE_LEER;
  if (art === 'befinden') return (staerke === 'sanft' ? BEFINDEN_SANFT : BEFINDEN_KRAEFTIG)[wert - 1];
  return (staerke === 'sanft' ? SCHMERZ_SANFT : SCHMERZ_KRAEFTIG)[wert - 1];
}

/** Legende einer Skala für den Report: Wert, Bedeutung, Farbe (22.11.2026) */
export function legende(art: SkalenArt, staerke: Farbstaerke = 'kraeftig'): { wert: number; text: string; farbe: string }[] {
  return Array.from({ length: 10 }, (_, i) => ({ wert: i + 1, text: bezeichnung(art, i + 1), farbe: farbe(art, i + 1, staerke) }));
}

/** Bezeichnung zu einem Wert, z. B. „Gut“ */
export function bezeichnung(art: SkalenArt, wert: number | null): string {
  if (wert === null) return 'Noch nicht gewählt';
  return art === 'befinden' ? BEFINDEN_TEXT[wert - 1] : SCHMERZ_TEXT[wert - 1];
}

/**
 * Stimmung für den Smiley von -1 (sehr schlecht) bis +1 (sehr gut).
 * Achtung: bei Schmerz ist ein hoher Wert schlecht, deshalb umgedreht.
 */
export function stimmung(art: SkalenArt, wert: number | null): number {
  if (wert === null) return 0;
  // Bei beiden Skalen ist ein hoher Wert schlecht, deshalb jeweils umgedreht
  return (5.5 - wert) / 4.5;
}

/**
 * Werte in Anzeigereihenfolge von links nach rechts (links = gut).
 * Befinden und Schmerz: 1 … 10
 */
export function werteLinksNachRechts(art: SkalenArt): number[] {
  return art === 'befinden'
    ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
}
