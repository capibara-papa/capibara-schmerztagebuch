// vital.ts – Rechenhilfen für Blutzucker und Blutdruck (Feld „Diabetes & Blutdruck“, 22.11.2026).
// Nur Zählen und Mitteln – keine medizinische Bewertung.
import type { Vitalwert } from './speicher.svelte';

export type Tendenz = 'steigend' | 'gleich' | 'fallend' | null;

/** Grenzen der Eingabe (alles außerhalb ist sehr wahrscheinlich vertippt) */
export const GRENZEN = { zucker: [20, 600], sys: [60, 260], dia: [30, 160], puls: [30, 220] } as const;

/** Ab welcher Veränderung über die Messreihe ein Pfeil nicht mehr „gleich“ zeigt */
export const SCHWELLE = { zucker: 10, blutdruck: 5 }; // mg/dl bzw. mmHg

/**
 * Tendenz aus den letzten (bis zu) 10 Werten: Ausgleichsgerade durch die Werte, Veränderung
 * von der ersten bis zur letzten Messung entlang dieser Geraden. Unter 3 Werten → keine Aussage.
 */
export function tendenz(werte: number[], schwelle: number): Tendenz {
  const w = werte.slice(-10);
  const n = w.length;
  if (n < 3) return null;
  const mx = (n - 1) / 2, my = w.reduce((a, b) => a + b, 0) / n;
  let zaehler = 0, nenner = 0;
  w.forEach((y, x) => { zaehler += (x - mx) * (y - my); nenner += (x - mx) ** 2; });
  const veraenderung = (zaehler / nenner) * (n - 1);
  if (veraenderung >= schwelle) return 'steigend';
  if (veraenderung <= -schwelle) return 'fallend';
  return 'gleich';
}

export const PFEIL: Record<Exclude<Tendenz, null>, string> = { steigend: '↗', gleich: '→', fallend: '↘' };
/** Für das PDF (Standardschrift kennt keine Pfeile) */
export const PFEIL_PDF: Record<Exclude<Tendenz, null>, string> = { steigend: 'steigend', gleich: 'gleich', fallend: 'fallend' };

/** Tendenzen für Blutzucker und Blutdruck (systolisch – der obere Wert ist der aussagekräftigere) */
export function tendenzen(liste: Vitalwert[]) {
  const zucker = liste.filter((v) => v.zucker !== undefined).map((v) => v.zucker!);
  const sys = liste.filter((v) => v.sys !== undefined).map((v) => v.sys!);
  return { zucker: tendenz(zucker, SCHWELLE.zucker), blutdruck: tendenz(sys, SCHWELLE.blutdruck) };
}

/** Kurzfassung für den Report: Anzahl, Mittel, kleinster/größter Wert */
export function kennzahlen(zahlen: number[]) {
  if (!zahlen.length) return null;
  const mittel = zahlen.reduce((a, b) => a + b, 0) / zahlen.length;
  return { anzahl: zahlen.length, mittel: Math.round(mittel), min: Math.min(...zahlen), max: Math.max(...zahlen) };
}

/** Eingabe prüfen: liefert Fehlertext oder null */
export function pruefen(v: { zucker?: number; sys?: number; dia?: number; puls?: number }): string | null {
  const hat = (x?: number) => x !== undefined && !Number.isNaN(x);
  if (!hat(v.zucker) && !hat(v.sys) && !hat(v.dia)) return 'Bitte Blutzucker oder Blutdruck eintragen.';
  if (hat(v.sys) !== hat(v.dia)) return 'Beim Blutdruck bitte beide Werte eintragen (oben und unten).';
  for (const [k, [min, max]] of Object.entries(GRENZEN) as [keyof typeof GRENZEN, readonly [number, number]][]) {
    const x = v[k];
    if (hat(x) && (x! < min || x! > max)) return `${({ zucker: 'Blutzucker', sys: 'Blutdruck oben', dia: 'Blutdruck unten', puls: 'Puls' })[k]}: ${x} ist ungewöhnlich – bitte prüfen (${min}–${max}).`;
  }
  if (hat(v.sys) && hat(v.dia) && v.dia! >= v.sys!) return 'Der obere Blutdruckwert muss größer sein als der untere.';
  return null;
}
