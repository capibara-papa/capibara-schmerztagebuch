/*
  qr.ts – QR-Code selbst erzeugen, komplett im Gerät.

  Warum selbst gebaut? Die Adresse des Heimservers soll man am Handy abscannen können, ohne dass dafür
  ein Dienst im Internet oder ein fremdes Paket nötig ist. Diese Datei erzeugt den QR-Code
  nach der Norm ISO/IEC 18004 selbst – nur so viel, wie hier gebraucht wird:
    • Byte-Modus (für Adressen und Text), Fehlerkorrektur-Stufe M (verträgt ca. 15 % Schaden)
    • Größen („Versionen“) 1 bis 10, das reicht für bis zu 213 Zeichen

  Benutzung:
      const feld = qrFeld('https://FK.local:8443');   // feld[zeile][spalte] = true heißt „schwarz“
      const pfad = qrPfad(feld);                      // als SVG-Pfad („d“-Angabe)
*/

/** Fehlerkorrektur je Version (Stufe M): [ECC-Wörter je Block, Blöcke A, Datenwörter A, Blöcke B, Datenwörter B] */
const BLOECKE: Record<number, [number, number, number, number, number]> = {
  1: [10, 1, 16, 0, 0],
  2: [16, 1, 28, 0, 0],
  3: [26, 1, 44, 0, 0],
  4: [18, 2, 32, 0, 0],
  5: [24, 2, 43, 0, 0],
  6: [16, 4, 27, 0, 0],
  7: [18, 4, 31, 0, 0],
  8: [22, 2, 38, 2, 39],
  9: [22, 3, 36, 2, 37],
  10: [26, 4, 43, 1, 44],
};

/** Mittelpunkte der Ausrichtungsmuster je Version */
const AUSRICHTUNG: Record<number, number[]> = {
  1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30],
  6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50],
};

// ---------- Rechnen im Galois-Feld GF(256), wie die Norm es vorschreibt ----------

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;   // Rest nach dem Normpolynom
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

const mal = (a: number, b: number) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

/** Generatorpolynom für n Fehlerkorrekturwörter */
function generator(n: number): number[] {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const neu = new Array<number>(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) {
      neu[j] ^= mal(g[j], 1);
      neu[j + 1] ^= mal(g[j], EXP[i]);
    }
    g = neu;
  }
  return g;
}

/** Fehlerkorrekturwörter zu einem Datenblock (Division mit Rest) */
function ecc(daten: number[], anzahl: number): number[] {
  const g = generator(anzahl);
  const rest = new Array<number>(anzahl).fill(0);
  for (const d of daten) {
    const f = d ^ rest[0];
    rest.shift();
    rest.push(0);
    if (f !== 0) for (let i = 0; i < anzahl; i++) rest[i] ^= mal(g[i + 1], f);
  }
  return rest;
}

// ---------- Hilfsrechnungen für die Steuerfelder ----------

/** Rest einer BCH-Division, für Format- und Versionsangabe */
function bch(wert: number, polynom: number, stellen: number): number {
  const grad = polynom.toString(2).length - 1;     // Grad des Polynoms
  let w = wert << stellen;
  while (w.toString(2).length - 1 >= grad && w !== 0) {
    w ^= polynom << (w.toString(2).length - 1 - grad);
  }
  return w;
}

/** 15 Bit Formatangabe: Stufe M (00) und Maske */
function formatBits(maske: number): number {
  const wert = (0b00 << 3) | maske;              // Stufe M = 00
  return ((wert << 10) | bch(wert, 0b10100110111, 10)) ^ 0b101010000010010;
}

/** 18 Bit Versionsangabe (erst ab Version 7 nötig) */
function versionBits(version: number): number {
  return (version << 12) | bch(version, 0b1111100100101, 12);
}

// ---------- Daten zusammenstellen ----------

/** Text in Bytes (UTF-8) */
function bytes(text: string): number[] {
  return [...new TextEncoder().encode(text)];
}

