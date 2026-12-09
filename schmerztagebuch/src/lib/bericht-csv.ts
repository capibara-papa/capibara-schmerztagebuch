/*
  bericht-csv.ts – Tabelle (CSV) für Excel: Einträge inklusive alter Fassungen und Markierungen,
  mit Semikolon getrennt, mit BOM, damit Excel die Umlaute richtig liest.
  Die Auswahl aus dem Report gilt auch hier; was davon gilt, gibt Export.svelte als CsvAuswahl mit.
  Aus Export.svelte ausgelagert (08.12.2026), Verhalten unverändert.
*/
import { vorNeubeginn, type Roh } from './daten/speicher.svelte';
import { datumText, uhrText } from './daten/zeit';

const zeitVon = (e: Roh) => e.ereignis ?? e.eingabe;

/** Was laut Report-Auswahl in die CSV darf */
export interface CsvAuswahl {
  /** liegt der Eintrag im gewählten Zeitraum? */
  imZeitraum: (e: Roh) => boolean;
  /** ist diese Beschwerde (Kennung) gewählt? */
  istGewaehlt: (id: string) => boolean;
  /** darf dieses Foto mit (Abschnitt an, angehakt, passt zur Beschwerden-Auswahl)? */
  fotoDrin: (e: Roh) => boolean;
  zeigen: { befinden: boolean; medikamente: boolean; ausloeser: boolean; fragen: boolean };
  /** Diabetes & Blutdruck: an/aus und Beginn des eigenen Zeitraums */
  vital: { an: boolean; vonMs: number };
  /** Beginn des aktuellen Neubeginns (ältere Einträge bleiben draußen) */
  neubeginnSeit: string | undefined;
}

/** Zelle sicher machen: Anführungszeichen verdoppeln; Formeln (=,+,-,@) entschärfen */
export function zelle(w: unknown): string {
  let t = w === undefined || w === null ? '' : String(w);
  if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
  return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/** Den kompletten CSV-Text bauen (BOM + Kopfzeile + Zeilen, Zeilenende CRLF) */
export function csvText(alleEintraege: Roh[], a: CsvAuswahl): string {
  const nbSeit = a.neubeginnSeit;
  const ersetztDurch = new Map(alleEintraege.filter((e) => e.ersetzt).map((e) => [e.ersetzt!, e.id]));
  const irrtum = new Map(alleEintraege.filter((e) => e.art === 'markierung' && e.inhalt?.irrtuemlich).map((e) => [e.inhalt.ziel, e.inhalt.grund]));
  const kopf = ['Datum', 'Uhrzeit', 'Zeitangabe', 'Art', 'Stelle', 'Geistig (1-10)', 'Körperlich (1-10)', 'Schmerz (1-10)', 'Schmerzart', 'Beeinträchtigungen',
    'Gewicht (kg)', 'Notiz/Text', 'Status', 'Grund', 'Eingetragen am', 'Eingetragen von', 'Kennung', 'Ersetzt Kennung'];
  // Die Auswahl aus dem Report gilt auch hier: abgewählte Beschwerden und Abschnitte bleiben draußen.
  // Markierungen folgen ihrem Ziel – sonst stünde im Export eine Korrektur ohne den Eintrag dazu.
  // Korrigierte Beschwerden bekommen eine neue Kennung – deshalb bis zur neuesten durchgehen
  const neueste = (id: string): string => {
    let x = id;
    const gesehen = new Set<string>();
    while (ersetztDurch.has(x) && !gesehen.has(x)) { gesehen.add(x); x = ersetztDurch.get(x)!; }
    return x;
  };
  const drin = (e: Roh): boolean => {
    // Auch die Beschwerde selbst (Name und Stelle) bleibt draußen, wenn sie abgewählt ist
    if (e.art === 'beschwerde') return a.istGewaehlt(neueste(e.id));
    if (e.art === 'schmerz') return a.istGewaehlt(neueste(e.inhalt?.beschwerde ?? ''));
    if (e.art === 'befinden') return a.zeigen.befinden;
    if (e.art === 'foto') return a.fotoDrin(e);
    if (e.art === 'medikament') return a.zeigen.medikamente;
    if (e.art === 'ausloeser') return a.zeigen.ausloeser;
    if (e.art === 'vitalwert') return a.vital.an && Date.parse(zeitVon(e)) >= a.vital.vonMs;
    if (e.art === 'arztfrage') return a.zeigen.fragen;
    if (e.art === 'markierung') {
      const ziel = alleEintraege.find((x) => x.id === e.inhalt?.ziel);
      return !ziel || drin(ziel);
    }
    return true;
  };
  const zeilen = alleEintraege
    // ohne Einstellungen, Anamnese und ohne Tagebuch-Einträge (die bleiben privat)
    .filter((e) => !['einstellungen', 'anamnese', 'notiz', 'pzn'].includes(e.art) && (a.imZeitraum(e) || e.art === 'vitalwert') && drin(e))
    .filter((e) => !vorNeubeginn(e, nbSeit) && !(e.art === 'markierung' && (e.inhalt?.neubeginn || e.inhalt?.aufheben)))
    .filter((e) => e.art !== 'markierung' || !nbSeit || e.eingabe >= nbSeit)
    .sort((x, y) => zeitVon(x).localeCompare(zeitVon(y)))
    .map((e) => {
      const i = e.inhalt ?? {};
      const status = ersetztDurch.has(e.id) ? 'alte Fassung' : irrtum.has(e.id) ? 'irrtümlich' : e.ersetzt ? 'Korrektur' : 'aktuell';
      const stelle = i.genauer?.length ? i.genauer.join(', ') : i.stelle ?? (e.art === 'markierung' ? 'Markierung' : '');
      const zeitArt = i.zeit?.art ? ({ zeitpunkt: 'genau', zeitraum: 'Zeitraum bis ' + (i.zeit.bis ? datumText(i.zeit.bis) + ' ' + uhrText(i.zeit.bis) : ''), tageszeit: i.zeit.tageszeit, ganzertag: 'ganzer Tag' } as Record<string, string>)[i.zeit.art] : 'genau';
      return [new Date(zeitVon(e)).toLocaleDateString('de-DE'), uhrText(zeitVon(e)), zeitArt, e.art, stelle, i.geistig, i.koerperlich, i.staerke, (i.arten ?? []).join(', '), (i.begleit ?? []).join(', '),
        i.gewicht, i.notiz ?? i.text ?? i.beschreibung ?? i.name ?? i.merkmal ?? i.titel ?? (e.art === 'vitalwert'
          ? [i.zucker !== undefined ? `Blutzucker ${i.zucker} mg/dl` : '', i.sys !== undefined ? `Blutdruck ${i.sys}/${i.dia} mmHg` : '', i.puls !== undefined ? `Puls ${i.puls}` : '',
             i.insulin !== undefined ? `Insulin ${i.insulin} IE ${i.sorte ?? ''}`.trim() : '', i.notfall ? `Notfall-Medikament ${i.notfall}` : ''].filter(Boolean).join('; ')
          : e.art === 'markierung' ? 'betrifft ' + i.ziel : ''), status,
        i.grund ?? irrtum.get(e.id) ?? '', `${datumText(e.eingabe)} ${uhrText(e.eingabe)}`, e.benutzer ?? '', e.id, e.ersetzt ?? ''];
    });
  return '﻿' + [kopf, ...zeilen].map((z) => z.map(zelle).join(';')).join('\r\n');
}
