// auswertung-eintrag.ts – wird von test/auswertung.mjs gebündelt (rolldown) und in Node ausgeführt (Zeitzone Europe/Berlin).
// Prüft die reinen Rechen-Bausteine wirkung.ts, muster.ts, monat.ts, zeitraum.ts und gibt die Ergebnisse als JSON aus.
import { wirkungZeilen, offeneWirkungsFrage, einnahmen } from '../src/lib/daten/wirkung';
import { musterZeilen } from '../src/lib/daten/muster';
import { monatsTage, monateZwischen } from '../src/lib/daten/monat';
import { ZEITRAEUME, letzterArzttermin, zeitraeume, zeitraumVon, zeitraumText } from '../src/lib/daten/zeitraum';
import { datumText } from '../src/lib/daten/zeit';
import type { MedikamentEintrag, SchmerzEintrag, AusloeserEintrag, ArztFrage } from '../src/lib/daten/speicher.svelte';

const ergebnisse: { ok: boolean; text: string }[] = [];
const pruef = (ok: boolean, text: string) => ergebnisse.push({ ok, text });
// Die Sommerzeit-Prüfungen sind nur in deutscher Zeitzone aussagekräftig
pruef(Intl.DateTimeFormat().resolvedOptions().timeZone === 'Europe/Berlin', 'Zeitzone Europe/Berlin aktiv');

// ---------- Helfer zum Bauen von Einträgen (lokale Ortszeit) ----------
let n = 0;
const iso = (j: number, m: number, t: number, h = 0, min = 0) => new Date(j, m - 1, t, h, min).toISOString();
const med = (zeit: string, name = 'Ibuprofen 400'): MedikamentEintrag => ({ id: `m${n++}`, ereignis: zeit, name });
const wert = (zeit: string, staerke: number, beschwerde = 'kopf', zeitArt?: 'zeitpunkt' | 'tageszeit'): SchmerzEintrag => ({
  id: `s${n++}`, beschwerde, stelle: 'Kopf', genauer: [], ereignis: zeit, eingabe: zeit, staerke, ...(zeitArt ? { zeit: { art: zeitArt } } : {}),
});
const plus = (zeit: string, minuten: number) => new Date(Date.parse(zeit) + minuten * 60_000).toISOString();

// Drei Einnahmen an drei Tagen, je Wert 1 h davor (7) und x min danach (4)
function dreiTage(nachMin: number, beschwerdeNach = 'kopf') {
  const meds: MedikamentEintrag[] = [], werte: SchmerzEintrag[] = [];
  for (const t of [1, 2, 3]) {
    const e = iso(2026, 11, t, 10);
    meds.push(med(e)); werte.push(wert(plus(e, -60), 7), wert(plus(e, nachMin), 4, beschwerdeNach));
  }
  return { meds, werte };
}

