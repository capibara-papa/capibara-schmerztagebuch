/*
  vital-teile.ts – Diabetes & Blutdruck für Bericht UND PDF (gleiche Quelle → gleicher Inhalt):
  Blutzucker, Insulin, Blutdruck (+ Puls), Notfall-Medikamente – je mit Kurzfassung und Tabelle, neueste zuerst.
  Aus Export.svelte ausgelagert (08.12.2026), Verhalten unverändert.
*/
import type { Vitalwert } from './daten/speicher.svelte';
import { tendenzen, kennzahlen, PFEIL, PFEIL_PDF } from './daten/vital';
import { datumText, uhrText } from './daten/zeit';

export interface VitalTeil { titel: string; text: string; kopf: string[]; zeilen: (string | number)[][]; anteile: number[] }

const wann = (iso: string) => `${datumText(iso)} ${uhrText(iso)}`;
const komma1 = (x: number) => String(x).replace('.', ',');

/** werte: die Vitalwerte im gewählten Zeitraum (älteste zuerst); pdf: ohne Pfeilzeichen */
export function vitalTeile(werte: Vitalwert[], pdf: boolean): VitalTeil[] {
  // Bildschirm: Pfeil + Wort; PDF: nur das Wort (die Standardschrift kennt keine Pfeile)
  const tend = (t: keyof typeof PFEIL | null) => (t ? `, Tendenz ${pdf ? PFEIL_PDF[t] : `${PFEIL[t]} ${PFEIL_PDF[t]}`}` : '');
  const neuZuerst = <T,>(l: T[]) => [...l].reverse();
  const teile: VitalTeil[] = [];
  const zu = werte.filter((v) => v.zucker !== undefined);
  if (zu.length) {
    const k = kennzahlen(zu.map((v) => v.zucker!))!;
    teile.push({ titel: 'Blutzucker', text: `${k.anzahl} Messungen, Ø ${k.mittel} mg/dl (${k.min}–${k.max})${tend(tendenzen(zu.slice(-10)).zucker)}`,
      kopf: ['Datum / Zeit', 'Blutzucker (mg/dl)'], zeilen: neuZuerst(zu).map((v) => [wann(v.ereignis), v.zucker!]), anteile: [55, 45] });
  }
  const ins = werte.filter((v) => v.insulin !== undefined);
  if (ins.length) {
    const summe = ins.reduce((a, v) => a + v.insulin!, 0);
    teile.push({ titel: 'Insulin', text: `${ins.length} Gaben, zusammen ${komma1(summe)} IE`,
      kopf: ['Datum / Zeit', 'Einheiten (IE)', 'Sorte'], zeilen: neuZuerst(ins).map((v) => [wann(v.ereignis), komma1(v.insulin!), v.sorte ?? '']), anteile: [40, 25, 35] });
  }
  const dr = werte.filter((v) => v.sys !== undefined);
  if (dr.length) {
    const ks = kennzahlen(dr.map((v) => v.sys!))!, kd = kennzahlen(dr.map((v) => v.dia!))!;
    teile.push({ titel: 'Blutdruck', text: `${ks.anzahl} Messungen, Ø ${ks.mittel}/${kd.mittel} mmHg (oben ${ks.min}–${ks.max})${tend(tendenzen(dr.slice(-10)).blutdruck)}`,
      kopf: ['Datum / Zeit', 'Blutdruck (mmHg)', 'Puls'], zeilen: neuZuerst(dr).map((v) => [wann(v.ereignis), `${v.sys}/${v.dia}`, v.puls ?? '–']), anteile: [45, 30, 25] });
  }
  const nf = werte.filter((v) => v.notfall);
  if (nf.length) {
    teile.push({ titel: 'Notfall-Medikamente', text: `${nf.length}× genommen`,
      kopf: ['Datum / Zeit', 'Medikament'], zeilen: neuZuerst(nf).map((v) => [wann(v.ereignis), v.notfall!]), anteile: [45, 55] });
  }
  return teile;
}
