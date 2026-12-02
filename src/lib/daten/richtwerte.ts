// richtwerte.ts – leichte Farbmarkierung für Blutzucker, Blutdruck, Puls und Gewicht (Wunsch 22.11.2026).
//
// Nur eine GROBE ORIENTIERUNG nach allgemeinen Richtwerten – keine Diagnose, keine Therapieempfehlung.
// Persönliche Zielwerte legt die Ärztin / der Arzt fest. Das steht auch sichtbar auf der Seite.
//
// Quellen der Grenzen (vereinfacht):
//  • Blutdruck: Einteilung der Europäischen Gesellschaften für Kardiologie/Hypertonie (ESC/ESH):
//    optimal < 120/80, normal < 130/85, hoch-normal < 140/90, Grad 1 < 160/100, Grad 2 < 180/110, Grad 3 darüber.
//    Ab 65 Jahren gilt ein oberer Wert von 130–139 als üblicher Zielbereich → dort noch grün.
//  • Puls in Ruhe: 60–100 Schläge/min üblich.
//  • Blutzucker (ohne Unterscheidung nüchtern/nach dem Essen): unter 70 mg/dl = Unterzucker, 70–140 üblich.
//  • Gewicht über den BMI (kg / m²), Wohlfühlbereich nach Alter (ältere Tabelle des US-National Research Council):
//    19–24 J. 19–24 · 25–34 J. 20–25 · 35–44 J. 21–26 · 45–54 J. 22–27 · 55–64 J. 23–28 · ab 65 J. 24–29.
//    Für diese Richtwerte macht das Geschlecht keinen Unterschied.
import { anamnese } from '../anamnese.svelte';

export type Stufe = 'gut' | 'leicht' | 'deutlich' | 'stark';
export interface Bewertung { stufe: Stufe; text: string }

/** Farben: grün → gelb → orange → rot (leicht, damit es nicht schreit) */
export const STUFEN_FARBE: Record<Stufe, string> = { gut: '#3F9D4A', leicht: '#C9A227', deutlich: '#E07B24', stark: '#C62828' };

/** Alter in Jahren aus „Meine Person“ (oder null) */
export function alter(heute = new Date()): number | null {
  const g = anamnese.geburtsdatum ? new Date(anamnese.geburtsdatum) : null;
  if (!g || Number.isNaN(g.getTime())) return null;
  let a = heute.getFullYear() - g.getFullYear();
  if (heute < new Date(heute.getFullYear(), g.getMonth(), g.getDate())) a--;
  return a;
}

export function blutdruck(sys: number, dia: number): Bewertung {
  const a = alter() ?? 50;
  if (sys < 90 || dia < 60) return { stufe: sys < 80 || dia < 50 ? 'stark' : 'deutlich', text: 'niedrig' };
  if (sys >= 180 || dia >= 110) return { stufe: 'stark', text: 'sehr hoch' };
  if (sys >= 160 || dia >= 100) return { stufe: 'stark', text: 'hoch (Grad 2)' };
  if (sys >= 140 || dia >= 90) return { stufe: 'deutlich', text: 'erhöht (Grad 1)' };
  if (sys >= 130 || dia >= 85) return a >= 65 ? { stufe: 'gut', text: 'im Zielbereich ab 65' } : { stufe: 'leicht', text: 'hoch-normal' };
  if (sys >= 120 || dia >= 80) return { stufe: 'gut', text: 'normal' };
  return { stufe: 'gut', text: 'optimal' };
}

export function puls(p: number): Bewertung {
  if (p < 40 || p > 130) return { stufe: 'stark', text: p < 40 ? 'sehr niedrig' : 'sehr hoch' };
  if (p < 50 || p > 110) return { stufe: 'deutlich', text: p < 50 ? 'niedrig' : 'hoch' };
  if (p < 60 || p > 100) return { stufe: 'leicht', text: p < 60 ? 'eher niedrig' : 'eher hoch' };
  return { stufe: 'gut', text: 'normal' };
}