// ---------- wirkung.ts ----------
pruef(wirkungZeilen([], []).length === 0, 'Wirkung: leere Listen → keine Zeile');
{
  const { meds, werte } = dreiTage(30);
  const z = wirkungZeilen(meds, werte);
  pruef(z.length === 1 && z[0].paare === 3 && z[0].vorher === 7 && z[0].nachher === 4 && z[0].niedriger === 3, 'Wirkung: Grenze 30 min zählt (3 Paare, 7 → 4)');
}
pruef(wirkungZeilen(dreiTage(240).meds, dreiTage(240).werte)[0]?.paare === 3, 'Wirkung: Grenze 240 min zählt');
pruef(wirkungZeilen(dreiTage(29).meds, dreiTage(29).werte).length === 0, 'Wirkung: 29 min zählt nicht');
pruef(wirkungZeilen(dreiTage(241).meds, dreiTage(241).werte).length === 0, 'Wirkung: 241 min zählt nicht');
{
  const { meds, werte } = dreiTage(60);
  pruef(wirkungZeilen(meds.slice(0, 2), werte).length === 0, 'Wirkung: weniger als 3 Paare → leer');
  pruef(wirkungZeilen(dreiTage(60, 'ruecken').meds, dreiTage(60, 'ruecken').werte).length === 0, 'Wirkung: Wert davor nur mit gleicher Beschwerde');
  // Doppeltipp: zweiter Eintrag 2 min später (andere Schreibweise) = dieselbe Einnahme
  const doppelt = [...meds, med(plus(meds[0].ereignis, 2), 'ibuprofen 400')];
  const z = wirkungZeilen(doppelt, werte);
  pruef(einnahmen(doppelt).length === 3 && z.length === 1 && z[0].paare === 3 && z[0].name === 'Ibuprofen 400', 'Wirkung: zweiter Eintrag innerhalb 2 min = eine Einnahme, Name groß/klein egal');
  pruef(einnahmen([...meds, med(plus(meds[0].ereignis, 3))]).length === 4, 'Wirkung: 3 min später = neue Einnahme');
  // Nachtrag „morgens“ wird übersprungen
  const ungenau = werte.map((w, i) => (i === 1 ? { ...w, zeit: { art: 'tageszeit' as const } } : w));
  pruef(wirkungZeilen(meds, ungenau).length === 0, 'Wirkung: Werte mit ungefährer Zeit werden übersprungen');
  // Nur EIN Paar je Einnahme, auch wenn danach mehrere Werte im Fenster liegen
  const mehr = [...werte, wert(plus(meds[0].ereignis, 90), 2)];
  pruef(wirkungZeilen(meds, mehr)[0]?.paare === 3 && wirkungZeilen(meds, mehr)[0]?.nachher === 4, 'Wirkung: höchstens ein Paar je Einnahme (erster Wert danach)');
}
{
  // Über Mitternacht: Einnahme 23:30, Wert 00:15 (45 min), Wert davor 22:00
  const meds: MedikamentEintrag[] = [], werte: SchmerzEintrag[] = [];
  for (const t of [5, 6, 7]) { const e = iso(2026, 11, t, 23, 30); meds.push(med(e)); werte.push(wert(iso(2026, 11, t, 22), 8), wert(plus(e, 45), 5)); }
  const z = wirkungZeilen(meds, werte);
  pruef(z[0]?.paare === 3 && z[0].vorher === 8 && z[0].nachher === 5, 'Wirkung: Paar über Mitternacht');
}
{
  // Sommerzeit-Beginn 29.03.2026: Einnahme 01:30, Wert 03:15 Ortszeit = nur 45 min später
  const meds: MedikamentEintrag[] = [], werte: SchmerzEintrag[] = [];
  const e = iso(2026, 3, 29, 1, 30);
  meds.push(med(e), med(iso(2026, 3, 20, 10)), med(iso(2026, 3, 21, 10)));
  werte.push(wert(iso(2026, 3, 29, 0, 30), 6), wert(iso(2026, 3, 29, 3, 15), 3));
  for (const t of [20, 21]) werte.push(wert(iso(2026, 3, t, 9), 6), wert(iso(2026, 3, t, 11), 3));
  pruef((Date.parse(iso(2026, 3, 29, 3, 15)) - Date.parse(e)) / 60000 === 45 && wirkungZeilen(meds, werte)[0]?.paare === 3, 'Wirkung: Sommerzeit-Beginn 29.03.2026 rechnet echte Minuten');
}
{
  // Offene Rückfrage
  const e = iso(2026, 11, 10, 10);
  const meds = [med(e)], davor = [wert(plus(e, -30), 6, 'ruecken')];
  pruef(offeneWirkungsFrage(meds, davor, Date.parse(plus(e, 59))) === null, 'Rückfrage: nach 59 min noch nicht');
  const f = offeneWirkungsFrage(meds, davor, Date.parse(plus(e, 60)));
  pruef(f !== null && f.medZeit === e && f.name === 'Ibuprofen 400' && f.beschwerde === 'ruecken', 'Rückfrage: nach 60 min mit Beschwerde des Werts davor');
  { const g = offeneWirkungsFrage(meds, [], Date.parse(plus(e, 240))); pruef(g !== null && g.beschwerde === undefined && !('beschwerde' in g), 'Rückfrage: nach 240 min noch, ohne Wert davor ohne Beschwerde'); }
  pruef(offeneWirkungsFrage(meds, davor, Date.parse(plus(e, 241))) === null, 'Rückfrage: nach 241 min nicht mehr');
  pruef(offeneWirkungsFrage(meds, [...davor, wert(plus(e, 50), 3)], Date.parse(plus(e, 90))) === null, 'Rückfrage: nicht, wenn seitdem ein Wert eingetragen ist');
  pruef(offeneWirkungsFrage([], [], Date.now()) === null, 'Rückfrage: leere Listen → null');
}

