// kurzfassung.ts – „Auf einen Blick“ für den Report (Bildschirm und PDF rechnen hiermit dasselbe).
// Nur Zählen und Mitteln – keine Bewertung, keine Diagnose, keine Schlüsse
// (z. B. wird NICHT behauptet, ein Auslöser „verursache“ Schmerzen).

import type { Roh } from './speicher.svelte';

const zeitVon = (e: Roh) => e.ereignis ?? e.eingabe;
const tagVon = (e: Roh) => new Date(zeitVon(e)).toDateString();
const TAG = 86_400_000;

export interface TrendZeile {
  bezeichnung: string;
  jetzt: number | null;      // Ø der letzten 14 Tage
  vorher: number | null;     // Ø der 14 Tage davor
  trend: 'besser' | 'schlechter' | 'gleich' | 'unbekannt';
  starkeTage: number;        // Tage mit mindestens einem Wert ≥ 7 im Zeitraum
  tageMitEintrag: number;    // Tage mit mindestens einem Eintrag im Zeitraum
}

export interface Haeufigkeit { name: string; anzahl: number; tage: number; zuletzt: string }

const schnitt = (w: number[]) => (w.length ? w.reduce((a, b) => a + b, 0) / w.length : null);

/** Ab welcher Änderung des Durchschnitts von „besser/schlechter“ die Rede ist (auf der Skala 1–10) */
export const TREND_SCHWELLE = 0.75;

/**
 * Verlauf je Beschwerde: letzte 14 Tage gegen die 14 Tage davor (immer ab heute gerechnet,
 * unabhängig vom gewählten Zeitraum), dazu starke Tage im gewählten Zeitraum.
 */
export function trends(beschwerden: { id: string; bezeichnung: string }[], alleSchmerzen: Roh[], imZeitraum: (e: Roh) => boolean, jetzt = Date.now()): TrendZeile[] {
  return beschwerden.map((b) => {
    const eigene = alleSchmerzen.filter((s) => s.inhalt?.beschwerde === b.id);
    const werteZwischen = (von: number, bis: number) =>
      eigene.filter((s) => { const t = Date.parse(zeitVon(s)); return t >= von && t < bis; }).map((s) => Number(s.inhalt.staerke));
    const neu = werteZwischen(jetzt - 14 * TAG, jetzt + TAG);
    const alt = werteZwischen(jetzt - 28 * TAG, jetzt - 14 * TAG);
    const j = schnitt(neu), v = schnitt(alt);
    let trend: TrendZeile['trend'] = 'unbekannt';
    if (j !== null && v !== null && neu.length >= 2 && alt.length >= 2) {
      // Hoher Wert = stärkerer Schmerz → steigt der Schnitt, ist es schlechter geworden
      trend = j - v >= TREND_SCHWELLE ? 'schlechter' : v - j >= TREND_SCHWELLE ? 'besser' : 'gleich';
    }
    const imZ = eigene.filter(imZeitraum);
    const starkeTage = new Set(imZ.filter((s) => Number(s.inhalt.staerke) >= 7).map(tagVon)).size;
    return { bezeichnung: b.bezeichnung, jetzt: j, vorher: v, trend, starkeTage, tageMitEintrag: new Set(imZ.map(tagVon)).size };
  }).filter((z) => z.tageMitEintrag > 0 || z.jetzt !== null);
}

/** Wie oft und an wie vielen Tagen kam etwas vor (Medikamente nach Name, Auslöser nach Merkmal) */
export function haeufigkeiten(eintraege: Roh[], schluessel: (e: Roh) => string): Haeufigkeit[] {
  const je = new Map<string, Roh[]>();
  for (const e of eintraege) {
    const k = schluessel(e).trim();
    if (!k) continue;
    // Groß/klein egal: „ibuprofen 400“ und „Ibuprofen 400“ zählen zusammen
    const vorhanden = [...je.keys()].find((x) => x.toLowerCase() === k.toLowerCase()) ?? k;
    je.set(vorhanden, [...(je.get(vorhanden) ?? []), e]);
  }
  return [...je].map(([name, liste]) => ({
    name, anzahl: liste.length, tage: new Set(liste.map(tagVon)).size,
    zuletzt: liste.map(zeitVon).sort().at(-1)!,
  })).sort((a, b) => b.anzahl - a.anzahl || a.name.localeCompare(b.name));
}

/** Pfeil und Wort für den Trend (Farbe ist nie die einzige Information) */
export const TREND_TEXT: Record<TrendZeile['trend'], string> = {
  besser: '↓ besser', schlechter: '↑ stärker', gleich: '→ etwa gleich', unbekannt: '– zu wenig Werte',
};

/** Dasselbe ohne Pfeile – die PDF-Schrift (WinAnsi) kennt keine Pfeilzeichen */
export const TREND_PDF: Record<TrendZeile['trend'], string> = {
  besser: 'besser', schlechter: 'stärker', gleich: 'etwa gleich', unbekannt: 'zu wenig Werte',
};

/** Zahl mit Komma, eine Nachkommastelle */
export const komma = (x: number | null) => (x === null ? '–' : x.toFixed(1).replace('.', ','));
