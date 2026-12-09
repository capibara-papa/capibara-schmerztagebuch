// zeit.ts – Hilfen rund um Datum und Uhrzeit (deutsche Anzeige, Nachträge, Eingabefelder).
// Gespeichert wird immer als ISO-Zeit in UTC (z. B. „2026-11-15T07:00:00Z“),
// angezeigt wird immer in der Ortszeit des Geräts.

import type { Zeitangabe } from './speicher.svelte';

/** Ergebnis der Zeitwahl: Ereigniszeit und (bei ungefähren Angaben) die Art der Zeitangabe */
export interface ZeitWert { ereignis: string; zeit?: Zeitangabe }

/** Feste Uhrzeiten für „ungefähre“ Tageszeiten (nur zum Einsortieren; angezeigt wird das Wort) */
export const TAGESZEITEN = { morgens: '08:00', mittags: '12:30', abends: '18:00', nachts: '23:00' } as const;
export type Tageszeit = keyof typeof TAGESZEITEN;

const zwei = (n: number) => String(n).padStart(2, '0');

/** Datum in Ortszeit als „JJJJ-MM-TT“ (für <input type="date">) */
export const lokalDatum = (d = new Date()) => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
/** Uhrzeit in Ortszeit als „HH:MM“ (für <input type="time">) */
export const lokalUhr = (d = new Date()) => `${zwei(d.getHours())}:${zwei(d.getMinutes())}`;

/** Ortszeit (Datum + Uhrzeit) → ISO in UTC, sekundengenau */
export const lokalNachIso = (datum: string, uhr: string) =>
  new Date(`${datum}T${uhr}`).toISOString().replace(/\.\d{3}Z$/, 'Z');

/** ISO → Wert für <input type="datetime-local"> („JJJJ-MM-TTTHH:MM“) */
export const feldAusIso = (iso: string) => { const d = new Date(iso); return `${lokalDatum(d)}T${lokalUhr(d)}`; };
/** Wert aus <input type="datetime-local"> → ISO in UTC */
export const isoAusFeld = (feld: string) => new Date(feld).toISOString().replace(/\.\d{3}Z$/, 'Z');

/** „So., 15.11.2026“ */
export const datumText = (iso: string) =>
  new Date(iso).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
/** „14:05“ */
export const uhrText = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

/** Lesbare Zeitangabe je nach Art (genau, Zeitraum, Tageszeit, ganzer Tag) */
export function zeitText(ereignis: string, zeit?: Zeitangabe): string {
  switch (zeit?.art) {
    case 'ganzertag': return `${datumText(ereignis)}, ganzer Tag`;
    case 'tageszeit': return `${datumText(ereignis)}, ${zeit.tageszeit ?? ''}`;
    case 'zeitraum': {
      const bis = zeit.bis ?? ereignis;
      const gleicherTag = new Date(bis).toDateString() === new Date(ereignis).toDateString();
      return `${datumText(ereignis)}, ${uhrText(ereignis)} bis ${gleicherTag ? '' : datumText(bis) + ', '}${uhrText(bis)} Uhr`;
    }
    default: return `${datumText(ereignis)}, ${uhrText(ereignis)} Uhr`;
  }
}

/** Wurde der Eintrag deutlich später eingetragen, als das Ereignis war? (mehr als 1 Stunde) */
export const nachgetragen = (ereignis: string, eingabe: string) => Date.parse(eingabe) - Date.parse(ereignis) > 3_600_000;

/** Liegt ein Zeitpunkt (ISO) auf dem heutigen Kalendertag? */
export const istHeute = (iso?: string) => !!iso && new Date(iso).toDateString() === new Date().toDateString();

/** Kurz für Listen: „heute 14:05“ oder „Mo., 17.11.“ (aus Start.svelte, 09.12.2026) */
export const wannKurz = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (istHeute(iso)) return 'heute ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
};

/** Kurz mit Wochentag und Uhrzeit: „Mo., 16.11., 14:10“ (aus Dokumentation.svelte, 09.12.2026) */
export const datumZeitKurz = (iso: string) => new Date(iso).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