export function blutzucker(z: number): Bewertung {
  if (z < 54) return { stufe: 'stark', text: 'Unterzucker' };
  if (z < 70) return { stufe: 'stark', text: 'niedrig' };
  if (z <= 140) return { stufe: 'gut', text: 'im üblichen Bereich' };
  if (z <= 180) return { stufe: 'leicht', text: 'erhöht' };
  if (z <= 250) return { stufe: 'deutlich', text: 'hoch' };
  return { stufe: 'stark', text: 'sehr hoch' };
}

/** BMI-Wohlfühlbereich nach Alter */
export function bmiBereich(a: number | null): [number, number] {
  if (a === null || a < 25) return [19, 24];
  if (a < 35) return [20, 25];
  if (a < 45) return [21, 26];
  if (a < 55) return [22, 27];
  if (a < 65) return [23, 28];
  return [24, 29];
}

/** Gewicht → BMI → Stufe; ohne Größe keine Bewertung (null) */
export function gewicht(kg: number): (Bewertung & { bmi: number }) | null {
  const cm = anamnese.groesseCm;
  if (!cm || cm < 100) return null;
  const bmi = Math.round((kg / (cm / 100) ** 2) * 10) / 10;
  const [lo, hi] = bmiBereich(alter());
  const t = (s: string) => `BMI ${String(bmi).replace('.', ',')} · ${s}`;
  if (bmi < lo - 2.5) return { bmi, stufe: 'stark', text: t('deutlich unter dem Wohlfühlbereich') };
  if (bmi < lo) return { bmi, stufe: 'leicht', text: t('etwas unter dem Wohlfühlbereich') };
  if (bmi <= hi) return { bmi, stufe: 'gut', text: t('im Wohlfühlbereich') };
  if (bmi <= hi + 5) return { bmi, stufe: 'leicht', text: t('über dem Wohlfühlbereich') };
  if (bmi <= hi + 10) return { bmi, stufe: 'deutlich', text: t('deutlich darüber') };
  return { bmi, stufe: 'stark', text: t('stark darüber') };
}

/**
 * BMI-Balken (22.11.2026): rot (deutlich zu wenig) → orange/gelb → grün (Wohlfühlbereich) → gelb/orange → rot (zu viel),
 * Skala 15–40. Liefert den CSS-Verlauf und die Position (0–100 %) des Werts.
 * Die Farbstellen passen zu den Stufen in gewicht(): unter lo − 2,5 „deutlich unter“ = rot.
 */
export const BMI_SKALA = { von: 15, bis: 40 };
export function bmiBalken(bmi: number): { verlauf: string; position: number } {
  const [lo, hi] = bmiBereich(alter());
  const p = (w: number) => Math.min(100, Math.max(0, Math.round(((w - BMI_SKALA.von) / (BMI_SKALA.bis - BMI_SKALA.von)) * 1000) / 10));
  const verlauf = `linear-gradient(90deg, #C62828 0%, #C62828 ${p(lo - 4)}%, #E07B24 ${p(lo - 2.5)}%, #E8C547 ${p(lo - 1)}%, `
    + `#3F9D4A ${p(lo)}%, #3F9D4A ${p(hi)}%, #E8C547 ${p(hi + 3)}%, #E07B24 ${p(hi + 7)}%, #C62828 ${p(hi + 11)}%, #C62828 100%)`;
  return { verlauf, position: Math.min(100, Math.max(0, p(bmi))) };
}

/** Die schlechtere zweier Bewertungen (z. B. Blutdruck + Puls in einer Zeile) */
const RANG: Record<Stufe, number> = { gut: 0, leicht: 1, deutlich: 2, stark: 3 };
export const schlechtere = (a: Bewertung, b: Bewertung | null) => (b && RANG[b.stufe] > RANG[a.stufe] ? b : a);
