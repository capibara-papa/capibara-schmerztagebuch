// wirkung.ts – „Hat das Medikament geholfen?“: Schmerzwert vor und nach einer Einnahme vergleichen.
// Nur Zählen und Mitteln – keine Bewertung, keine Diagnose. Reine Rechnung ohne Speicher- oder Netzzugriff.

import type { MedikamentEintrag, SchmerzEintrag } from './speicher.svelte';

const MIN = 60_000;
/** Einträge desselben Namens innerhalb von 2 Minuten zählen als EINE Einnahme (Doppeltipp) */
const DOPPELT_MS = 2 * MIN;
/** Fenster für den Wert „danach“: 30 bis 240 Minuten nach der Einnahme (Grenzen zählen mit) */
const NACH_VON = 30 * MIN, NACH_BIS = 240 * MIN;
/** Wert „davor“ höchstens 6 Stunden vor der Einnahme */
const VOR_MAX = 6 * 60 * MIN;
/** Rückfrage „Hat es geholfen?“: 60 bis 240 Minuten nach der Einnahme */
const FRAGE_VON = 60 * MIN, FRAGE_BIS = 240 * MIN;
/** Erst ab so vielen Vorher-Nachher-Paaren erscheint ein Medikament */
const MIN_PAARE = 3;

export interface WirkungZeile {
  name: string;        // Anzeigename (erste Schreibweise)
  paare: number;       // Anzahl Einnahmen mit Wert davor und danach
  vorher: number;      // Ø Schmerz davor (1 Nachkommastelle)
  nachher: number;     // Ø Schmerz danach (1 Nachkommastelle)
  niedriger: number;   // so oft war der Wert danach niedriger
  gleich: number;      // … gleich
  hoeher: number;      // … höher
}

export interface Einnahme { name: string; ms: number; iso: string }

const ms = (iso: string) => Date.parse(iso);
const eineStelle = (x: number) => Math.round(x * 10) / 10;

/** Nur genaue Zeitpunkte taugen zum Vergleich (Nachträge „morgens“, „ganzer Tag“ … nicht) */
const genau = (w: SchmerzEintrag) => !w.zeit || w.zeit.art === 'zeitpunkt';

/** Einnahmen bilden: Namen groß/klein egal (wie in kurzfassung.ts), Doppeltipps zusammenfassen */
export function einnahmen(meds: MedikamentEintrag[]): Einnahme[] {
  const anzeige = new Map<string, string>();   // kleingeschrieben → erste Schreibweise
  const sortiert = meds
    .map((m) => ({ name: m.name.trim(), ms: ms(m.ereignis), iso: m.ereignis }))
    .filter((m) => m.name && !Number.isNaN(m.ms))
    .sort((a, b) => a.ms - b.ms);
  const ergebnis: Einnahme[] = [];
  const letzteJeName = new Map<string, number>();  // Beginn der letzten Einnahme je Name
  for (const m of sortiert) {
    const k = m.name.toLowerCase();
    if (!anzeige.has(k)) anzeige.set(k, m.name);
    const letzte = letzteJeName.get(k);
    // Innerhalb von 2 Minuten nach Beginn der letzten Einnahme: dieselbe Einnahme
    if (letzte !== undefined && m.ms - letzte <= DOPPELT_MS) continue;
    letzteJeName.set(k, m.ms);
    ergebnis.push({ name: anzeige.get(k)!, ms: m.ms, iso: m.iso });
  }
  return ergebnis;
}

/** Werte mit Zeit in Millisekunden, nach Zeit sortiert */
const zeitWerte = (werte: SchmerzEintrag[]) =>
  werte.map((w) => ({ w, ms: ms(w.ereignis) })).filter((x) => !Number.isNaN(x.ms)).sort((a, b) => a.ms - b.ms);

/** Letzter Wert vor (oder genau zur) Einnahme, höchstens 6 h davor; wahlweise nur gleiche Beschwerde */
function wertDavor(liste: { w: SchmerzEintrag; ms: number }[], t: number, beschwerde?: string) {
  let treffer: { w: SchmerzEintrag; ms: number } | null = null;
  for (const x of liste) {
    if (x.ms > t) break;
    if (x.ms >= t - VOR_MAX && (beschwerde === undefined || x.w.beschwerde === beschwerde)) treffer = x;
  }
  return treffer;
}

/** Vorher-Nachher je Medikament (nur Medikamente mit mindestens 3 Paaren) */
export function wirkungZeilen(meds: MedikamentEintrag[], werte: SchmerzEintrag[]): WirkungZeile[] {
  const liste = zeitWerte(werte.filter(genau));
  const jeName = new Map<string, { vor: number[]; nach: number[] }>();
  for (const e of einnahmen(meds)) {
    // Erster Wert 30–240 min danach (höchstens ein Paar je Einnahme)
    const nach = liste.find((x) => x.ms >= e.ms + NACH_VON && x.ms <= e.ms + NACH_BIS);
    if (!nach) continue;
    // Dazu der letzte Wert davor mit derselben Beschwerde
    const vor = wertDavor(liste, e.ms, nach.w.beschwerde);
    if (!vor) continue;
    const z = jeName.get(e.name) ?? { vor: [], nach: [] };
    z.vor.push(Number(vor.w.staerke)); z.nach.push(Number(nach.w.staerke));
    jeName.set(e.name, z);
  }
  const schnitt = (l: number[]) => eineStelle(l.reduce((a, b) => a + b, 0) / l.length);
  return [...jeName]
    .filter(([, z]) => z.vor.length >= MIN_PAARE)
    .map(([name, z]) => ({
      name, paare: z.vor.length, vorher: schnitt(z.vor), nachher: schnitt(z.nach),
      niedriger: z.vor.filter((v, i) => z.nach[i] < v).length,
      gleich: z.vor.filter((v, i) => z.nach[i] === v).length,
      hoeher: z.vor.filter((v, i) => z.nach[i] > v).length,
    }))
    .sort((a, b) => b.paare - a.paare || a.name.localeCompare(b.name));
}

/**
 * Soll gerade „Hat es geholfen?“ gefragt werden? Jüngste Einnahme, die 60–240 min zurückliegt,
 * und seitdem kein Schmerzwert. beschwerde = Beschwerde des letzten Werts davor (≤ 6 h), falls vorhanden.
 */
export function offeneWirkungsFrage(meds: MedikamentEintrag[], werte: SchmerzEintrag[], jetzt = Date.now()):
  { medZeit: string; name: string; beschwerde?: string } | null {
  const imFenster = einnahmen(meds).filter((e) => jetzt - e.ms >= FRAGE_VON && jetzt - e.ms <= FRAGE_BIS);
  const e = imFenster.at(-1);   // sortiert → letzte = jüngste
  if (!e) return null;
  const liste = zeitWerte(werte);
  // Schon ein Wert nach der Einnahme eingetragen? Dann nicht fragen
  if (liste.some((x) => x.ms > e.ms && x.ms <= jetzt)) return null;
  const vor = wertDavor(liste.filter((x) => genau(x.w)), e.ms);
  return { medZeit: e.iso, name: e.name, ...(vor ? { beschwerde: vor.w.beschwerde } : {}) };
}
