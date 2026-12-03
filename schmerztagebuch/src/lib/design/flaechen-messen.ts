// flaechen-messen.ts – misst die gezeichneten Formen einer Ansicht im Browser aus und teilt den Umriss auf
// (design/flaechen.ts). Genutzt
//   • beim Bauen: test/flaechen-vorberechnen.mjs rechnet alle Außenansichten fein voraus → flaechen-daten.json
//   • in der App nur als Ersatz, falls für eine Ansicht keine (passenden) vorberechneten Daten da sind.
// Die Messung braucht SVG-Funktionen des Browsers (Länge eines Pfades, Punkt-in-Fläche) – deshalb wird
// kurz ein unsichtbares SVG angelegt und danach wieder entfernt.
import { aufteilen, alsPfad, type Gruppe, type Pkt } from './flaechen';
import type { Ansicht, AZone } from './typen';

/** Wie fein gemessen wird: Abstand der Randpunkte (kleiner = genauer, langsamer) */
export interface Dichte { rand: number; randMax: number; umriss: number; umrissMax: number; innenTeiler: number; glatt: number }
export const SCHNELL: Dichte = { rand: 2.5, randMax: 140, umriss: 2, umrissMax: 400, innenTeiler: 5, glatt: 2 };
export const FEIN: Dichte = { rand: 1.2, randMax: 400, umriss: 1, umrissMax: 1200, innenTeiler: 8, glatt: 1.6 };

/** Außenansicht ohne Gewebe-Strukturen → wird „aus einem Guss“ aufgeteilt */
export const istGuss = (a: Ansicht): boolean => !a.zonen.some((z) => z.gewebe) && !(a.bild ?? []).length;

/** Prüfwert der Zeichnung (Umriss + Formen + Namen) – erkennt veraltete vorberechnete Daten */
export function zeichnungsPruefwert(a: Ansicht, zonen: AZone[]): string {
  let h = 2166136261;
  for (const t of [...a.umriss, ...zonen.map((z) => z.name + '|' + z.d)]) for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/** Misst die Ansicht aus und liefert je Stellen-Name den Pfad der neuen Fläche (oder null bei Fehler) */
export function messen(a: Ansicht, zonen: AZone[], dichte: Dichte = SCHNELL): Record<string, string> | null {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', a.box.join(' '));
  svg.setAttribute('style', 'position:absolute;left:-9999px;top:0;width:400px;height:400px;visibility:hidden');
  const pfad = (d: string) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.appendChild(p); return p; };
  document.body.appendChild(svg);
  try {
    const umrisse = a.umriss.map(pfad);
    const formen = zonen.map((z) => pfad(z.d));
    const randpunkte = (p: SVGPathElement, abstand: number, hoechstens: number): Pkt[] => {
      const laenge = p.getTotalLength(), n = Math.max(12, Math.min(hoechstens, Math.round(laenge / abstand)));
      return Array.from({ length: n }, (_, i) => { const q = p.getPointAtLength((i / n) * laenge); return [q.x, q.y] as Pkt; });
    };
    const innen = (p: SVGPathElement, x: number, y: number) => p.isPointInFill(new DOMPoint(x, y));
    const gruppen: Gruppe[] = umrisse.map((u) => ({ umriss: randpunkte(u, dichte.umriss, dichte.umrissMax), punkte: [] }));
    formen.forEach((f, nr) => {
      const b = f.getBBox();
      const pkt: Pkt[] = randpunkte(f, dichte.rand, dichte.randMax);
      const schritt = Math.max(1.5, Math.min(b.width, b.height) / dichte.innenTeiler);
      for (let x = b.x + schritt / 2; x < b.x + b.width; x += schritt)
        for (let y = b.y + schritt / 2; y < b.y + b.height; y += schritt) if (innen(f, x, y)) pkt.push([x, y]);
      // Zu welchem Umriss gehört die Stelle? (Ansichten mit „vorn“ und „hinten“ nebeneinander)
      const mitte = pkt.find(([x, y]) => innen(f, x, y)) ?? [b.x + b.width / 2, b.y + b.height / 2];
      let g = umrisse.findIndex((u) => innen(u, mitte[0], mitte[1]));
      if (g < 0) g = 0;
      // Punkte, die in einer ANDEREN Form liegen (Überlappung), weglassen – sonst verzahnen sich die Kanten
      const frei = pkt.filter((p) => !formen.some((andere, k) => k !== nr && innen(andere, p[0], p[1])));
      // Liegt eine Stelle ganz unter einer anderen Form (z. B. Innenknöchel), behält sie ihre eigenen Punkte
      for (const p of frei.length ? frei : pkt) gruppen[g].punkte.push({ p, zone: nr });
    });
    const flaechen = aufteilen(gruppen);
    const aus: Record<string, string> = {};
    zonen.forEach((z, nr) => { const f = flaechen.get(nr); if (f) aus[z.name] = alsPfad(f, dichte.glatt); });
    return aus;
  } catch {
    return null;
  } finally {
    svg.remove();
  }
}