/** Kleinste Version, in die die Daten passen */
function version(anzahl: number): number {
  for (let v = 1; v <= 10; v++) {
    const [eccZahl, bA, dA, bB, dB] = BLOECKE[v];
    void eccZahl;
    const platz = bA * dA + bB * dB;
    const kopf = 4 + (v <= 9 ? 8 : 16);           // Modus + Längenangabe in Bit
    if (platz * 8 >= kopf + anzahl * 8) return v;
  }
  throw new Error('Text zu lang für diesen QR-Code (höchstens 213 Zeichen).');
}

/** Bitfolge aufbauen und auf Datenwörter auffüllen */
function datenwoerter(roh: number[], v: number): number[] {
  const [, bA, dA, bB, dB] = BLOECKE[v];
  const platz = bA * dA + bB * dB;
  const bits: number[] = [];
  const schreib = (wert: number, anzahl: number) => {
    for (let i = anzahl - 1; i >= 0; i--) bits.push((wert >> i) & 1);
  };
  schreib(0b0100, 4);                             // Byte-Modus
  schreib(roh.length, v <= 9 ? 8 : 16);
  for (const b of roh) schreib(b, 8);
  // Abschlusszeichen, höchstens 4 Bit
  for (let i = 0; i < 4 && bits.length < platz * 8; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const woerter: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let w = 0;
    for (let j = 0; j < 8; j++) w = (w << 1) | bits[i + j];
    woerter.push(w);
  }
  // Auffüllen mit den in der Norm festgelegten Füllwörtern
  const fuell = [0xec, 0x11];
  for (let i = 0; woerter.length < platz; i++) woerter.push(fuell[i % 2]);
  return woerter;
}

/** Datenwörter in Blöcke teilen, Fehlerkorrektur anhängen, verschachteln */
function endgueltigeWoerter(daten: number[], v: number): number[] {
  const [eccZahl, bA, dA, bB, dB] = BLOECKE[v];
  const bloecke: number[][] = [];
  let p = 0;
  for (let i = 0; i < bA; i++) { bloecke.push(daten.slice(p, p + dA)); p += dA; }
  for (let i = 0; i < bB; i++) { bloecke.push(daten.slice(p, p + dB)); p += dB; }
  const eccs = bloecke.map((b) => ecc(b, eccZahl));

  const aus: number[] = [];
  const maxD = Math.max(...bloecke.map((b) => b.length));
  for (let i = 0; i < maxD; i++) for (const b of bloecke) if (i < b.length) aus.push(b[i]);
  for (let i = 0; i < eccZahl; i++) for (const e of eccs) aus.push(e[i]);
  return aus;
}

// ---------- Das Feld aufbauen ----------

type Feld = (boolean | null)[][];   // null = noch frei

function leeresFeld(groesse: number): Feld {
  return Array.from({ length: groesse }, () => new Array<boolean | null>(groesse).fill(null));
}

/** Sucherquadrat (7×7) an eine Ecke setzen */
function sucher(f: Feld, zeile: number, spalte: number) {
  for (let z = -1; z <= 7; z++) for (let s = -1; s <= 7; s++) {
    const y = zeile + z, x = spalte + s;
    if (y < 0 || x < 0 || y >= f.length || x >= f.length) continue;
    // Äußerster Kranz ist die hellle Trennlinie zum Datenbereich
    if (z === -1 || z === 7 || s === -1 || s === 7) { f[y][x] = false; continue; }
    const rand = z === 0 || z === 6 || s === 0 || s === 6;
    const kern = z >= 2 && z <= 4 && s >= 2 && s <= 4;
    f[y][x] = rand || kern;
  }
}

