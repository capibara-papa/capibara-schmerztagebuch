// kopf3d-netz.ts – feine, glatte Netze für die 3D-Ansicht von Kopf und Gehirn (Paket B2, 14.12.2026).
//
// Baut aus denselben Formfunktionen wie das grobe Modell (KOERPER in kopf3d.ts) feine Dreiecksnetze:
//   • Form: der Abstand zur Körpermitte wird über wenige Nachbarpunkte gemittelt → harte Stufen der
//     Formfunktion (Schläfen-Wölbung, Ende der Längsfurche) werden sanft; an den Polen wird über den
//     ganzen kleinen Ring gemittelt (sonst „Stern“, weil die Windungen dort vom Winkel abhängen).
//   • Großhirn: feine Windungen per Rauschen, NUR nach innen (höchstens 2 %), damit der Umriss
//     beim Antippen (unsichtbares Grobnetz) gleich bleibt. Kleinhirn: Rillen aus der Formfunktion,
//     dazu eine leichte Mittelfurche. Hirnstamm: Brücken-Wulst vorn, nach unten verjüngt.
//   • Farben: Anteil jedes Hirnbereichs je Eckpunkt (Mittel über die Nachbarpunkte) → weiche Ränder.
//   • Schatten in Furchen („Hohlraum“): Eckpunkte, die tiefer liegen als ihre Umgebung, werden dunkler.
//   • Gehirn-Teile ragen nie über die Grob-Form hinaus (weiche Obergrenze), sonst träfe ein Tippen auf den
//     sichtbaren Rand ins Leere. Längsfurche läuft hinten weich aus (kein „Knoten“).
//   • Kopfhülle: statt der runden Nasen-Kappe der Grob-Form eine schmale, keilförmige Nase (14.12.2026).
// Reine Zahlenfelder ohne three.js; einmal berechnet und dann zwischengespeichert.
// Reine Zeichnung zum Zeigen einer Stelle – keine Diagnose.

import { KOERPER, REGIONEN, type Koerper, type V3 } from './kopf3d';

/** Ein fertiges Netz als Zahlenfelder (für BufferGeometry) */
export interface Netzdaten {
  position: Float32Array;  // x, y, z je Eckpunkt
  normal: Float32Array;    // Richtung nach außen je Eckpunkt (geglättet)
  index: Uint32Array;      // je Dreieck drei Eckpunkt-Nummern (Vorderseite außen)
}
/** Gehirn: Netz plus Bereichsanteile und Furchenschatten je Eckpunkt */
export interface Hirnnetz extends Netzdaten {
  anteil: Uint8Array;      // je Eckpunkt × Bereich (Reihenfolge BEREICHE): Anteil 0…ANTEIL_VOLL (Summe ≈ voll)
  hohl: Float32Array;      // Furchenschatten je Eckpunkt: 1 = frei, kleiner = tiefer in einer Furche
}

/** Reihenfolge der Bereiche in Hirnnetz.anteil (wie in der Legende) */
export const BEREICHE = Object.keys(REGIONEN);
/** Wert für „ganz dieser Bereich“ in Hirnnetz.anteil */
export const ANTEIL_VOLL = 255;

// ---------- kleine Vektor-Helfer ----------
const einheit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Richtung aus Winkeln (wie netz() in kopf3d.ts): t = von oben nach unten, f = rundherum */
const richtung = (t: number, f: number): V3 => [Math.sin(t) * Math.sin(f), Math.cos(t), Math.sin(t) * Math.cos(f)];

