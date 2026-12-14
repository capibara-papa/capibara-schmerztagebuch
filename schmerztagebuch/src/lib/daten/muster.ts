// muster.ts – Tage MIT einem Auslöser-Merkmal gegen Tage OHNE vergleichen (stärkster Schmerz des Tages).
// Nur Zählen und Mitteln – es wird NICHT behauptet, ein Merkmal „verursache“ Schmerzen.
// Reine Rechnung; Tage werden über das lokale Kalenderdatum bestimmt (sommerzeitsicher).

import type { AusloeserEintrag, SchmerzEintrag } from './speicher.svelte';

/** Je Gruppe (mit / ohne) mindestens so viele Tage, sonst keine Zeile */
const MIN_TAGE = 5;

export interface MusterZeile {
  merkmal: string;      // Anzeige: erste Schreibweise
  mitTage: number;      // Tage mit Schmerzwert UND diesem Merkmal
  ohneTage: number;     // Tage mit Schmerzwert OHNE dieses Merkmal
  mitSchnitt: number;   // Ø Tageshöchstwert an Tagen mit (1 Nachkommastelle)
  ohneSchnitt: number;  // Ø Tageshöchstwert an Tagen ohne
}

/** Lokales Kalenderdatum als Schlüssel (kein Rechnen mit festen 24 h) */
const tag = (iso: string) => new Date(iso).toDateString();
const eineStelle = (x: number) => Math.round(x * 10) / 10;
const schnitt = (l: number[]) => eineStelle(l.reduce((a, b) => a + b, 0) / l.length);

export function musterZeilen(ausl: AusloeserEintrag[], werte: SchmerzEintrag[]): MusterZeile[] {
  // Tageswert = stärkster Schmerz des Tages (nur Tage mit Schmerzwert)
  const tagesMax = new Map<string, number>();
  for (const w of werte) {
    if (Number.isNaN(Date.parse(w.ereignis))) continue;
    const k = tag(w.ereignis), s = Number(w.staerke);
    tagesMax.set(k, Math.max(tagesMax.get(k) ?? -Infinity, s));
  }
  // Tage je Merkmal (groß/klein egal, Anzeige = erste Schreibweise)
  const anzeige = new Map<string, string>();
  const tageJe = new Map<string, Set<string>>();
  for (const a of [...ausl].sort((x, y) => x.ereignis.localeCompare(y.ereignis))) {
    const name = a.merkmal.trim();
    if (!name || Number.isNaN(Date.parse(a.ereignis))) continue;
    const k = name.toLowerCase();
    if (!anzeige.has(k)) anzeige.set(k, name);
    tageJe.set(k, (tageJe.get(k) ?? new Set()).add(tag(a.ereignis)));
  }
  const zeilen: MusterZeile[] = [];
  for (const [k, tage] of tageJe) {
    const mit: number[] = [], ohne: number[] = [];
    for (const [t, max] of tagesMax) (tage.has(t) ? mit : ohne).push(max);
    if (mit.length < MIN_TAGE || ohne.length < MIN_TAGE) continue;
    zeilen.push({ merkmal: anzeige.get(k)!, mitTage: mit.length, ohneTage: ohne.length, mitSchnitt: schnitt(mit), ohneSchnitt: schnitt(ohne) });
  }
  // Größter Unterschied (mit minus ohne) zuerst
  return zeilen.sort((a, b) => (b.mitSchnitt - b.ohneSchnitt) - (a.mitSchnitt - a.ohneSchnitt) || a.merkmal.localeCompare(b.merkmal));
}
