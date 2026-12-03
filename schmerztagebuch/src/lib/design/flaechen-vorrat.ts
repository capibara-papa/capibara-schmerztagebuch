// flaechen-vorrat.ts – vorausberechnete Flächen „aus einem Guss“ (Gate 2, 02.12.2026: auf dem Handy dauerte das
// Rechnen beim ersten Öffnen bis zu 1,8 s). Erzeugt beim Bauen von test/flaechen-vorberechnen.mjs (fein gerechnet,
// glatte Nähte). Jede Ansicht trägt einen Prüfwert ihrer Zeichnung – passt er nicht (Zeichnung geändert, Daten
// nicht neu erzeugt), wird stattdessen in der App gerechnet.
import daten from './flaechen-daten.json';
import { zeichnungsPruefwert } from './flaechen-messen';
import type { Ansicht, AZone } from './typen';

interface Eintrag { pruef: string; formen: Record<string, string> }
const VORRAT = daten as Record<string, Eintrag>;

/** Schlüssel: Ansichten mit figur-abhängigen Stellen (z. B. Genitalbereich) gibt es je Figur */
export const vorratSchluessel = (id: string, a: Ansicht, figur: string): string =>
  a.zonen.some((z) => z.nur) ? `${id}|${figur}` : id;

/** Vorausberechnete Formen, wenn vorhanden und zur aktuellen Zeichnung passend */
export function vorberechnet(id: string, a: Ansicht, zonen: AZone[], figur: string): Record<string, string> | null {
  const e = VORRAT[vorratSchluessel(id, a, figur)];
  return e && e.pruef === zeichnungsPruefwert(a, zonen) ? e.formen : null;
}