// ---------- Rauschen (Gradientenrauschen, feste Zufallsfolge → immer dasselbe Gehirn) ----------
const PERM = (() => {
  const p = Array.from({ length: 256 }, (_, i) => i);
  let s = 20261214; // fester Startwert
  for (let i = 255; i > 0; i--) { s = (s * 1664525 + 1013904223) >>> 0; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; }
  return Uint8Array.from([...p, ...p]);
})();
const glatt = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
function grad(h: number, x: number, y: number, z: number) {
  const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
}
/** Rauschwert etwa −1…1 an einem Raumpunkt */
function rauschen(x: number, y: number, z: number): number {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
  x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
  const u = glatt(x), v = glatt(y), w = glatt(z);
  const A = PERM[X] + Y, AA = PERM[A] + Z, AB = PERM[A + 1] + Z, B = PERM[X + 1] + Y, BA = PERM[B] + Z, BB = PERM[B + 1] + Z;
  const l = (a: number, b: number, t: number) => a + t * (b - a);
  return l(
    l(l(grad(PERM[AA] & 15, x, y, z), grad(PERM[BA] & 15, x - 1, y, z), u), l(grad(PERM[AB] & 15, x, y - 1, z), grad(PERM[BB] & 15, x - 1, y - 1, z), u), v),
    l(l(grad(PERM[AA + 1] & 15, x, y, z - 1), grad(PERM[BA + 1] & 15, x - 1, y, z - 1), u), l(grad(PERM[AB + 1] & 15, x, y - 1, z - 1), grad(PERM[BB + 1] & 15, x - 1, y - 1, z - 1), u), v),
    w);
}
/** Furchen-Stärke 0…1: schmale Rinnen dort, wo das Rauschen durch null geht (2 Oktaven) */
function furche(d: V3): number {
  let summe = 0;
  for (const [fq, gew] of [[3.1, 0.65], [6.4, 0.35]]) {
    const n = rauschen(d[0] * fq * 0.7 + 11.3, d[1] * fq * 0.6 + 5.1, d[2] * fq * 0.86 + 2.7);
    summe += gew * Math.max(0, 1 - Math.abs(n) * 5.5) ** 2; // nur nahe null → schmale Rinne
  }
  return summe;
}

// ---------- Nachbearbeitung je Körper (Punkt relativ zur Körpermitte, Richtung d) ----------
type Feinform = (p: V3, d: V3) => V3;
const skal = (p: V3, s: number): V3 => [p[0] * s, p[1] * s, p[2] * s];

/** Großhirn: feine Windungen nur nach innen, höchstens 2 % */
const grossFein: Feinform = (p, d) => skal(p, 1 - 0.02 * furche(d));
/** Kleinhirn: leichte Mittelfurche hinten zwischen den beiden Hälften (nur nach innen) */
const kleinFein: Feinform = (p, d) => skal(p, 1 - 0.035 * Math.exp(-((d[0] / 0.13) ** 2)) * Math.max(0, -d[2]));
/** Hirnstamm: Brücken-Wulst vorn oben, darunter gleichmäßig schlank (statt Spitze) und nach unten verjüngt */
const stammFein: Feinform = (p, d) => {
  const bruecke = Math.exp(-(((d[1] - 0.32) / 0.24) ** 2));          // Wulst im oberen Drittel
  const rund = d[1] < 0 ? Math.min(1.9, Math.max(0.03, 1 - d[1] * d[1]) ** -0.32) : 1; // eher Walze als Ei
  const unten = d[1] < 0 ? 1 - 0.3 * -d[1] : 1;                        // nach unten schmaler
  const breit = (0.9 + 0.32 * bruecke) * unten * rund;
  const vorn = d[2] > 0 ? 1 + 0.55 * bruecke * d[2] : 1;               // Wulst wölbt sich nach vorn
  return [p[0] * breit, p[1], p[2] * breit * vorn];
};

/** sanfter Übergang 0…1 zwischen a und b (stetig, ohne Knick an den Enden) */
const sanft = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Großhirn vor dem Glätten: die Längsfurche endet in der Grob-Form bei d[1] = −0,3 hart (→ „Knoten“ hinten).
 * Hier läuft sie bis −0,45 weich aus (flacher und breiter, schluckt die mittige Windung) – nur nach innen (Faktor ≤ 1).
 */
const grossVor = (d: V3) => {
  if (d[1] > -0.3 || d[1] < -0.45) return 1;
  const w = sanft(-0.45, -0.3, d[1]);           // 1 am Ende der Grob-Furche … 0 bei −0,45
  const breite = 0.075 * (1.8 - 0.8 * w);        // wird flacher und breiter → schluckt die Windung in der Mitte
  return 1 - 0.17 * w ** 0.6 * Math.exp(-((d[0] / breite) ** 2));
};