// ---------- muster.ts ----------
{
  const werte: SchmerzEintrag[] = [], ausl: AusloeserEintrag[] = [];
  // 5 Tage mit „Wetter“ (Max 8), 5 Tage ohne (Max 3); je Tag zwei Werte, der stärkere zählt
  for (let t = 1; t <= 10; t++) {
    werte.push(wert(iso(2026, 10, t, 8), 2), wert(iso(2026, 10, t, 18), t <= 5 ? 8 : 3));
    if (t <= 5) ausl.push({ id: `a${t}`, ereignis: iso(2026, 10, t, 23, 30), merkmal: t === 1 ? 'Wetter' : 'wetter ' });
  }
  ausl.push({ id: 'ax', ereignis: iso(2026, 10, 20, 12), merkmal: 'Wetter' });  // Tag ohne Schmerzwert zählt nicht
  const z = musterZeilen(ausl, werte);
  pruef(z.length === 1 && z[0].merkmal === 'Wetter' && z[0].mitTage === 5 && z[0].ohneTage === 5 && z[0].mitSchnitt === 8 && z[0].ohneSchnitt === 3,
    'Muster: 5/5 Tage, Tageshöchstwert, groß/klein egal, Tag ohne Schmerz zählt nicht');
  pruef(musterZeilen(ausl.slice(1), werte).length === 0, 'Muster: weniger als 5 Tage mit Merkmal → leer');
  pruef(musterZeilen(ausl, werte.filter((w) => new Date(w.ereignis).getDate() !== 10)).length === 0, 'Muster: weniger als 5 Tage ohne Merkmal → leer');
  pruef(musterZeilen([], []).length === 0, 'Muster: leere Listen → leer');
  // Sortierung: größerer Unterschied zuerst
  const ausl2 = [...ausl, ...[6, 7, 8, 9, 10].map((t) => ({ id: `b${t}`, ereignis: iso(2026, 10, t, 12), merkmal: 'Stress' }))];
  const z2 = musterZeilen(ausl2, werte);
  pruef(z2.length === 2 && z2[0].merkmal === 'Wetter' && z2[1].merkmal === 'Stress', 'Muster: sortiert nach Unterschied absteigend');
  // Sommerzeit-Ende 25.10.2026: Wert 23:30 bleibt am 25.10.
  const w = [wert(iso(2026, 10, 25, 23, 30), 9)];
  pruef(monatsTage(w, 2026, 9)[24].max === 9 && monatsTage(w, 2026, 9)[25].max === null, 'Monat: Sommerzeit-Ende 25.10.2026, 23:30 gehört zum 25.');
}

// ---------- monat.ts ----------
{
  const t = monatsTage([wert(iso(2026, 2, 1, 0, 0), 4), wert(iso(2026, 2, 1, 23, 59), 6), wert(iso(2026, 3, 1, 0, 0), 9)], 2026, 1);
  pruef(t.length === 28 && t[0].max === 6 && t[27].max === null, 'Monat: Februar 28 Tage, Mitternacht-Grenzen, Folgemonat zählt nicht');
  pruef(monatsTage([], 2026, 2).length === 31 && monatsTage([], 2026, 2).every((x) => x.max === null), 'Monat: März 31 Tage, ohne Werte alles leer');
  pruef(monatsTage([], 2028, 1).length === 29, 'Monat: Schaltjahr Februar 2028 29 Tage');
  const m = monateZwischen(Date.parse(iso(2026, 3, 29, 12)), Date.parse(iso(2026, 11, 2)), 6);
  pruef(m.length === 6 && m[0].monat0 === 5 && m[5].monat0 === 10 && m[5].jahr === 2026, 'Monate: höchstens 6, neueste zuletzt');
  const m2 = monateZwischen(Date.parse(iso(2025, 12, 31, 23)), Date.parse(iso(2026, 1, 1)), 12);
  pruef(m2.length === 2 && m2[0].jahr === 2025 && m2[0].monat0 === 11 && m2[1].monat0 === 0, 'Monate: über den Jahreswechsel');
}

