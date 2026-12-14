/*
  pdf.ts – Ein kleiner PDF-Bauer, komplett im Gerät.

  Warum selbst gebaut? Der Report mit den Gesundheitsdaten soll nirgends hochgeladen werden
  und die App soll keine fremden Pakete nachladen. Deshalb schreibt diese Datei das PDF
  Byte für Byte selbst – es werden nur die 14 Standard-Schriften benutzt (Helvetica),
  die jedes PDF-Programm von sich aus kennt. So muss keine Schriftdatei eingebettet werden.

  Benutzung:
      const p = new Pdf({ titel: 'Report', fusstext: 'Schmerztagebuch' });
      p.ueberschrift('Übersicht', 1);
      p.absatz('Ein Text …');
      p.tabelle(['Spalte A', 'Spalte B'], [['1', '2']], [60, 40]);
      const blob = p.blob();

  Maßeinheit ist der PDF-Punkt (1 pt = 1/72 Zoll). DIN A4 = 595 × 842 pt.
*/

import { diagramm, type Reihe } from './diagramm';

/** Zeichenbreiten von Helvetica (Normal) in 1/1000 der Schriftgröße, Zeichen 32–126 */
const BREITE_NORMAL = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

/** Zeichenbreiten von Helvetica-Bold (Fett), Zeichen 32–126 */
const BREITE_FETT = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
  611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

/** Sonderzeichen, die WinAnsi an eigenen Stellen führt (Code 128–159) */
const WINANSI_SONDER: Record<string, number> = {
  '€': 128, '‚': 130, '„': 132, '…': 133, '†': 134, '‡': 135, '‰': 137, '‹': 139,
  'Œ': 140, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151,
  '™': 153, '›': 155, 'œ': 156, 'Ÿ': 159,
};

/** Breiten der Zeichen über 127 (nur die, die hier vorkommen können) */
const BREITE_HOCH: Record<number, [number, number]> = {
  128: [556, 556], 132: [333, 500], 133: [1000, 1000], 145: [222, 278], 146: [222, 278],
  147: [333, 500], 148: [333, 500], 149: [350, 350], 150: [556, 556], 151: [1000, 1000],
  160: [278, 278], 176: [400, 400], 183: [278, 278], 196: [667, 722], 214: [778, 778],
  215: [584, 584], 220: [722, 722], 223: [611, 611], 228: [556, 556], 246: [556, 611],
  252: [556, 611], 233: [556, 556],
};

/** Einen Text in WinAnsi-Bytes umwandeln (unbekannte Zeichen werden zu „?“) */
function nachWinAnsi(text: string): number[] {
  const bytes: number[] = [];
  for (const z of text) {
    const sonder = WINANSI_SONDER[z];
    if (sonder !== undefined) { bytes.push(sonder); continue; }
    const code = z.codePointAt(0)!;
    // Weiche Ersetzungen für Zeichen, die WinAnsi nicht hat
    if (code === 0x2011 || code === 0x2212) { bytes.push(45); continue; }   // Bindestrich-Varianten
    if (code === 0x26a0 || code > 255) { bytes.push(42); continue; }        // z. B. ⚠ → *
    bytes.push(code);
  }
  return bytes;
}

/** Breite eines Textes in Punkt */
export function textBreite(text: string, groesse: number, fett = false): number {
  let summe = 0;
  for (const b of nachWinAnsi(text)) {
    if (b >= 32 && b <= 126) summe += (fett ? BREITE_FETT : BREITE_NORMAL)[b - 32];
    else summe += (BREITE_HOCH[b] ?? [556, 611])[fett ? 1 : 0];
  }
  return (summe * groesse) / 1000;
}

/** Text so umbrechen, dass jede Zeile in die Breite passt */
export function umbrechen(text: string, breite: number, groesse: number, fett = false): string[] {
  const zeilen: string[] = [];
  for (const absatz of String(text ?? '').split('\n')) {
    let zeile = '';
    for (const wort of absatz.split(/\s+/).filter(Boolean)) {
      const versuch = zeile ? zeile + ' ' + wort : wort;
      if (textBreite(versuch, groesse, fett) <= breite || !zeile) zeile = versuch;
      else { zeilen.push(zeile); zeile = wort; }
    }
    zeilen.push(zeile);
  }
  return zeilen.length ? zeilen : [''];
}