/** Feste Muster: Sucher, Taktlinien, Ausrichtung, dunkles Modul, Versionsangabe */
function muster(f: Feld, v: number) {
  const g = f.length;
  sucher(f, 0, 0);
  sucher(f, 0, g - 7);
  sucher(f, g - 7, 0);

  // Taktlinien
  for (let i = 8; i < g - 8; i++) {
    f[6][i] = i % 2 === 0;
    f[i][6] = i % 2 === 0;
  }

  // Ausrichtungsmuster (nicht über die Sucherquadrate legen)
  const mitten = AUSRICHTUNG[v];
  for (const z of mitten) for (const s of mitten) {
    if ((z === 6 && s === 6) || (z === 6 && s === mitten.at(-1)) || (z === mitten.at(-1) && s === 6)) continue;
    for (let dz = -2; dz <= 2; dz++) for (let ds = -2; ds <= 2; ds++) {
      const rand = Math.max(Math.abs(dz), Math.abs(ds));
      f[z + dz][s + ds] = rand !== 1;
    }
  }

  f[g - 8][8] = true;   // dunkles Modul

  // Plätze der Formatangabe freihalten
  for (let i = 0; i <= 8; i++) {
    if (f[8][i] === null) f[8][i] = false;
    if (f[i][8] === null) f[i][8] = false;
  }
  for (let i = 0; i < 8; i++) {
    if (f[8][g - 1 - i] === null) f[8][g - 1 - i] = false;
    if (f[g - 1 - i][8] === null) f[g - 1 - i][8] = false;
  }

  // Versionsangabe ab Version 7
  if (v >= 7) {
    const bits = versionBits(v);
    for (let i = 0; i < 18; i++) {
      const b = ((bits >> i) & 1) === 1;
      f[Math.floor(i / 3)][g - 11 + (i % 3)] = b;
      f[g - 11 + (i % 3)][Math.floor(i / 3)] = b;
    }
  }
}

/** Merken, welche Felder zu den festen Mustern gehören */
function festeFelder(v: number, groesse: number): boolean[][] {
  const f = leeresFeld(groesse);
  muster(f, v);
  return f.map((z) => z.map((w) => w !== null));
}

/** Datenbits im Zickzack einsetzen */
function datenEinsetzen(f: Feld, fest: boolean[][], woerter: number[]) {
  const g = f.length;
  const bits: number[] = [];
  for (const w of woerter) for (let i = 7; i >= 0; i--) bits.push((w >> i) & 1);
  let n = 0;
  let aufwaerts = true;
  for (let s = g - 1; s > 0; s -= 2) {
    if (s === 6) s--;                               // die Taktspalte wird übersprungen
    for (let i = 0; i < g; i++) {
      const z = aufwaerts ? g - 1 - i : i;
      for (const ss of [s, s - 1]) {
        if (fest[z][ss]) continue;
        f[z][ss] = n < bits.length ? bits[n] === 1 : false;
        n++;
      }
    }
    aufwaerts = !aufwaerts;
  }
}

/** Die acht Masken der Norm */
function maskeTrifft(maske: number, z: number, s: number): boolean {
  switch (maske) {
    case 0: return (z + s) % 2 === 0;
    case 1: return z % 2 === 0;
    case 2: return s % 3 === 0;
    case 3: return (z + s) % 3 === 0;
    case 4: return (Math.floor(z / 2) + Math.floor(s / 3)) % 2 === 0;
    case 5: return ((z * s) % 2) + ((z * s) % 3) === 0;
    case 6: return (((z * s) % 2) + ((z * s) % 3)) % 2 === 0;
    default: return (((z + s) % 2) + ((z * s) % 3)) % 2 === 0;
  }
}