// Richtung der Nase wie in kopf3d.ts (dort nicht exportiert; Wert muss gleich bleiben)
const NASE = einheit([0, -0.22, 0.98]);
/** Kopfhülle vor dem Glätten: die runde Nasen-Kappe der Grob-Form herausrechnen (Nase kommt in kopfFein neu) */
const kopfVor = (d: V3) => 1 / (1 + 0.2 * Math.exp(-(1 - (d[0] * NASE[0] + d[1] * NASE[1] + d[2] * NASE[2])) / 0.012));
/**
 * Kopfhülle: Nase als Höhenfeld auf dem Gesicht (nach außen geschoben) – schmaler Rücken von der Stirn
 * bis zur Spitze, keilförmig, Spitze leicht nach unten, sanfte Nasenflügel. Nur Orientierung, nicht antippbar.
 */
const kopfFein: Feinform = (p, d) => {
  if (d[2] < 0.5) return p;
  const X = p[0], Y = p[1] + KOERPER.kopf.mittelpunkt[1];  // Lage auf der Hülle (seitlich, Höhe)
  const wurzel = -0.03, spitze = -0.33;                     // Nasenwurzel (zwischen den Augen) und Spitze
  const u = Math.min(1, Math.max(0, (wurzel - Y) / (wurzel - spitze))); // 0 = Wurzel … 1 = Spitze
  // Nasenrücken steigt zur Spitze (oben läuft er in die Stirn aus), unten rundet die Unterseite die Spitze ab
  const lang = Math.min(1.3, Math.max(0, (wurzel - Y) / (wurzel - spitze)));
  const ruecken = Y > wurzel ? 0.02 * (1 - sanft(wurzel, wurzel + 0.12, Y)) : 0.02 + 0.15 * lang ** 1.5;
  const v = Math.min(1, Math.max(0, (spitze + 0.025 - Y) / 0.1));
  const hoehe = ruecken * (1 - v * v) ** 0.7;
  const breite = 0.034 + 0.024 * u + 0.01 * sanft(spitze + 0.02, spitze - 0.05, Y); // oben schmal, Spitze etwas breiter
  const keil = 1 - sanft(0, 1, Math.abs(X) / breite);                           // Querschnitt: Keil mit rundem Grat
  const fluegel = 0.04 * Math.exp(-(((Math.abs(X) - 0.058) / 0.03) ** 2)) * Math.exp(-(((Y - spitze + 0.035) / 0.032) ** 2));
  const h = (hoehe * keil + fluegel) * sanft(0.5, 0.75, d[2]);                  // nur vorn im Gesicht
  return skal(p, 1 + h / (Math.hypot(p[0], p[1], p[2]) || 1));
};

/**
 * Abstand der Grob-Form (KOERPER) zur Körpermitte in Richtung u. Gesucht wird die Richtung d, deren
 * Formpunkt genau auf u liegt; Start bei d0 (mit dessen Winkeln t0/f0). Die Korrektur rechnet die
 * Achsen-Maßstäbe heraus, dadurch genügen wenige Schritte.
 */
function grobRadius(k: Koerper, u: V3, d0: V3, t0: number, f0: number): number {
  const c = k.mittelpunkt, s = massstab(k);
  const zuS = (w: V3) => einheit([w[0] / s[0], w[1] / s[1], w[2] / s[2]]);
  let d = d0, t = t0, f = f0, l = 0;
  for (let n = 0; n < 40; n++) {
    const p = k.form(d, t, f), q: V3 = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
    l = Math.hypot(q[0], q[1], q[2]) || 1e-9;
    const w: V3 = [q[0] / l, q[1] / l, q[2] / l];
    if (1 - (w[0] * u[0] + w[1] * u[1] + w[2] * u[2]) < 1e-13) break;
    const a = zuS(u), b = zuS(w);
    d = einheit([d[0] + a[0] - b[0], d[1] + a[1] - b[1], d[2] + a[2] - b[2]]);
    t = Math.acos(Math.max(-1, Math.min(1, d[1]))); f = Math.atan2(d[0], d[2]);
  }
  return l;
}
/** ungefähre Halbachsen eines Körpers (für grobRadius), einmal je Körper */
const massstaebe = new Map<Koerper, V3>();
function massstab(k: Koerper): V3 {
  let s = massstaebe.get(k);
  if (!s) {
    const ax = (d: V3, i: number) => Math.abs(k.form(d, Math.acos(d[1]), Math.atan2(d[0], d[2]))[i] - k.mittelpunkt[i]) || 1;
    s = [ax([1, 0, 0], 0), ax([0, 1, 0], 1), ax([0, 0, 1], 2)];
    massstaebe.set(k, s);
  }
  return s;
}
/** weiche Obergrenze: bis 0,98 unverändert, darüber sanft gegen 1 (nie darüber) */
const deckel = (x: number) => (x <= 0.98 ? x : 0.98 + 0.02 * Math.tanh((x - 0.98) / 0.02));

