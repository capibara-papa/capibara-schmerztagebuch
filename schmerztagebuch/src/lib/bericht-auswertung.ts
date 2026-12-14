/*
  bericht-auswertung.ts – Auswertungen für den Report (14.12.2026, Paket B):
  „Schmerz vor und nach Medikamenten“, „Auslöser: Tage mit und ohne“ und Monatskalender.
  Wandelt die Report-Einträge (Roh) in die Form der Rechen-Bausteine wirkung.ts, muster.ts, monat.ts um.
  Reine Rechnung – kein Speicher-, Datei- oder Netzzugriff.
*/
import type { Roh, SchmerzEintrag, MedikamentEintrag, AusloeserEintrag } from './daten/speicher.svelte';
import { wirkungZeilen, type WirkungZeile } from './daten/wirkung';
import { musterZeilen, type MusterZeile } from './daten/muster';
import { monatsTage, monateZwischen, type MonatsTag } from './daten/monat';

/** Höchstens so viele Monate zeigt der Kalender (die neuesten) */
const MAX_MONATE = 6;

export interface KalenderMonat { jahr: number; monat0: number; tage: MonatsTag[] }
export interface BerichtAuswertung { wirkung: WirkungZeile[]; muster: MusterZeile[]; kalender: KalenderMonat[] }

const zeitVon = (e: Roh) => e.ereignis ?? e.eingabe;

/** Schmerz-Eintrag (Roh) → Form, die wirkung/muster/monat erwarten (nur die benötigten Felder) */
const alsSchmerz = (e: Roh) => ({
  id: e.id, beschwerde: String(e.inhalt?.beschwerde ?? ''), ereignis: zeitVon(e), eingabe: e.eingabe,
  staerke: Number(e.inhalt?.staerke), zeit: e.inhalt?.zeit,
}) as SchmerzEintrag;

/** Monatsname für Überschriften, z. B. „Dezember 2026“ */
export const monatsTitel = (jahr: number, monat0: number) =>
  new Date(jahr, monat0, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });

/** Leere Felder vor dem 1. eines Monats (Montag = 0) */
export const monatsVersatz = (jahr: number, monat0: number) => (new Date(jahr, monat0, 1).getDay() + 6) % 7;

/**
 * Alle drei Auswertungen für den Report.
 * schmerzen: Schmerzeinträge der gewählten Beschwerden im Zeitraum
 * eintraege: alle aktuellen Einträge im Zeitraum (daraus Medikamente und Auslöser)
 * vonMs/bisMs: Zeitraum (0 = alles); der Kalender beginnt frühestens beim ersten Schmerzeintrag
 */
export function berichtAuswertung(schmerzen: Roh[], eintraege: Roh[], vonMs: number, bisMs: number): BerichtAuswertung {
  const werte = schmerzen.map(alsSchmerz).filter((w) => !Number.isNaN(w.staerke) && !Number.isNaN(Date.parse(w.ereignis)));
  const meds = eintraege.filter((e) => e.art === 'medikament')
    .map((e): MedikamentEintrag => ({ id: e.id, ereignis: zeitVon(e), name: String(e.inhalt?.name ?? '') }));
  const ausl = eintraege.filter((e) => e.art === 'ausloeser')
    .map((e): AusloeserEintrag => ({ id: e.id, ereignis: zeitVon(e), merkmal: String(e.inhalt?.merkmal ?? '') }));

  // Kalender: ohne Schmerzwerte keiner; sonst ab dem ersten Wert (nicht ab 1970 bei „Alles“)
  let kalender: KalenderMonat[] = [];
  // Frühester Wert per Schleife (Math.min(...liste) stößt bei sehr vielen Einträgen an die Grenze der Argumentzahl);
  // unlesbare Zeiten werden übersprungen
  let erster = Infinity;
  for (const w of werte) { const t = Date.parse(w.ereignis); if (t < erster) erster = t; }
  if (werte.length && Number.isFinite(erster)) {
    kalender = monateZwischen(Math.max(vonMs, erster), bisMs, MAX_MONATE)
      .map(({ jahr, monat0 }) => ({ jahr, monat0, tage: monatsTage(werte, jahr, monat0) }));
  }
  return { wirkung: wirkungZeilen(meds, werte), muster: musterZeilen(ausl, werte), kalender };
}