/** Bewertung einer Maske nach den vier Regeln der Norm – kleiner ist besser */
function strafe(m: boolean[][]): number {
  const g = m.length;
  let summe = 0;

  // Regel 1: fünf und mehr gleiche Module in einer Reihe
  for (let i = 0; i < g; i++) {
    for (const waagerecht of [true, false]) {
      let lauf = 1;
      for (let j = 1; j < g; j++) {
        const a = waagerecht ? m[i][j] : m[j][i];
        const b = waagerecht ? m[i][j - 1] : m[j - 1][i];
        if (a === b) lauf++;
        else { if (lauf >= 5) summe += 3 + (lauf - 5); lauf = 1; }
      }
      if (lauf >= 5) summe += 3 + (lauf - 5);
    }
  }

  // Regel 2: gleichfarbige 2×2-Felder
  for (let z = 0; z < g - 1; z++) for (let s = 0; s < g - 1; s++) {
    const a = m[z][s];
    if (a === m[z][s + 1] && a === m[z + 1][s] && a === m[z + 1][s + 1]) summe += 3;
  }

  // Regel 3: Muster, das dem Sucherquadrat gleicht
  const vorlage = [true, false, true, true, true, false, true, false, false, false, false];
  const umgekehrt = [...vorlage].reverse();
  for (let i = 0; i < g; i++) for (let j = 0; j <= g - 11; j++) {
    for (const [reihe, art] of [[vorlage, 'w'], [umgekehrt, 'w'], [vorlage, 's'], [umgekehrt, 's']] as [boolean[], string][]) {
      let passt = true;
      for (let k = 0; k < 11; k++) {
        const w = art === 'w' ? m[i][j + k] : m[j + k][i];
        if (w !== reihe[k]) { passt = false; break; }
      }
      if (passt) summe += 40;
    }
  }

  // Regel 4: Abweichung vom Verhältnis halb schwarz / halb weiß
  let dunkel = 0;
  for (const z of m) for (const w of z) if (w) dunkel++;
  const anteil = (dunkel * 100) / (g * g);
  summe += Math.floor(Math.abs(anteil - 50) / 5) * 10;
  return summe;
}

/**
 * Erzeugt das Modulfeld eines QR-Codes.
 * Rückgabe: feld[zeile][spalte] – true heißt „dunkles Modul“.
 */
export function qrFeld(text: string): boolean[][] {
  const roh = bytes(text);
  const v = version(roh.length);
  const groesse = 17 + 4 * v;
  const woerter = endgueltigeWoerter(datenwoerter(roh, v), v);
  const fest = festeFelder(v, groesse);

  let beste: boolean[][] | null = null;
  let besteStrafe = Infinity;
  let besteMaske = 0;

  for (let maske = 0; maske < 8; maske++) {
    const f = leeresFeld(groesse);
    muster(f, v);
    datenEinsetzen(f, fest, woerter);
    // Maske nur auf die Datenfelder legen
    for (let z = 0; z < groesse; z++) for (let s = 0; s < groesse; s++) {
      if (!fest[z][s] && maskeTrifft(maske, z, s)) f[z][s] = !f[z][s];
    }
    const m = f.map((z) => z.map((w) => w === true));
    // Formatangabe für die Bewertung schon eintragen
    formatEinsetzen(m, maske);
    const s = strafe(m);
    if (s < besteStrafe) { besteStrafe = s; beste = m; besteMaske = maske; }
  }
  void besteMaske;
  return beste!;
}

/** 15 Bit Formatangabe an ihre beiden Plätze schreiben */
function formatEinsetzen(m: boolean[][], maske: number) {
  const g = m.length;
  const bits = formatBits(maske);
  for (let i = 0; i < 15; i++) {
    // Die Norm legt das höchste Bit auf den ersten Platz (8,0) – daher 14 - i
    const b = ((bits >> (14 - i)) & 1) === 1;
    // erste Kopie: um das linke obere Sucherquadrat
    if (i < 6) m[8][i] = b;
    else if (i === 6) m[8][7] = b;
    else if (i === 7) m[8][8] = b;
    else if (i === 8) m[7][8] = b;
    else m[14 - i][8] = b;
    // zweite Kopie: 7 Module unten links, 8 Module rechts oben
    // (das Feld (g-8, 8) gehört nicht dazu – dort sitzt das dunkle Modul)
    if (i < 7) m[g - 1 - i][8] = b;
    else m[8][g - 15 + i] = b;
  }
  m[g - 8][8] = true;   // dunkles Modul bleibt dunkel
}

/** Das Feld als SVG-Pfad – ein Pfad für alle dunklen Module (sparsam und scharf) */
export function qrPfad(feld: boolean[][]): string {
  const teile: string[] = [];
  for (let z = 0; z < feld.length; z++) for (let s = 0; s < feld.length; s++) {
    if (feld[z][s]) teile.push(`M${s} ${z}h1v1h-1z`);
  }
  return teile.join('');
}