/**
 * Bauplan eines feinen Körpers: Ringe, Spalten, Glättungsradius (Bogenmaß), Nachbearbeitung;
 * vor = Faktor auf den Abstand vor dem Glätten; innen = nie über die Grob-Form hinaus (Treffer bleiben stimmig)
 */
interface Fein { k: Koerper; nu: number; nv: number; glaett: number; nach?: Feinform; vor?: (d: V3) => number; innen?: boolean }

/**
 * Kastenmittel auf dem Gitter (nu+1)×(nv+1): je Ring ±Spalten (mit Umlauf, Spalte nv = Spalte 0),
 * dann ±hi Ringe (am Rand abgeschnitten). Die Spaltenzahl folgt dem Radius im Bogenmaß: nahe den
 * Polen sind die Ringe winzig → dort wird über viele Spalten bis zum ganzen Ring gemittelt.
 */
function kasten(w: Float32Array, nu: number, nv: number, rad: number): Float32Array {
  const zeile = nv + 1, h = new Float32Array(w.length), aus = new Float32Array(w.length);
  const hi = Math.max(0, Math.round(rad / (Math.PI / nu)));
  for (let i = 0; i <= nu; i++) {
    const o = i * zeile, sinT = Math.max(1e-3, Math.sin((Math.PI * i) / nu));
    const hj = Math.min(Math.floor(nv / 2) - 1, Math.round(rad / ((2 * Math.PI / nv) * sinT)));
    let s = 0;
    for (let k = -hj; k <= hj; k++) s += w[o + ((k + nv) % nv)];
    for (let j = 0; j < nv; j++) {          // gleitendes Fenster
      h[o + j] = s / (2 * hj + 1);
      s += w[o + ((j + hj + 1) % nv)] - w[o + ((j - hj + nv) % nv)];
    }
    h[o + nv] = h[o];
  }
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    let s = 0, z = 0;
    for (let k = Math.max(0, i - hi); k <= Math.min(nu, i + hi); k++) { s += h[k * zeile + j]; z++; }
    aus[i * zeile + j] = s / z;
  }
  return aus;
}

