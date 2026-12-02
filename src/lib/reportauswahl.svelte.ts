/*
  reportauswahl.svelte.ts – was soll in den Report und in die CSV?

  Diese Auswahl muss an allen Stellen dieselbe sein: Der Export steht zweimal in der App
  (als Knopf in der Navigationsleiste und als Karte in „Mein Bereich“). Läge die Auswahl
  in der Komponente, hätte jede Kopie ihre eigene – dann würde die CSV nicht zum Bericht passen.
  Deshalb steht sie hier, einmal für die ganze App.

  Sie wird absichtlich NICHT gespeichert: Nach dem Schließen der App ist wieder alles ausgewählt,
  damit man nicht aus Versehen dauerhaft einen Teil seiner Beschwerden ausblendet.
*/

export const auswahl = $state({
  /** Kennungen der Beschwerden, die hinein sollen. Leere Liste = alle. */
  nur: [] as string[],
  /** Kennungen einzelner Fotos, die NICHT hinein sollen. Leere Liste = alle Fotos der Auswahl. */
  ohneFotos: [] as string[],
  /** Welche Abschnitte gedruckt werden */
  zeigen: { kurz: true, fragen: true, uebersicht: true, kurven: true, begleit: true, befinden: true, medikamente: true, ausloeser: true, fotos: true, einzeln: true },
  /** Blutzucker/Blutdruck (22.11.2026): mit in den Report? und eigener Zeitraum in Tagen (Stellrad) */
  vital: { an: true, tage: 30 },
});

/**
 * Ist gerade irgendein Report offen? (egal ob aus der Leiste oder aus „Mein Bereich“ geöffnet)
 * Damit hebt die Navigationsleiste den Report-Knopf hervor und kann ihn wieder schließen.
 */
export const berichtZustand = $state({ offen: false });

/** Name des Ereignisses, mit dem die App einen offenen Report schließen lässt (z. B. Klick in der Leiste) */
export const BERICHT_SCHLIESSEN = 'stb:bericht-schliessen';

/** Offenen Report schließen – von überall aufrufbar */
export function berichtSchliessen() {
  window.dispatchEvent(new Event(BERICHT_SCHLIESSEN));
}