/** Farbe „#RRGGBB“ in die drei PDF-Werte 0–1 umrechnen */
function farbeVon(hex: string): [string, string, string] {
  const z = hex.replace('#', '');
  const w = [0, 2, 4].map((i) => parseInt(z.slice(i, i + 2), 16) / 255);
  return [w[0].toFixed(3), w[1].toFixed(3), w[2].toFixed(3)];
}

/** Klammern und Rückstriche im PDF-Text maskieren */
function maskieren(bytes: number[]): number[] {
  const aus: number[] = [];
  for (const b of bytes) {
    if (b === 40 || b === 41 || b === 92) aus.push(92);   // ( ) \
    aus.push(b);
  }
  return aus;
}

/** Ein Monat für den Monatskalender (versatz = leere Felder vor dem 1., Montag = 0) */
interface Monat { titel: string; versatz: number; tage: { tag: number; farbe: string }[] }

interface Einstellungen {
  breite?: number;      // Seitenbreite in Punkt (A4: 595)
  hoehe?: number;       // Seitenhöhe in Punkt (A4: 842)
  rand?: number;        // Seitenrand in Punkt
  fusstext?: string;    // Zeile am Seitenfuß (links), rechts kommt die Seitenzahl
}

export class Pdf {
  private readonly bw: number;
  private readonly bh: number;
  private readonly rand: number;
  private readonly fusstext: string;
  private bilder: { bytes: string; breite: number; hoehe: number }[] = [];   // eingebettete Fotos
  private seiten: string[] = [];     // fertige Inhaltsströme
  private strom = '';                // Inhaltsstrom der laufenden Seite
  private y: number;                 // aktuelle Schreibhöhe (von oben gemessen)
  private kopfEnde = -1;             // Schreibhöhe direkt nach der letzten Überschrift

  constructor(e: Einstellungen = {}) {
    this.bw = e.breite ?? 595;
    this.bh = e.hoehe ?? 842;
    this.rand = e.rand ?? 48;
    this.fusstext = e.fusstext ?? '';
    this.y = this.rand;
  }

  /** Nutzbare Breite zwischen den Rändern */
  get nutzbreite(): number { return this.bw - 2 * this.rand; }

  // ---------- Grundbausteine ----------

  /** Eine Textzeile setzen. x und y zählen von links oben. */
  private zeile(x: number, y: number, text: string, groesse: number, fett: boolean, grau = 0) {
    const bytes = maskieren(nachWinAnsi(text));
    const roh = bytes.map((b) => String.fromCharCode(b)).join('');
    const farbe = grau ? `${grau} ${grau} ${grau} rg\n` : '0 0 0 rg\n';
    this.strom += `${farbe}BT /${fett ? 'F2' : 'F1'} ${groesse} Tf 1 0 0 1 ${x.toFixed(2)} ${(this.bh - y).toFixed(2)} Tm (${roh}) Tj ET\n`;
  }

  /** Eine Linie zeichnen (y von oben) */
  private strich(x1: number, y1: number, x2: number, y2: number, dicke = 0.5, grau = 0.75) {
    this.strom += `${grau} ${grau} ${grau} RG ${dicke} w ${x1.toFixed(2)} ${(this.bh - y1).toFixed(2)} m ${x2.toFixed(2)} ${(this.bh - y2).toFixed(2)} l S\n`;
  }

  /** Eine gefüllte Fläche (für Tabellenköpfe) */
  private flaeche(x: number, y: number, w: number, h: number, grau = 0.92) {
    this.strom += `${grau} ${grau} ${grau} rg ${x.toFixed(2)} ${(this.bh - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f\n`;
  }