/** Ein Körper als feines Gitter: Punkte (nu+1)×(nv+1) und die Richtung je Punkt */
function gitter(b: Fein): { pos: Float32Array; dir: Float32Array } {
  const { k, nu, nv } = b, c = k.mittelpunkt, anz = (nu + 1) * (nv + 1);
  const roh = new Float32Array(anz * 3), abst = new Float32Array(anz), dir = new Float32Array(anz * 3);
  const grobAbst = new Float64Array(anz); // Abstand der unveränderten Grob-Form (für „innen“)
  // 1. Formfunktion einmal je Gitterpunkt
  for (let i = 0; i <= nu; i++) {
    const t = (Math.PI * i) / nu;
    for (let j = 0; j <= nv; j++) {
      const f = (2 * Math.PI * j) / nv, v = i * (nv + 1) + j, d = richtung(t, f), p = k.form(d, t, f);
      grobAbst[v] = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]);
      const s = b.vor ? b.vor(d) : 1; // eigene Feinheiten vor dem Glätten (Furchen-Auslauf, Nase entfernen)
      const q = [(p[0] - c[0]) * s, (p[1] - c[1]) * s, (p[2] - c[2]) * s];
      abst[v] = Math.hypot(q[0], q[1], q[2]) || 1e-6;
      roh.set(q, v * 3); dir.set(d, v * 3);
    }
  }
  // 2. Abstand zur Mitte glätten (die Richtung bleibt) → Stufen werden zu Rampen
  const glatt = b.glaett > 0 ? kasten(abst, nu, nv, b.glaett) : abst;
  const pos = new Float32Array(anz * 3);
  for (let v = 0; v < anz; v++) {
    const s = glatt[v] / abst[v], d: V3 = [dir[v * 3], dir[v * 3 + 1], dir[v * 3 + 2]];
    let q: V3 = [roh[v * 3] * s, roh[v * 3 + 1] * s, roh[v * 3 + 2] * s];
    if (b.nach) q = b.nach(q, d);
    if (b.innen) {
      // 3. nie über die Grob-Form hinaus: Abstand mit dem der Grob-Form in derselben Richtung vergleichen
      const l = Math.hypot(q[0], q[1], q[2]) || 1e-9, i = Math.floor(v / (nv + 1)), j = v % (nv + 1);
      const r0 = roh.subarray(v * 3, v * 3 + 3), l0 = Math.hypot(r0[0], r0[1], r0[2]) || 1e-9;
      const gleich = (q[0] * r0[0] + q[1] * r0[1] + q[2] * r0[2]) / (l * l0) > 1 - 1e-12; // Richtung unverändert?
      const R = gleich ? grobAbst[v] : grobRadius(k, [q[0] / l, q[1] / l, q[2] / l], d, (Math.PI * i) / nu, (2 * Math.PI * j) / nv);
      q = skal(q, (deckel(l / R) * R) / l);
    }
    pos.set([q[0] + c[0], q[1] + c[1], q[2] + c[2]], v * 3);
  }
  return { pos, dir };
}

/** Dreiecke des Gitters (Vorderseite außen), Startnummer für zusammengesetzte Netze */
function dreiecke(nu: number, nv: number, start: number, idx: number[] = []): number[] {
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = start + i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1;
    if (i > 0) idx.push(a, d, b);       // oberstes Band: Dreieck wäre am Pol flach → weglassen
    if (i < nu - 1) idx.push(a, c, d);  // unterstes Band ebenso
  }
  return idx;
}

/** Normalen: Flächenrichtungen aufsummieren, Naht (Spalte 0 = Spalte nv) und Pole zusammenführen */
function normalen(pos: Float32Array, idx: ArrayLike<number>, teile: { nu: number; nv: number; start: number }[]): Float32Array {
  const n = new Float32Array(pos.length);
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const e of [a, b, c]) { n[e] += nx; n[e + 1] += ny; n[e + 2] += nz; }
  }
  const vereinen = (liste: number[]) => {
    const s = [0, 0, 0];
    for (const v of liste) for (let x = 0; x < 3; x++) s[x] += n[v * 3 + x];
    for (const v of liste) n.set(s, v * 3);
  };
  for (const { nu, nv, start } of teile) {
    for (let i = 0; i <= nu; i++) vereinen([start + i * (nv + 1), start + i * (nv + 1) + nv]);
    for (const i of [0, nu]) vereinen(Array.from({ length: nv + 1 }, (_, j) => start + i * (nv + 1) + j));
  }
  for (let v = 0; v < n.length; v += 3) {
    const l = Math.hypot(n[v], n[v + 1], n[v + 2]) || 1;
    n[v] /= l; n[v + 1] /= l; n[v + 2] /= l;
  }
  return n;
}

/** Furchenschatten: Abstand zur Mitte mit dem Mittel der Umgebung vergleichen (tiefer = dunkler) */
function hohlraum(pos: Float32Array, nu: number, nv: number, c: V3, staerke: number): Float32Array {
  const anz = (nu + 1) * (nv + 1), r = new Float32Array(anz), m = new Float32Array(anz);
  for (let v = 0; v < anz; v++) r[v] = Math.hypot(pos[v * 3] - c[0], pos[v * 3 + 1] - c[1], pos[v * 3 + 2] - c[2]);
  const umgebung = kasten(r, nu, nv, 0.06);
  for (let v = 0; v < anz; v++) m[v] = 1 - Math.min(0.4, Math.max(0, (umgebung[v] - r[v]) / umgebung[v]) * staerke);
  return m;
}

