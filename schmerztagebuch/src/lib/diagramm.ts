/*
  diagramm.ts – rechnet die Koordinaten für die Verlaufskurven aus.

  Warum eine eigene Datei? Die gleiche Rechnung wird zweimal gebraucht:
  einmal für die Kurve auf dem Bildschirm (SVG) und einmal für die Kurve im PDF.
  So sehen beide garantiert gleich aus. Hier wird nur gerechnet, nichts gezeichnet.

  Alle Werte der App gehen von 1 bis 10 (1 = am besten, 10 = am schlechtesten).
  Der Nullpunkt liegt unten links; y wächst nach unten (wie in SVG und im PDF-Bauer).
*/

export interface Punkt { zeit: number; wert: number }           // zeit = Millisekunden
export interface Reihe { name: string; farbe: string; punkte: Punkt[] }
export interface Strich { pos: number; text: string }            // Achsenbeschriftung
export interface Linie { name: string; farbe: string; punkte: { x: number; y: number }[] }

export interface Bild {
  breite: number; hoehe: number;
  x0: number; x1: number; y0: number; y1: number;   // Zeichenfläche (y0 = oben, y1 = unten)
  xStriche: Strich[];
  yStriche: Strich[];
  linien: Linie[];
}

/** Farben, die sich auch im Ausdruck gut unterscheiden lassen */
export const FARBEN = ['#2F6FB0', '#C2410C', '#2E7D32', '#6D28D9', '#0E7490', '#9D174D', '#854D0E', '#374151'];

const TAG = 86_400_000;

/** Datum kurz: „14.11.“ */
function kurz(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.`;
}

/**
 * Rechnet Achsen und Linien aus.
 * `rand` ist Platz für die Beschriftung links und unten.
 */
export function diagramm(
  reihen: Reihe[],
  breite: number,
  hoehe: number,
  o: { von?: number; bis?: number; rand?: { links: number; rechts: number; oben: number; unten: number } } = {},
): Bild {
  const rand = o.rand ?? { links: 26, rechts: 8, oben: 8, unten: 20 };
  const x0 = rand.links, x1 = breite - rand.rechts;
  const y0 = rand.oben, y1 = hoehe - rand.unten;

  const alle = reihen.flatMap((r) => r.punkte);
  const von = o.von ?? (alle.length ? Math.min(...alle.map((p) => p.zeit)) : Date.now() - 30 * TAG);
  let bis = o.bis ?? (alle.length ? Math.max(...alle.map((p) => p.zeit)) : Date.now());
  if (bis <= von) bis = von + TAG;   // ein einzelner Tag: trotzdem eine sichtbare Breite

  const xVon = (ms: number) => x0 + ((ms - von) / (bis - von)) * (x1 - x0);
  // Wert 1 unten, Wert 10 oben
  const yVon = (w: number) => y1 - ((Math.min(10, Math.max(1, w)) - 1) / 9) * (y1 - y0);

  // Y-Achse: 1, 4, 7, 10
  const yStriche: Strich[] = [1, 4, 7, 10].map((w) => ({ pos: yVon(w), text: String(w) }));

  // X-Achse: vier bis sechs Marken, je nach Breite
  const anzahl = Math.max(2, Math.min(6, Math.floor((x1 - x0) / 70)));
  const xStriche: Strich[] = [];
  for (let i = 0; i <= anzahl; i++) {
    const ms = von + ((bis - von) * i) / anzahl;
    xStriche.push({ pos: xVon(ms), text: kurz(ms) });
  }

  const linien: Linie[] = reihen.map((r) => ({
    name: r.name,
    farbe: r.farbe,
    punkte: [...r.punkte].sort((a, b) => a.zeit - b.zeit).map((p) => ({ x: xVon(p.zeit), y: yVon(p.wert) })),
  }));

  return { breite, hoehe, x0, x1, y0, y1, xStriche, yStriche, linien };
}
