// monat.ts – Daten für den Monatskalender: stärkster Schmerz je Tag eines Monats.
// Tage nur über lokale Kalenderrechnung (new Date(j, m, t)) – nie mit festen 24 h (Sommerzeit).

import type { SchmerzEintrag } from './speicher.svelte';

export interface MonatsTag { tag: number; max: number | null }
export interface Monat { jahr: number; monat0: number }

/** Alle Tage des Monats (monat0: 0 = Januar) mit dem stärksten Schmerzwert oder null */
export function monatsTage(werte: SchmerzEintrag[], jahr: number, monat0: number): MonatsTag[] {
  const anzahl = new Date(jahr, monat0 + 1, 0).getDate();   // Tag 0 des Folgemonats = letzter Tag
  const max: (number | null)[] = Array(anzahl).fill(null);
  for (const w of werte) {
    const d = new Date(w.ereignis);
    if (Number.isNaN(d.getTime()) || d.getFullYear() !== jahr || d.getMonth() !== monat0) continue;
    const i = d.getDate() - 1, s = Number(w.staerke);
    max[i] = max[i] === null ? s : Math.max(max[i]!, s);
  }
  return max.map((m, i) => ({ tag: i + 1, max: m }));
}

/** Monate von „von“ bis „bis“ (je einschließlich), neueste zuletzt, höchstens die letzten N */
export function monateZwischen(vonMs: number, bisMs: number, hoechstens: number): Monat[] {
  const von = new Date(vonMs), bis = new Date(bisMs);
  const start = von.getFullYear() * 12 + von.getMonth(), ende = bis.getFullYear() * 12 + bis.getMonth();
  const liste: Monat[] = [];
  // Vom neuesten Monat rückwärts, bis die Grenze oder der Anfang erreicht ist
  for (let n = ende; n >= start && liste.length < hoechstens; n--) liste.unshift({ jahr: Math.floor(n / 12), monat0: n % 12 });
  return liste;
}