// ---------- Die feinen Baupläne ----------
const FEIN = {
  gross: { k: KOERPER.gross, nu: 160, nv: 240, glaett: 0.035, nach: grossFein, vor: grossVor, innen: true } as Fein,
  klein: { k: KOERPER.klein, nu: 120, nv: 120, glaett: 0.08, nach: kleinFein, innen: true } as Fein, // Rillen etwa ein Drittel so tief
  stamm: { k: KOERPER.stamm, nu: 48, nv: 64, glaett: 0.06, nach: stammFein, innen: true } as Fein,
  // Kopfhülle feiner als früher, damit die schmale Nase sauber aussieht
  kopf: { k: KOERPER.kopf, nu: 128, nv: 320, glaett: 0.05, vor: kopfVor, nach: kopfFein } as Fein,
};

/** Für Tests: Baupläne der Gehirn-Teile in der Reihenfolge im Hirnnetz (Großhirn, Kleinhirn, Hirnstamm) */
export const hirnTeile = (): readonly { k: Koerper; nu: number; nv: number }[] => [FEIN.gross, FEIN.klein, FEIN.stamm];

/** Bereichsanteile je Eckpunkt: Bereich je Gitterpunkt bestimmen, dann je Bereich über die Nachbarn mitteln */
function anteile(b: Fein, dir: Float32Array, ziel: Uint8Array, start: number) {
  const nr = BEREICHE.length, anz = dir.length / 3;
  const nummer = new Uint8Array(anz);
  for (let v = 0; v < anz; v++) nummer[v] = BEREICHE.indexOf(b.k.bereich([dir[v * 3], dir[v * 3 + 1], dir[v * 3 + 2]]).region);
  for (let k = 0; k < nr; k++) {
    if (!nummer.includes(k)) continue;
    const ja = new Float32Array(anz);
    for (let v = 0; v < anz; v++) ja[v] = nummer[v] === k ? 1 : 0;
    const weich = kasten(ja, b.nu, b.nv, 0.05);
    for (let v = 0; v < anz; v++) ziel[(start + v) * nr + k] = Math.round(weich[v] * ANTEIL_VOLL);
  }
}

/** Gehirn (Großhirn + Kleinhirn + Hirnstamm) als ein Netz */
function hirnBauen(): Hirnnetz {
  const teile = [FEIN.gross, FEIN.klein, FEIN.stamm];
  const gitterListe = teile.map(gitter);
  const anz = gitterListe.reduce((s, g) => s + g.dir.length / 3, 0);
  const position = new Float32Array(anz * 3), hohl = new Float32Array(anz), anteil = new Uint8Array(anz * BEREICHE.length);
  const idx: number[] = [], lage: { nu: number; nv: number; start: number }[] = [];
  let start = 0;
  teile.forEach((b, k) => {
    const g = gitterListe[k];
    position.set(g.pos, start * 3);
    hohl.set(hohlraum(g.pos, b.nu, b.nv, b.k.mittelpunkt, k === 0 ? 7 : 4), start);
    anteile(b, g.dir, anteil, start);
    dreiecke(b.nu, b.nv, start, idx); // hängt an (kein ...-Ausbreiten: zu viele Werte)
    lage.push({ nu: b.nu, nv: b.nv, start });
    start += g.dir.length / 3;
  });
  const index = Uint32Array.from(idx);
  return { position, index, normal: normalen(position, index, lage), anteil, hohl };
}

/** Kopfhülle als glattes Netz */
function kopfBauen(): Netzdaten {
  const b = FEIN.kopf, g = gitter(b), index = Uint32Array.from(dreiecke(b.nu, b.nv, 0));
  return { position: g.pos, index, normal: normalen(g.pos, index, [{ nu: b.nu, nv: b.nv, start: 0 }]) };
}

let speicher: { hirn: Hirnnetz; kopf: Netzdaten; ms: number } | null = null;

/** Feine Netze – beim ersten Aufruf berechnet (Dauer in ms), danach aus dem Zwischenspeicher */
export function feinModell(): { hirn: Hirnnetz; kopf: Netzdaten; ms: number } {
  if (!speicher) {
    const t0 = performance.now();
    const hirn = hirnBauen(), kopf = kopfBauen();
    speicher = { hirn, kopf, ms: performance.now() - t0 };
  }
  return speicher;
}
