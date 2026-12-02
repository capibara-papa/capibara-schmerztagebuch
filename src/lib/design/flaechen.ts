// flaechen.ts – Körperteile „wie aus einem Guss“ (Etappe E4, Wunsch 01.12.2026: „keine Salami-Scheiben“).
//
// Vorher lagen in den Detailansichten einzelne Kästchen/Platten im Körperumriss, mit Lücken dazwischen.
// Hier wird der GANZE Umriss lückenlos in Flächen aufgeteilt: Jeder Punkt gehört zu der Stelle, deren
// gezeichneter Form er am nächsten liegt (Voronoi-Aufteilung über viele Punkte je Form), danach werden die
// Teilstücke je Stelle zusammengefügt und genau am Körperumriss abgeschnitten.
// Ergebnis: zusammenhängende Flächen mit gemeinsamen Kanten – die Namen der Stellen bleiben unverändert.
//
// Reine Rechnung ohne Bildschirm: Die Punkte (Formen und Umriss) liefert der Aufrufer (Ansicht.svelte misst sie
// im Browser aus). Dadurch auch ohne Browser testbar.
import { Delaunay } from 'd3-delaunay';
import polygonClipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';

export type Pkt = [number, number];

/** Eine Gruppe = ein zusammenhängender Körperumriss (z. B. Knie vorn) mit den Stellen darin */
export interface Gruppe {
  umriss: Pkt[];                       // Umriss als Punktfolge (geschlossen)
  punkte: { p: Pkt; zone: number }[];  // Stützpunkte: Rand und Inneres jeder Stellen-Form
}

/** Punkte entfernen, die kaum von der Linie abweichen (Douglas-Peucker) – glättet treppige Kanten */
export function vereinfachen(ring: Pkt[], toleranz = 2): Pkt[] {
  if (ring.length < 4) return ring;
  const abstand = ([x, y]: Pkt, [x1, y1]: Pkt, [x2, y2]: Pkt) => {
    const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l)) : 0;
    return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
  };
  const behalten = new Array(ring.length).fill(false);
  behalten[0] = behalten[ring.length - 1] = true;
  const stapel: [number, number][] = [[0, ring.length - 1]];
  while (stapel.length) {
    const [a, b] = stapel.pop()!;
    let weit = -1, idx = -1;
    for (let i = a + 1; i < b; i++) { const d = abstand(ring[i], ring[a], ring[b]); if (d > weit) { weit = d; idx = i; } }
    if (weit > toleranz) { behalten[idx] = true; stapel.push([a, idx], [idx, b]); }
  }
  return ring.filter((_, i) => behalten[i]);
}

/** SVG-Pfad aus Polygonen (mehrere Teile möglich), leicht geglättet */
export function alsPfad(mp: MultiPolygon, glatt = 2): string {
  const r = (n: number) => Math.round(n * 10) / 10;
  return mp.map((poly) => poly.map((ring) => {
    const v = vereinfachen(ring as Pkt[], glatt);
    return 'M' + v.slice(0, -1).map(([x, y]) => `${r(x)},${r(y)}`).join('L') + 'Z';
  }).join('')).join('');
}

/**
 * Teilt jeden Umriss lückenlos auf die Stellen auf.
 * @returns je Stellen-Nummer die Fläche als Polygon(e); Stellen ohne Stützpunkte fehlen
 */
export function aufteilen(gruppen: Gruppe[]): Map<number, MultiPolygon> {
  const ergebnis = new Map<number, MultiPolygon>();
  for (const g of gruppen) {
    if (g.umriss.length < 3 || g.punkte.length === 0) continue;
    const xs = g.umriss.map((p) => p[0]), ys = g.umriss.map((p) => p[1]);
    const rand = 20;
    const kasten: [number, number, number, number] = [Math.min(...xs) - rand, Math.min(...ys) - rand, Math.max(...xs) + rand, Math.max(...ys) + rand];
    const umriss: Polygon = [[...g.umriss, g.umriss[0]]];

    // Nur eine Stelle in diesem Umriss: sie bekommt den ganzen Umriss
    const zonen = [...new Set(g.punkte.map((q) => q.zone))];
    if (zonen.length === 1) { dazu(ergebnis, zonen[0], [umriss]); continue; }

    const voronoi = Delaunay.from(g.punkte.map((q) => q.p)).voronoi(kasten);
    const zellen = new Map<number, Polygon[]>();
    g.punkte.forEach((q, i) => {
      const zelle = voronoi.cellPolygon(i);
      if (!zelle) return;
      (zellen.get(q.zone) ?? zellen.set(q.zone, []).get(q.zone)!).push([zelle as Pkt[]]);
    });
    for (const [zone, teile] of zellen) {
      try {
        const vereint = polygonClipping.union(teile[0], ...teile.slice(1));
        const geschnitten = polygonClipping.intersection(vereint, umriss);
        if (geschnitten.length) dazu(ergebnis, zone, geschnitten);
      } catch { /* sehr selten: Rechenungenauigkeit – Stelle behält dann ihre gezeichnete Form */ }
    }
  }
  return ergebnis;
}

function dazu(m: Map<number, MultiPolygon>, zone: number, teil: MultiPolygon): void {
  const alt = m.get(zone);
  m.set(zone, alt ? polygonClipping.union(alt, teil) : teil);
}
