// suche.ts – Direktwahl: per Texteingabe sofort zu einer Körperstelle springen.
//
// Beispiel: „schulter re“ → „Rechte Schulter“ (öffnet die Schulter-Ansicht zum genaueren Wählen),
//           „bizeps li“   → „Linke Schulter › … › Lange Bizepssehne“.
// Das Verzeichnis wird einmal aus allen Ansichten aufgebaut (Hauptzonen und alle tieferen Ebenen).
// Abkürzungen: re / r / rechts = rechte Seite, li / l / links = linke Seite. Umlaute sind egal (ue = ü).

import { VORN, HINTEN, ansichtZu } from './koerper';
import { ANSICHTEN } from './anatomie';
import { einstellungen } from '../einstellungen.svelte';
import { darfTiefer, istFeinwahl } from './ebenen';

/** Geöffnete Ansichten ohne Feinwahl (Feinwahl ist keine eigene Ebene) */
const offen = (stapel: Ebene[]) => stapel.filter((e) => !istFeinwahl(e.id)).map((e) => e.id);

/** Eine geöffnete Ebene der Körpergrafik (wie in Koerpergrafik.svelte) */
interface Ebene { id: string; spiegeln: boolean; vorsatz: string }

/** Ein Suchtreffer: Anzeigetext und die Ebenen, die dafür geöffnet werden */
export interface Treffer {
  text: string;      // z. B. „Rechte Schulter › Schulter vorn › Oberarmkopf“
  stapel: Ebene[];   // geöffnete Ebenen (letzte = sichtbare Ansicht)
  name?: string;     // voller Name der Stelle, wenn sie in der sichtbaren Ansicht liegt
  such: string;      // vereinfachter Text zum Vergleichen
  stufe: number;     // Tiefe (für die Reihenfolge: einfache Treffer zuerst)
}

/** Text vereinfachen: klein, ohne Umlaut-Punkte, ae/oe/ue wie a/o/u */
const einfach = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/ß/g, 'ss').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');

// Führen mehrere Stellen in dieselbe Tiefenansicht, zählt der Weg über diese Stellen (kurze, klare Treffer)
const VORRANG = ['Schulter vorn', 'Schulter hinten', 'Gelenkspalt innen', 'Hüftgelenk vorn', 'Ellenbeuge', 'Handgelenk Mitte', 'Sprunggelenk vorn'];

// Allgemeine Ansichten (jede Sehne, jedes Band, jeder Wirbel): ihre Stellen gelten für jeden Weg dorthin
const ALLGEMEIN = ['sehne_abschnitte', 'band_abschnitte', 'wirbel_segment'];

let verzeichnis: Treffer[] | null = null;
let verzeichnisFigur = '';

/** Stellen, die nur bei einer Figur gelten (z. B. Penis beim Mann), nur bei dieser Figur anbieten */
const passtZurFigur = (z: { nur?: string[] }) => !z.nur || z.nur.includes(einstellungen.figur);