  /** Höchste Inhaltshöhe, die auf eine leere Seite passt */
  private get seitenHoehe(): number { return this.bh - 2 * this.rand - 20; }

  /** Platz prüfen und bei Bedarf eine neue Seite beginnen */
  private platz(hoehe: number) {
    // Höher als eine ganze Seite und direkt nach einer Überschrift: hier anfangen, sonst stünde sie allein
    if (hoehe > this.seitenHoehe && this.y === this.kopfEnde) return;
    if (this.y + hoehe > this.bh - this.rand - 20) this.neueSeite();
  }

  /** Seite abschließen und eine neue beginnen */
  neueSeite() {
    if (this.strom) this.seiten.push(this.strom);
    this.strom = '';
    this.y = this.rand;
  }

  // ---------- Inhalte ----------

  /**
   * Überschrift (Ebene 1 = Titel, 2 = Abschnitt, 3 = Unterabschnitt).
   * `nachher` = Platz, den der folgende Inhalt mindestens braucht (Standard ≈ 3 Textzeilen),
   * damit die Überschrift nie allein unten auf der Seite steht.
   */
  ueberschrift(text: string, ebene: 1 | 2 | 3 = 2, nachher = 40) {
    const groesse = ebene === 1 ? 17 : ebene === 2 ? 13 : 11;
    const vorher = ebene === 1 ? 0 : ebene === 2 ? 16 : 10;
    // Erst umbrechen, damit auch eine zweite Zeile der Überschrift mitgerechnet wird
    const zeilen = umbrechen(text, this.nutzbreite, groesse, true);
    // Höchstens eine ganze Seite reservieren – sonst würde zu hoher Folgeinhalt nie passen
    this.platz(Math.min(vorher + zeilen.length * groesse + 10 + Math.max(0, nachher), this.seitenHoehe));
    this.y += vorher;
    for (const z of zeilen) {
      this.y += groesse;
      this.zeile(this.rand, this.y, z, groesse, true);
    }
    if (ebene <= 2) { this.y += 4; this.strich(this.rand, this.y, this.bw - this.rand, this.y, ebene === 1 ? 1 : 0.5, ebene === 1 ? 0.4 : 0.75); }
    this.y += 6;
    this.kopfEnde = this.y;
  }

  /** Fließtext */
  absatz(text: string, o: { groesse?: number; fett?: boolean; grau?: number; abstand?: number } = {}) {
    const groesse = o.groesse ?? 9.5;
    const zeilenhoehe = groesse * 1.35;
    for (const z of umbrechen(text, this.nutzbreite, groesse, o.fett ?? false)) {
      this.platz(zeilenhoehe);
      this.y += zeilenhoehe;
      this.zeile(this.rand, this.y - groesse * 0.25, z, groesse, o.fett ?? false, o.grau ?? 0);
    }
    this.y += o.abstand ?? 6;
  }

  /** Aufzählung mit Punkten */
  liste(punkte: string[], groesse = 9.5) {
    for (const p of punkte) {
      for (const [i, z] of umbrechen(p, this.nutzbreite - 14, groesse).entries()) {
        this.platz(groesse * 1.35);
        this.y += groesse * 1.35;
        if (i === 0) this.zeile(this.rand + 3, this.y - groesse * 0.25, '•', groesse, false, 0.4);
        this.zeile(this.rand + 14, this.y - groesse * 0.25, z, groesse, false);
      }
    }
    this.y += 6;
  }

