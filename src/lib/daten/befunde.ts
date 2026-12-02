// befunde.ts – Kategorien für gescannte Befunde und Dokumente (Bereich „Befunde“, 23.11.2026).
// Feste Kategorien haben eine kurze Kennung; eigene Kategorien werden mit ihrem Namen gespeichert.
import { dokumente } from './speicher.svelte';

export interface Kategorie { id: string; name: string; zeichen: string }

export const KATEGORIEN: Kategorie[] = [
  { id: 'arztbrief', name: 'Arztbrief', zeichen: '✉️' },
  { id: 'befund', name: 'Befund', zeichen: '📋' },
  { id: 'labor', name: 'Laborwerte', zeichen: '🧪' },
  { id: 'bildgebung', name: 'Röntgen / MRT / CT', zeichen: '🩻' },
  { id: 'rezept', name: 'Rezept & Medikationsplan', zeichen: '📝' },
  { id: 'medikament', name: 'Medikament', zeichen: '💊' },
  { id: 'sonstiges', name: 'Sonstiges', zeichen: '📁' },
];

const fest = new Map(KATEGORIEN.map((k) => [k.id, k]));

/** Anzeige einer Kategorie (feste Kennung oder eigener Name) */
export function kategorie(k: string): Kategorie {
  return fest.get(k) ?? { id: k, name: k, zeichen: '🏷️' };
}

/** Eigene Kategorien, die schon benutzt wurden (für die Auswahl) */
export function eigeneKategorien(): string[] {
  return [...new Set(dokumente.map((d) => d.kategorie).filter((k) => !fest.has(k)))].sort((a, b) => a.localeCompare(b, 'de'));
}

/** Vorschlag für den Titel, wenn keiner eingegeben wurde: „Befund vom 23.11.2026“ */
export function titelVorschlag(k: string, datum: string): string {
  const d = new Date(datum + 'T12:00:00');
  return `${kategorie(k).name} vom ${Number.isNaN(d.getTime()) ? datum : d.toLocaleDateString('de-DE')}`;
}
