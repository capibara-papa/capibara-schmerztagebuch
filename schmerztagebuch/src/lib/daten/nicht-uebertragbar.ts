// nicht-uebertragbar.ts – Ablage für Einträge, die der Heimserver DAUERHAFT ablehnt (14.12.2026).
//
// Warum: Ein Eintrag, den der Server nie annimmt (z. B. „ungültiger Inhalt“), blieb sonst für immer in der
// Warteschlange und wurde alle 30 Sekunden neu geschickt. Solche Einträge kommen hierher („geparkt“):
//   • Nur bei den festen Gründen unten. Alles andere (Netz weg, Datenbank kurz nicht erreichbar …) gilt als
//     vorübergehend und wird weiter wiederholt – im Zweifel wird NICHT geparkt.
//   • Nichts wird stillschweigend gelöscht: Löschen geht nur über die Oberfläche mit Rückfrage.
//   • Wie die Warteschlange nach Benutzer getrennt (benutzer_id); Einträge anderer Konten bleiben unberührt.

import type { Roh } from './speicher.svelte';

/** Platz im Browser-Speicher */
export const PARK = 'stb-nicht-uebertragbar';

/** Antworttext des Servers bei HTTP 400 (server/daten.go, lokalerServer.ts) – bei EINEM Eintrag dauerhaft */
export const ABGELEHNT = 'Ungültige Anfrage.';

/** Gründe, die sich durch Wiederholen nie ändern (Texte genau wie in server/daten.go) */
export const FESTE_GRUENDE: ReadonlySet<string> = new Set([
  'ungültiger Inhalt',
  'unbekannte Art',
  'Kennung schon mit anderem Inhalt belegt – nichts überschrieben',
  ABGELEHNT, // nur, wenn ein EINZELNER Eintrag abgelehnt wird (zu groß / nicht lesbar)
]);

export interface Geparkt { eintrag: Roh; grund: string; zeit: string }

/** Ist der Grund dauerhaft (= parken) oder vorübergehend (= weiter versuchen)? */
export const istFest = (grund: string): boolean => FESTE_GRUENDE.has(grund);

// ---------- Lesen und Schreiben ----------
function alle(): Geparkt[] {
  try {
    const l = JSON.parse(localStorage.getItem(PARK) ?? '[]');
    return Array.isArray(l) ? l.filter((g) => g?.eintrag?.id) : [];
  } catch { return []; }
}
/** Schreibt die ganze Ablage; false, wenn der Speicher voll/gesperrt ist (dann bleibt alles, wie es war) */
function schreiben(liste: Geparkt[]): boolean {
  try { localStorage.setItem(PARK, JSON.stringify(liste)); return true; } catch { return false; }
}

/** Geparkte Einträge eines Benutzers (neueste zuerst) */
export function geparkte(benutzerId: string | undefined): Geparkt[] {
  return alle().filter((g) => g.eintrag.benutzer_id === benutzerId).sort((a, b) => b.zeit.localeCompare(a.zeit));
}

/**
 * Legt Einträge in die Ablage. Gibt die Kennungen zurück, die sicher gespeichert sind –
 * NUR diese dürfen danach aus der Warteschlange entfernt werden (Speicher voll → leere Menge).
 */
export function parken(liste: { eintrag: Roh; grund: string }[]): Set<string> {
  if (!liste.length) return new Set();
  const neu = new Set(liste.map((g) => g.eintrag.id));
  const zeit = new Date().toISOString();
  // Schon geparkte gleiche Kennung ersetzen (kein Doppel, falls das Entfernen aus der Warteschlange scheiterte)
  const ablage = [...alle().filter((g) => !neu.has(g.eintrag.id)), ...liste.map((g) => ({ ...g, zeit }))];
  return schreiben(ablage) ? neu : new Set();
}

/** Einen geparkten Eintrag herausnehmen; false, wenn nicht gefunden oder Speicher gesperrt */
export function entfernen(id: string): boolean {
  const vorher = alle();
  const nachher = vorher.filter((g) => g.eintrag.id !== id);
  return nachher.length < vorher.length && schreiben(nachher);
}

/** Einen geparkten Eintrag (ohne ihn herauszunehmen) */
export function finden(id: string): Geparkt | undefined {
  return alle().find((g) => g.eintrag.id === id);
}

// ---------- Verständliche Gründe für die Oberfläche ----------
const ERKLAERUNG: Record<string, string> = {
  'ungültiger Inhalt': 'Der Inhalt ist beschädigt und kann nicht gelesen werden.',
  'unbekannte Art': 'Diese Art von Eintrag kennt der Heimserver nicht (vielleicht ist er älter als die App).',
  'Kennung schon mit anderem Inhalt belegt – nichts überschrieben': 'Unter derselben Kennung liegt schon ein anderer Eintrag. Es wurde nichts überschrieben.',
  [ABGELEHNT]: 'Der Eintrag ist zu groß oder nicht lesbar.',
};
export const grundText = (grund: string): string => ERKLAERUNG[grund] ?? grund;

/** Art des Eintrags auf Deutsch (unbekannte Arten so, wie sie sind) */
const ARTEN: Record<string, string> = {
  befinden: 'Befinden', schmerz: 'Schmerz', beschwerde: 'Beschwerde', anamnese: 'Persönliche Angaben',
  einstellungen: 'Einstellungen', markierung: 'Markierung', notiz: 'Tagebuch', foto: 'Foto', medikament: 'Medikament',
  ausloeser: 'Auslöser', arztfrage: 'Frage an den Arzt', vitalwert: 'Werte', dokument: 'Befund', pzn: 'Medikamentenliste',
};
export const artText = (art: string): string => ARTEN[art] ?? art;