  /**
   * Tabelle setzen.
   * `anteile` sind die Spaltenbreiten in Prozent der nutzbaren Breite (Summe ≈ 100).
   * Lange Zellen werden umgebrochen, der Kopf wird auf jeder neuen Seite wiederholt.
   */
  tabelle(kopf: string[], zeilen: (string | number | null | undefined)[][], anteile: number[], groesse = 8.5) {
    const breiten = anteile.map((a) => (this.nutzbreite * a) / 100);
    const xs: number[] = [];
    let x = this.rand;
    for (const b of breiten) { xs.push(x); x += b; }
    const polster = 4;

    const kopfZeichnen = () => {
      // Der Kopf darf umbrechen, damit keine Spaltenüberschrift abgeschnitten wird
      const kopfTeile = kopf.map((k, i) => umbrechen(k, breiten[i] - 2 * polster, groesse, true));
      const h = Math.max(...kopfTeile.map((t) => t.length)) * groesse * 1.3 + 5;
      this.platz(this.tabellenPlatz(kopf, anteile, groesse));
      this.flaeche(this.rand, this.y, this.nutzbreite, h);
      for (const [i, t] of kopfTeile.entries()) {
        for (const [j, z] of t.entries()) {
          this.zeile(xs[i] + polster, this.y + groesse * 1.05 + j * groesse * 1.3 + 2, z, groesse, true);
        }
      }
      this.y += h;
      this.strich(this.rand, this.y, this.bw - this.rand, this.y, 0.7, 0.55);
    };

    kopfZeichnen();
    for (const zr of zeilen) {
      // Jede Zelle umbrechen, die Zeilenhöhe richtet sich nach der längsten Zelle
      const teile = zr.map((w, i) => umbrechen(w === null || w === undefined ? '' : String(w), breiten[i] - 2 * polster, groesse));
      const h = Math.max(...teile.map((t) => t.length)) * groesse * 1.3 + 4;
      if (this.y + h > this.bh - this.rand - 20) { this.neueSeite(); kopfZeichnen(); }
      for (const [i, t] of teile.entries()) {
        for (const [j, z] of t.entries()) {
          this.zeile(xs[i] + polster, this.y + groesse * 1.05 + j * groesse * 1.3 + 1, z, groesse, false);
        }
      }
      this.y += h;
      this.strich(this.rand, this.y, this.bw - this.rand, this.y, 0.4, 0.85);
    }
    this.y += 10;
  }

  /** Platzbedarf von Tabellenkopf + etwa 2 Zeilen – auch für ueberschrift(…, nachher) */
  tabellenPlatz(kopf: string[], anteile: number[], groesse = 8.5): number {
    const zeilen = kopf.map((k, i) => umbrechen(k, (this.nutzbreite * anteile[i]) / 100 - 8, groesse, true).length);
    return Math.max(...zeilen) * groesse * 1.3 + 5 + groesse * 2.6;
  }

  /** Platzbedarf einer Kurve samt Zeichenerklärung – auch für ueberschrift(…, nachher) */
  kurvenPlatz(reihen: Reihe[], hoehe = 150): number {
    const n = reihen.filter((r) => r.punkte.length).length;
    return n ? hoehe + Math.ceil(n / 3) * 12 + 16 : 20;   // ohne Werte nur der Hinweistext
  }