/** Verzeichnis aller Stellen aufbauen (einmalig) */
function aufbauen(): Treffer[] {
  const liste: Treffer[] = [];
  const texte = new Set<string>(), regionen = new Set<string>();
  const dazu = (text: string, stapel: Ebene[], stufe: number, name?: string) => {
    if (texte.has(text)) return;
    texte.add(text);
    liste.push({ text, stapel, name, stufe, such: einfach(text) });
  };
  /** Erstes Wort eines Namens („Innenmeniskus – Hinterhorn“ → „innenmeniskus“) */
  const erstes = (s: string) => einfach(s).split(/[^a-z0-9-]+/)[0];
  /**
   * Alle Stellen einer Region aufnehmen, Ebene für Ebene (zuerst die nahen, dann die tieferen).
   * Führen mehrere Stellen in dieselbe Tiefenansicht, wird sie nur einmal durchgegangen; jede Stelle
   * darin wird dem passenden Weg zugeordnet (z. B. „Innenmeniskus › Innenmeniskus – Hinterhorn“).
   */
  const hinab = (start: Ebene[], anfang: string[]) => {
    type Weg = { stapel: Ebene[]; krumen: string[] };
    const wege = new Map<string, Weg[]>([[start.at(-1)!.id, [{ stapel: start, krumen: anfang }]]]);
    const reihe = [start.at(-1)!.id];
    // 1. Durchgang: alle erreichbaren Ansichten mit ihren Wegen sammeln
    for (let i = 0; i < reihe.length; i++) {
      const erster = wege.get(reihe[i])![0], oben = erster.stapel.at(-1)!;
      if (istFeinwahl(oben.id)) continue;             // aus der Feinwahl geht es nicht weiter hinein
      const zonen = [...(ANSICHTEN[oben.id]?.zonen ?? [])].sort((a, b) => Number(VORRANG.includes(b.name)) - Number(VORRANG.includes(a.name)));
      for (const z of zonen) {
        if (!passtZurFigur(z)) continue;
        if (!z.tiefer || !ANSICHTEN[z.tiefer]) continue;
        if (!istFeinwahl(z.tiefer) && !darfTiefer(offen(erster.stapel), z.tiefer)) continue; // höchstens 4 Ebenen, kein Kreis
        // Voller Name wie in Ansicht.svelte: „Rechte Schulter: Schulter vorn – Oberarmkopf“
        const name = oben.vorsatz.includes(': ') ? `${oben.vorsatz} – ${z.name}` : `${oben.vorsatz}: ${z.name}`;
        const weg = { stapel: [...erster.stapel, { id: z.tiefer, spiegeln: oben.spiegeln, vorsatz: name }], krumen: [...erster.krumen, z.name] };
        if (wege.has(z.tiefer)) wege.get(z.tiefer)!.push(weg);
        else { wege.set(z.tiefer, [weg]); reihe.push(z.tiefer); }
      }
    }
    // 2. Durchgang: Stellen jeder Ansicht eintragen
    for (const id of reihe) {
      const alle = wege.get(id)!;
      for (const z of ANSICHTEN[id]?.zonen ?? []) {
        if (!passtZurFigur(z)) continue;
        const passend = alle.filter((w) => erstes(w.krumen.at(-1)!) === erstes(z.name));
        const gewaehlt = passend.length ? passend : ALLGEMEIN.includes(id) ? alle : [alle[0]];
        for (const w of gewaehlt) {
          const oben = w.stapel.at(-1)!;
          const name = oben.vorsatz.includes(': ') ? `${oben.vorsatz} – ${z.name}` : `${oben.vorsatz}: ${z.name}`;
          const text = [...w.krumen, z.name].join(' › ');
          if (z.tiefer && ANSICHTEN[z.tiefer] && darfTiefer(offen(w.stapel), z.tiefer)) dazu(text, [...w.stapel, { id: z.tiefer, spiegeln: oben.spiegeln, vorsatz: name }], w.stapel.length);
          else dazu(text, w.stapel, w.stapel.length, name);
        }
      }
    }
  };
  for (const zone of [...VORN, ...HINTEN]) {
    const e = ansichtZu(zone);
    if (!e) continue;
    dazu(zone.name, [e], 0);   // Hauptzone, z. B. „Rechter Oberarm“
    dazu(e.vorsatz, [e], 0);   // Region, z. B. „Rechter Arm“
    if (regionen.has(e.id + e.vorsatz)) continue;
    regionen.add(e.id + e.vorsatz);
    hinab([e], [e.vorsatz]);
  }
  return liste;
}

/** Sucht Stellen zu einer Eingabe (höchstens `anzahl` Treffer, einfache zuerst) */
export function suchen(eingabe: string, anzahl = 8): Treffer[] {
  const worte = einfach(eingabe).split(/[^a-z0-9]+/).filter(Boolean)
    .map((w) => (['re', 'r', 'rechts'].includes(w) ? 'recht' : ['li', 'l', 'links'].includes(w) ? 'link' : w));
  if (!worte.length || worte.join('').length < 2) return [];
  // neu aufbauen, wenn die Figur gewechselt wurde (Mann/Frau/Divers haben teils andere Stellen)
  if (!verzeichnis || verzeichnisFigur !== einstellungen.figur) { verzeichnis = aufbauen(); verzeichnisFigur = einstellungen.figur; }
  return verzeichnis.filter((t) => worte.every((w) => t.such.includes(w)))
    .sort((a, b) => a.stufe - b.stufe || a.text.length - b.text.length)
    .slice(0, anzahl);
}
