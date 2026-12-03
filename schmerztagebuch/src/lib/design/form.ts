// form.ts – alle Zeichenhelfer für die Detail- und Tiefenansichten an EINER Stelle.
// Jeder Helfer liefert einen SVG-Pfad (Text) oder rechnet Punkte um. Reine Rechnung, keine Oberfläche.
// (Vorher doppelt in anatomie.ts und orthopaedie.ts; zusammengeführt ohne Änderung am Ergebnis.)
//
//   E    Ellipse                     R    abgerundetes Rechteck
//   G    Form durch Punkte (Zonen eckig-rund, Umrisse weich)
//   W    weiche, geschlossene Form (Catmull-Rom, alle Werte gerundet)
//   L    offene, weiche Linie        B    Band entlang einer Mittellinie
//   Ring Ringstück um einen Mittelpunkt
//   V    Punkte waagerecht verschieben   S    Punkte spiegeln
//   glatt  symmetrischer Umriss (Finger/Zehen)   falte  gebogene Gelenkfalte   bogenband  gewölbtes Glied

/** Ein Punkt [x, y] */
export type P = [number, number];

/** Zahl auf eine Nachkommastelle als Text */
export const f = (v: number) => v.toFixed(1);

/** Ellipse als Pfad */
export const E = (cx: number, cy: number, rx: number, ry = rx) =>
  `M${cx - rx},${cy} a${rx},${ry} 0 1,0 ${2 * rx},0 a${rx},${ry} 0 1,0 ${-2 * rx},0Z`;

/** Abgerundetes Rechteck als Pfad */
export const R = (x: number, y: number, w: number, h: number, r = 8) =>
  `M${x + r},${y} h${w - 2 * r} a${r},${r} 0 0 1 ${r},${r} v${h - 2 * r} a${r},${r} 0 0 1 ${-r},${r} h${-(w - 2 * r)} a${r},${r} 0 0 1 ${-r},${-r} v${-(h - 2 * r)} a${r},${r} 0 0 1 ${r},${-r}Z`;

/**
 * Geschlossene Form durch Punkte.
 * • Bis 5 Ecken (Zonen): gerade Kanten mit abgerundeten Ecken. Die Rundung liegt
 *   immer innerhalb der Ecke, die Form wird also nie größer als die Punkte vorgeben.
 * • Mehr Ecken (Umrisse): weiche Kurve durch alle Punkte (Catmull-Rom).
 */
export function G(p: P[], radius = 10): string {
  const n = p.length;
  if (n <= 5) {
    // Punkt auf der Strecke von a nach b im Abstand r von a
    const hin = (a: P, b: P, r: number): P => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [a[0] + ((b[0] - a[0]) * r) / l, a[1] + ((b[1] - a[1]) * r) / l];
    };
    let d = '';
    for (let i = 0; i < n; i++) {
      const vor = p[(i - 1 + n) % n], ecke = p[i], nach = p[(i + 1) % n];
      // Rundung höchstens ein Drittel der kürzeren angrenzenden Kante
      const r = Math.min(radius,
        Math.hypot(ecke[0] - vor[0], ecke[1] - vor[1]) / 3,
        Math.hypot(nach[0] - ecke[0], nach[1] - ecke[1]) / 3);
      const a = hin(ecke, vor, r), b = hin(ecke, nach, r);
      d += `${i === 0 ? 'M' : 'L'}${f(a[0])},${f(a[1])} Q${ecke[0]},${ecke[1]} ${f(b[0])},${f(b[1])} `;
    }
    return d + 'Z';
  }
  // Anders als W: der Startpunkt bleibt ungerundet (so war es schon immer – Bilder bleiben gleich)
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`;
  }
  return d + 'Z';
}

/** Weiche, geschlossene Form durch alle Punkte (Catmull-Rom) */
export function W(p: P[]): string {
  const n = p.length;
  let d = `M${f(p[0][0])},${f(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`;
  }
  return d + 'Z';
}

/** Offene, weiche Linie durch Punkte (für Zeichenlinien) */
export function L(p: P[]): string {
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(i - 1, 0)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(i + 2, p.length - 1)];
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${p2[0]},${p2[1]}`;
  }
  return d;
}

/** Punkte waagerecht verschieben (für Ansichten nebeneinander) */
export const V = (p: P[], dx: number) => p.map(([x, y]) => [x + dx, y] as P);

/** Punkte an x = mitte spiegeln (Standard: Mitte einer 300 breiten Teilansicht) */
export const S = (p: P[], mitte = 150) => p.map(([x, y]) => [2 * mitte - x, y] as P);

/**
 * Band: ein Streifen entlang einer Mittellinie (für Sehnen, Bänder, Knochenschäfte).
 * breite: eine Zahl oder je Punkt eine Breite (z. B. Sehne wird zum Muskel hin breiter).
 */
export function B(mitte: P[], breite: number | number[]): string {
  const n = mitte.length, li: P[] = [], re: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = mitte[Math.max(i - 1, 0)], b = mitte[Math.min(i + 1, n - 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; // Normale zur Laufrichtung
    const h = (typeof breite === 'number' ? breite : breite[i]) / 2;
    li.push([mitte[i][0] + nx * h, mitte[i][1] + ny * h]);
    re.push([mitte[i][0] - nx * h, mitte[i][1] - ny * h]);
  }
  return W([...li, ...re.reverse()]);
}

/** Ringstück um einen Mittelpunkt (Winkel in Grad, 0° = oben, im Uhrzeigersinn) – z. B. Sehnenmanschette, Gelenklippe */
export function Ring(cx: number, cy: number, r1: number, r2: number, von: number, bis: number, ry = 1): string {
  const pt = (r: number, w: number): P => [cx + r * Math.sin((w * Math.PI) / 180), cy - r * ry * Math.cos((w * Math.PI) / 180)];
  const [a, b, c, e] = [pt(r2, von), pt(r2, bis), pt(r1, bis), pt(r1, von)];
  const gross = bis - von > 180 ? 1 : 0;
  return `M${f(a[0])},${f(a[1])} A${r2},${r2 * ry} 0 ${gross} 1 ${f(b[0])},${f(b[1])} L${f(c[0])},${f(c[1])} A${r1},${r1 * ry} 0 ${gross} 0 ${f(e[0])},${f(e[1])}Z`;
}

/** Weicher Umriss für Finger/Daumen/Zehen: rechte Seite von oben nach unten angeben, links wird gespiegelt (Mitte m) */
export const glatt = (rechts: P[], m = 80): P[] => [...rechts, ...rechts.slice(1).reverse().map(([x, y]) => [2 * m - x, y] as P)];
/** Gebogene Gelenkfalte (leicht nach unten gewölbt) von x1 bis x2 auf Höhe y */
export const falte = (x1: number, x2: number, y: number, bogen = 6) => `M${x1},${y} Q${(x1 + x2) / 2},${y + bogen} ${x2},${y}`;
/** Gebogenes Band zwischen yOben und yUnten (Ober- und Unterkante wie eine Gelenkfalte gewölbt) – Finger-/Zehenglieder */
export const bogenband = (x1: number, x2: number, yOben: number, yUnten: number, bogen = 14) =>
  `M${x1},${yOben} Q${(x1 + x2) / 2},${yOben + bogen} ${x2},${yOben} L${x2},${yUnten} Q${(x1 + x2) / 2},${yUnten + bogen} ${x1},${yUnten}Z`;