  /**
   * Eine Verlaufskurve zeichnen – dieselbe Rechnung wie auf dem Bildschirm (lib/diagramm.ts),
   * damit Papier und Bildschirm übereinstimmen.
   */
  kurve(reihen: Reihe[], o: { hoehe?: number; von?: number; bis?: number } = {}) {
    const voll = reihen.filter((r) => r.punkte.length);
    if (!voll.length) { this.absatz('Keine Werte im Zeitraum.', { groesse: 9, grau: 0.4 }); return; }
    const hoehe = o.hoehe ?? 150;
    this.platz(this.kurvenPlatz(voll, hoehe));                // Diagramm + Zeichenerklärung
    const b = diagramm(voll, this.nutzbreite, hoehe, { von: o.von, bis: o.bis, rand: { links: 22, rechts: 6, oben: 6, unten: 16 } });
    const ox = this.rand, oy = this.y;

    // Hilfslinien und Werteachse
    for (const y of b.yStriche) {
      this.strich(ox + b.x0, oy + y.pos, ox + b.x1, oy + y.pos, 0.4, 0.82);
      this.zeile(ox + b.x0 - 6 - textBreite(y.text, 7), oy + y.pos + 2.5, y.text, 7, false, 0.45);
    }
    // Zeitachse
    for (const [i, x] of b.xStriche.entries()) {
      this.strich(ox + x.pos, oy + b.y1, ox + x.pos, oy + b.y1 + 3, 0.4, 0.6);
      const w = textBreite(x.text, 7);
      const vx = i === 0 ? ox + x.pos : i === b.xStriche.length - 1 ? ox + x.pos - w : ox + x.pos - w / 2;
      this.zeile(vx, oy + b.y1 + 11, x.text, 7, false, 0.45);
    }
    this.strich(ox + b.x0, oy + b.y1, ox + b.x1, oy + b.y1, 0.7, 0.4);

    // Linien je Reihe
    for (const l of b.linien) {
      const [r, g, bl] = farbeVon(l.farbe);
      this.strom += `${r} ${g} ${bl} RG 1.4 w ${l.punkte.map((p, i) => `${(ox + p.x).toFixed(2)} ${(this.bh - oy - p.y).toFixed(2)} ${i ? 'l' : 'm'}`).join(' ')} S\n`;
      this.strom += `${r} ${g} ${bl} rg ` + l.punkte.map((p) => {
        const x = ox + p.x, y = this.bh - oy - p.y;
        return `${(x - 1.6).toFixed(2)} ${(y - 1.6).toFixed(2)} 3.2 3.2 re f`;
      }).join(' ') + '\n';
    }
    this.y += hoehe + 4;

    // Zeichenerklärung: farbiges Kästchen und Name
    let sx = this.rand, zeilenHoehe = 12;
    for (const l of b.linien) {
      const w = textBreite(l.name, 8) + 22;
      if (sx + w > this.bw - this.rand) { sx = this.rand; this.y += zeilenHoehe; }
      const [r, g, bl] = farbeVon(l.farbe);
      this.strom += `${r} ${g} ${bl} rg ${sx.toFixed(2)} ${(this.bh - this.y - 7).toFixed(2)} 8 8 re f\n`;
      this.zeile(sx + 12, this.y, l.name, 8, false);
      sx += w;
    }
    this.y += zeilenHoehe + 2;
    this.absatz('Oben = stärker (10), unten = schwächer (1). Jeder Punkt ist ein Eintrag.', { groesse: 7.5, grau: 0.45, abstand: 8 });
  }

  /**
   * Legende einer Skala (22.11.2026): 10 farbige Kästchen nebeneinander, darin die Zahl, darunter die Bedeutung
   * (kleine Schrift, bei Bedarf zweizeilig).
   */
  skala(titel: string, eintraege: { wert: number; text: string; farbe: string }[]) {
    const n = eintraege.length, abstand = 3;
    const w = (this.nutzbreite - abstand * (n - 1)) / n, h = 16, schrift = 6.3;
    const zeilen = eintraege.map((e) => umbrechen(e.text, w - 2, schrift));
    const textHoehe = Math.max(...zeilen.map((z) => z.length)) * (schrift + 1.5);
    this.platz(12 + h + textHoehe + 8);
    this.y += 10;
    this.zeile(this.rand, this.y, titel, 9, true);
    this.y += 4;
    eintraege.forEach((e, i) => {
      const x = this.rand + i * (w + abstand);
      const [r, g, bl] = farbeVon(e.farbe);
      this.strom += `${r} ${g} ${bl} rg ${x.toFixed(2)} ${(this.bh - this.y - h).toFixed(2)} ${w.toFixed(2)} ${h} re f
`;
      const zahl = String(e.wert);
      this.zeile(x + (w - textBreite(zahl, 9, true)) / 2, this.y + h - 4.5, zahl, 9, true);
      zeilen[i].forEach((z, j) => this.zeile(x + (w - textBreite(z, schrift)) / 2, this.y + h + 7 + j * (schrift + 1.5), z, schrift, false, 0.25));
    });
    this.y += h + textHoehe + 10;
  }

