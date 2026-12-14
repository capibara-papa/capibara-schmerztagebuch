// zeitraum.ts – Zeitraum-Auswahl für den Report (bisher in Export.svelte) plus „Seit Arzttermin“.
// Tagesgrenzen nur über lokale Kalenderrechnung (new Date(j, m, t)), nie mit festen 24 h (Sommerzeit).

import type { ArztFrage } from './speicher.svelte';
import { datumText } from './zeit';

/** Feste Zeiträume – gleiche Werte und Texte wie bisher in Export.svelte */
export const ZEITRAEUME = [['30', '30 Tage'], ['90', '3 Monate'], ['180', '6 Monate'], ['365', '1 Jahr'], ['alle', 'Alles']] as const;

/** Beginn des lokalen Kalendertags */
const tagesbeginn = (ms: number) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

/** Zeitpunkt des neuesten „besprochen“ VOR vorMs (Standard: vor heute – der heutige Termin zählt noch nicht) */
export function letzterArzttermin(fragen: ArztFrage[], vorMs = tagesbeginn(Date.now())): number | null {
  let neuester: number | null = null;
  for (const f of fragen) {
    if (!f.besprochen) continue;
    const t = Date.parse(f.besprochen);
    if (!Number.isNaN(t) && t < vorMs && (neuester === null || t > neuester)) neuester = t;
  }
  return neuester;
}

/** Auswahl für die Knöpfe: bisherige Zeiträume, dazu „Seit Arzttermin (TT.MM.)“, wenn es einen gibt */
export function zeitraeume(fragen: ArztFrage[], jetzt = Date.now()): [string, string][] {
  const liste: [string, string][] = ZEITRAEUME.map(([w, t]) => [w, t]);
  const termin = letzterArzttermin(fragen, tagesbeginn(jetzt));
  if (termin !== null) {
    const tt = new Date(termin).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
    liste.push(['arzt', `Seit Arzttermin (${tt})`]);
  }
  return liste;
}

/** Beginn des Zeitraums in Millisekunden (0 = alles; „arzt“ ohne Termin ebenfalls alles) */
export function zeitraumVon(wert: string, fragen: ArztFrage[], jetzt = Date.now()): number {
  if (wert === 'alle') return 0;
  if (wert === 'arzt') return letzterArzttermin(fragen, tagesbeginn(jetzt)) ?? 0;
  const tage = Number(wert);
  if (!Number.isFinite(tage)) return 0;
  // N Kalendertage zurück, gleiche Uhrzeit (sommerzeitsicher)
  const d = new Date(jetzt);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - tage, d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds()).getTime();
}

/** Zeitraum als Klartext, wie im Kopf des Berichts (identisch zu den bisherigen Texten) */
export const zeitraumText = (wert: string, vonMs: number, jetzt = Date.now()) => (wert === 'alle'
  ? 'alle Einträge'
  : `${datumText(new Date(vonMs).toISOString())} bis ${datumText(new Date(jetzt).toISOString())}`);