// ---------- zeitraum.ts ----------
{
  const jetzt = Date.parse(iso(2026, 12, 14, 9));
  const frage = (besprochen?: string): ArztFrage => ({ id: `f${n++}`, ereignis: iso(2026, 1, 1), text: 'x', erledigt: !!besprochen, besprochen });
  const fragen = [frage(iso(2026, 11, 3, 10)), frage(iso(2026, 12, 1, 15)), frage(iso(2026, 12, 14, 8)), frage()];
  const heute0 = new Date(2026, 11, 14).getTime();
  pruef(letzterArzttermin(fragen, heute0) === Date.parse(iso(2026, 12, 1, 15)), 'Arzttermin: neuester vor heute, heutiger zählt nicht');
  pruef(letzterArzttermin([frage(iso(2026, 12, 14, 8))], heute0) === null && letzterArzttermin([]) === null, 'Arzttermin: nur heute oder keiner → null');
  const z = zeitraeume(fragen, jetzt);
  pruef(z.length === 6 && z.at(-1)![0] === 'arzt' && z.at(-1)![1] === 'Seit Arzttermin (01.12.)', 'Zeiträume: „Seit Arzttermin (01.12.)“ angehängt');
  pruef(zeitraeume([], jetzt).length === 5 && zeitraeume([], jetzt).every(([w], i) => w === ZEITRAEUME[i][0]), 'Zeiträume: ohne Termin nur die bisherigen');
  pruef(zeitraumVon('arzt', fragen, jetzt) === Date.parse(iso(2026, 12, 1, 15)) && zeitraumVon('alle', fragen, jetzt) === 0, 'Zeitraum-Beginn: arzt und alle');
  pruef(zeitraumVon('30', [], jetzt) === jetzt - 30 * 86_400_000, 'Zeitraum-Beginn: 30 Tage ohne Zeitumstellung wie bisher');
  // Über die Zeitumstellung (25.10.) hinweg: gleiche Ortszeit 9:00 am 15.10. statt 8:00
  const v = new Date(zeitraumVon('30', [], Date.parse(iso(2026, 11, 14, 9))));
  pruef(v.getDate() === 15 && v.getMonth() === 9 && v.getHours() === 9, 'Zeitraum-Beginn: über Sommerzeit-Ende Kalendertage, gleiche Uhrzeit');
  // Text: genau wie bisher in Export.svelte
  const alt = (zeitraum: string, vonMs: number, j: number) => (zeitraum === 'alle' ? 'alle Einträge'
    : `${datumText(new Date(vonMs).toISOString())} bis ${datumText(new Date(j).toISOString())}`);
  const gleich = ['30', '90', '180', '365', 'alle'].every((w) => { const von = jetzt - (w === 'alle' ? 0 : Number(w) * 86_400_000); return zeitraumText(w, von, jetzt) === alt(w, von, jetzt); });
  pruef(gleich && zeitraumText('alle', 0, jetzt) === 'alle Einträge', 'Zeitraum-Text: identisch zu den bisherigen Texten');
  pruef(zeitraumText('arzt', Date.parse(iso(2026, 12, 1, 15)), jetzt) === `${datumText(iso(2026, 12, 1, 15))} bis ${datumText(iso(2026, 12, 14, 9))}`, 'Zeitraum-Text: seit Arzttermin');
  pruef(JSON.stringify(ZEITRAEUME) === JSON.stringify([['30', '30 Tage'], ['90', '3 Monate'], ['180', '6 Monate'], ['365', '1 Jahr'], ['alle', 'Alles']]), 'Zeiträume: Werte und Texte wie bisher');
}

console.log(JSON.stringify(ergebnisse));