  /**
   * Monatskalender (14.12.2026): je Monat ein Raster Mo–So, je Tag ein farbiges Kästchen mit der Tageszahl.
   * Drei Monate nebeneinander; versatz = leere Felder vor dem 1. (Montag = 0). Farben gibt der Aufrufer vor (wie bei skala()).
   */
  monate(liste: Monat[]) {
    const jeZeile = 3, luecke = 14, spalt = 2;
    const w = (this.nutzbreite - luecke * (jeZeile - 1)) / jeZeile, kw = (w - spalt * 6) / 7;
    for (let i = 0; i < liste.length; i += jeZeile) {
      const reihe = liste.slice(i, i + jeZeile);
      const hoehe = this.monatePlatz(reihe) - 8;
      this.platz(hoehe + 8);
      const oben = this.y;
      reihe.forEach((m, s) => {
        const x0 = this.rand + s * (w + luecke);
        this.zeile(x0, oben + 10, m.titel, 9, true);
        // Kopfzeile mit den Wochentagen
        ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].forEach((t, j) => this.zeile(x0 + j * (kw + spalt) + 1, oben + 21, t, 6.5, false, 0.4));
        m.tage.forEach((t, j) => {
          const kh = kw * 0.72, n = m.versatz + j, x = x0 + (n % 7) * (kw + spalt), y = oben + 25 + Math.floor(n / 7) * (kh + spalt);
          const [r, g, bl] = farbeVon(t.farbe);
          this.strom += `${r} ${g} ${bl} rg ${x.toFixed(2)} ${(this.bh - y - kh).toFixed(2)} ${kw.toFixed(2)} ${kh.toFixed(2)} re f\n`;
          this.zeile(x + 1.5, y + 6, String(t.tag), 5.5, false, 0.15);
        });
      });
      this.y = oben + hoehe + 8;
    }
  }

  /** Platzbedarf der ersten Monatsreihe (3 Monate) – auch für ueberschrift(…, nachher) */
  monatePlatz(liste: Monat[]): number {
    if (!liste.length) return 0;
    const kh = ((this.nutzbreite - 28) / 3 - 12) / 7 * 0.72;   // Kästchenhöhe wie in monate()
    const wochen = Math.max(...liste.slice(0, 3).map((m) => Math.ceil((m.versatz + m.tage.length) / 7)));
    return 26 + wochen * (kh + 2) + 8;
  }

  /**
   * Ein Foto einsetzen. Erwartet die Bytes eines JPEG-Bildes und dessen Größe in Bildpunkten.
   * Das Bild wird auf die gewünschte Breite gebracht; passt es nicht mehr auf die Seite,
   * beginnt vorher eine neue. Unter dem Bild steht die Beschriftung.
   */
  foto(jpeg: Uint8Array, pxBreite: number, pxHoehe: number, breite: number, beschriftung = '') {
    const hoehe = (breite * pxHoehe) / pxBreite;
    const zeilen = beschriftung ? umbrechen(beschriftung, breite, 7.5) : [];
    this.platz(hoehe + zeilen.length * 10 + 8);
    // Bytes als Zeichen ablegen – beim Schreiben der Datei werden daraus wieder genau diese Bytes
    let roh = '';
    for (const b of jpeg) roh += String.fromCharCode(b);
    this.bilder.push({ bytes: roh, breite: pxBreite, hoehe: pxHoehe });
    const nr = this.bilder.length - 1;
    const x = this.rand;
    const unten = this.bh - this.y - hoehe;
    // q … Q kapselt die Maßstabsänderung, damit danach wieder normal gezeichnet wird
    this.strom += `q ${breite.toFixed(2)} 0 0 ${hoehe.toFixed(2)} ${x.toFixed(2)} ${unten.toFixed(2)} cm /Bi${nr} Do Q\n`;
    this.y += hoehe + 2;
    for (const z of zeilen) {
      this.y += 10;
      this.zeile(x, this.y - 2, z, 7.5, false, 0.4);
    }
    this.y += 8;
  }

  /** Etwas Luft lassen */
  luft(punkte = 8) { this.y += punkte; }

  // ---------- Datei bauen ----------

  /** Das fertige PDF als Bytes */
  bytes(): Uint8Array {
    if (this.strom) { this.seiten.push(this.strom); this.strom = ''; }
    if (!this.seiten.length) this.seiten.push('');

    // Seitenfuß auf jede Seite: Text links, Seitenzahl rechts
    const inhalte = this.seiten.map((s, i) => {
      const y = this.bh - this.rand + 16;
      const nr = `Seite ${i + 1} von ${this.seiten.length}`;
      const links = maskieren(nachWinAnsi(this.fusstext)).map((b) => String.fromCharCode(b)).join('');
      const rechts = maskieren(nachWinAnsi(nr)).map((b) => String.fromCharCode(b)).join('');
      const xr = this.bw - this.rand - textBreite(nr, 7.5);
      return s +
        `0.5 0.5 0.5 RG 0.5 w ${this.rand} ${(this.bh - y + 10).toFixed(2)} m ${(this.bw - this.rand).toFixed(2)} ${(this.bh - y + 10).toFixed(2)} l S\n` +
        `0.45 0.45 0.45 rg BT /F1 7.5 Tf 1 0 0 1 ${this.rand} ${(this.bh - y).toFixed(2)} Tm (${links}) Tj ET\n` +
        `0.45 0.45 0.45 rg BT /F1 7.5 Tf 1 0 0 1 ${xr.toFixed(2)} ${(this.bh - y).toFixed(2)} Tm (${rechts}) Tj ET\n`;
    });

    // Objekte: 1 Katalog, 2 Seitenbaum, 3+4 Schriften, dann die Fotos, dann je Seite Seite + Strom
    const n = inhalte.length;
    const ersteSeite = 5 + this.bilder.length;
    const seitenIds = inhalte.map((_, i) => ersteSeite + i * 2);
    // Jede Seite darf auf alle Bilder zugreifen – das ist erlaubt und spart Verwaltung
    const bildRes = this.bilder.length
      ? ' /XObject << ' + this.bilder.map((_, i) => `/Bi${i} ${5 + i} 0 R`).join(' ') + ' >>'
      : '';
    const objekte: string[] = [
      `<< /Type /Catalog /Pages 2 0 R >>`,
      `<< /Type /Pages /Kids [${seitenIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${n} >>`,
      `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`,
      `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`,
    ];
    // Die Fotos selbst: das JPEG wandert unverändert hinein (Filter DCTDecode)
    for (const b of this.bilder) {
      objekte.push(`<< /Type /XObject /Subtype /Image /Width ${b.breite} /Height ${b.hoehe} `
        + `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${b.bytes.length} >>\nstream\n${b.bytes}\nendstream`);
    }
    for (const [i, inhalt] of inhalte.entries()) {
      objekte.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.bw} ${this.bh}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${bildRes} >> /Contents ${ersteSeite + 1 + i * 2} 0 R >>`);
      objekte.push(`<< /Length ${nachWinAnsi(inhalt).length} >>\nstream\n${inhalt}\nendstream`);
    }

    // Datei zusammensetzen und dabei die Byte-Positionen merken (für die Querverweistabelle)
    let datei = '%PDF-1.4\n%äöü\n';
    const stellen: number[] = [];
    for (const [i, o] of objekte.entries()) {
      stellen.push(nachWinAnsi(datei).length);
      datei += `${i + 1} 0 obj\n${o}\nendobj\n`;
    }
    const xref = nachWinAnsi(datei).length;
    datei += `xref\n0 ${objekte.length + 1}\n0000000000 65535 f \n`;
    for (const s of stellen) datei += `${String(s).padStart(10, '0')} 00000 n \n`;
    datei += `trailer\n<< /Size ${objekte.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

    return new Uint8Array(nachWinAnsi(datei));
  }

  /** Das fertige PDF als Blob (zum Herunterladen oder Teilen) */
  blob(): Blob {
    const b = this.bytes();
    return new Blob([b.buffer as ArrayBuffer], { type: 'application/pdf' });
  }
}
