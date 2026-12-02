// ruhend.ts – Beschwerden, die seit 5 Tagen keinen neuen Wert bekommen haben (Wunsch 22./23.11.2026).
//
// • Sie fallen aus der Liste „Alter Schmerz“ (Doku) und aus den Kurven auf der Seite „Verlauf“ heraus.
// • Gelöscht wird nichts: Sie stehen weiter im Speicher, im Report (gewählter Zeitraum) und unter
//   „Länger ohne Eintrag“ in der Doku – ein Tipp dort trägt wieder ein, dann ist die Beschwerde sofort wieder da.
// • Maßgeblich ist der jüngste Schmerz-Eintrag; ohne Eintrag das Anlegedatum der Beschwerde.
import { schmerzEintraege, alleEintraege } from './speicher.svelte';

export const RUHE_TAGE = 5;

/** Zeitpunkt (ms) des letzten Lebenszeichens einer Beschwerde */
export function zuletztAktiv(beschwerdeId: string): number {
  let t = 0;
  for (const e of schmerzEintraege) {
    if (e.beschwerde !== beschwerdeId) continue;
    t = Math.max(t, Date.parse(e.ereignis) || 0, Date.parse(e.eingabe) || 0);
  }
  if (!t) {
    const roh = alleEintraege.find((e) => e.id === beschwerdeId);
    t = Date.parse(roh?.eingabe ?? '') || 0;
  }
  return t;
}

/** Ruht die Beschwerde (seit mehr als 5 Tagen kein Wert)? */
export function ruht(beschwerdeId: string, jetzt = Date.now()): boolean {
  const t = zuletztAktiv(beschwerdeId);
  return t > 0 && jetzt - t > RUHE_TAGE * 86_400_000;
}
