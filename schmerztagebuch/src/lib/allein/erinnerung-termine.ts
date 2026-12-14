// erinnerung-termine.ts – reine Kalenderrechnung für die Handy-Erinnerung (Paket F5, 14.12.2026).
//
// Ohne Capacitor und ohne Svelte, damit test/erinnerung.mjs sie direkt in Node prüfen kann.
// Immer lokal rechnen (new Date(j, m, t, h, min)), nie „+ 24 Stunden“: sonst verrutscht die Uhrzeit
// bei der Umstellung auf Sommer- bzw. Winterzeit um eine Stunde.

const UHR = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Die nächsten `tage` Erinnerungen zur Uhrzeit „HH:MM“. Heute entfällt, wenn schon eingetragen oder die Uhrzeit vorbei ist. */
export function termine(jetzt: Date, uhrzeit: string, heuteSchon: boolean, tage = 30): Date[] {
  const m = UHR.exec(uhrzeit);
  if (!m || tage <= 0) return [];
  const h = Number(m[1]), min = Number(m[2]);
  const j = jetzt.getFullYear(), mo = jetzt.getMonth(), t = jetzt.getDate();
  // Heute noch dran? Nur wenn nicht eingetragen und die Uhrzeit noch kommt
  const heute = new Date(j, mo, t, h, min);
  let start = !heuteSchon && heute.getTime() > jetzt.getTime() ? 0 : 1;
  const liste: Date[] = [];
  // Tag für Tag weiterzählen – Monats- und Jahreswechsel erledigt Date selbst
  for (let i = 0; i < tage; i++, start++) liste.push(new Date(j, mo, t + start, h, min));
  return liste;
}

/** Derselbe Kalendertag einen Tag später, gleiche Uhrzeit (für die Ersatz-Erinnerung nach dem letzten Termin). */
export function folgetag(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, d.getHours(), d.getMinutes());
}

/** Letzte geplante Meldung (Ersatz-Erinnerung einen Tag nach dem letzten Termin) oder null bei ungültiger Uhrzeit. */
export function geplantBis(jetzt: Date, uhrzeit: string, heuteSchon: boolean, tage = 30): Date | null {
  const liste = termine(jetzt, uhrzeit, heuteSchon, tage);
  return liste.length ? folgetag(liste[liste.length - 1]) : null;
}

/**
 * Wie der Heimserver (server/erinnerung.go): Gibt es eine Tagesabfrage (Befinden, art 'tag') mit
 * Ereigniszeit (sonst Eingabezeit) ab heute 0:00 Uhr Ortszeit? Dann fällt die heutige Erinnerung aus.
 */
export function heuteSchonEingetragen(liste: { art: string; ereignis?: string; eingabe?: string }[], jetzt = new Date()): boolean {
  const tagesbeginn = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate()).getTime();
  return liste.some((b) => {
    if (b.art !== 'tag') return false;
    const zeit = Date.parse(b.ereignis || b.eingabe || '');
    return !Number.isNaN(zeit) && zeit >= tagesbeginn;
  });
}
