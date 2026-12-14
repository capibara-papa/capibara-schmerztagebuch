// verlauf-muster.mjs – Paket C (14.12.2026): Seite „Verlauf“ mit Monatskalender, Muster-Karte und lebendiger Kurve.
// Prüft mit ERFUNDENEN Daten (relativ zu heute, Datei verlauf-muster.json wird erzeugt und am Ende gelöscht):
//   - Muster-Karte erscheint bei ≥ 5 Tagen je Gruppe, nicht darunter; ohne Zeilen gar nicht
//   - Monatskalender: richtige Anzahl Monate/Kästchen, Farbe am Tag mit Wert, grau ohne Wert
//   - lebendige Kurve im Verlauf (2.5 px, Farbverlauf, Zahl am letzten Punkt, Aufdecken bzw. sofort bei reduzierter Bewegung)
//   - Report: Verlaufskurve OHNE diese Merkmale (Linie 2 px, kein Farbverlauf)
//   - keine Skript- oder Konsolenfehler
// Eigener Testserver auf Port 5253. Aufruf: node verlauf-muster.mjs [<dist-ordner>]  (Standard ../dist)
import { chromium } from 'playwright-core';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { spawn } from 'node:child_process';

const PORT = 5253, URL = `http://127.0.0.1:${PORT}/`, DATEI = 'verlauf-muster.json', DIST = process.argv[2] ?? '../dist';

// ---------- Erfundene Daten ----------
const jetzt = new Date();
const tagIso = (vorTagen, stunde) => { const d = new Date(jetzt); d.setDate(d.getDate() - vorTagen); d.setHours(stunde, 0, 0, 0); return d.toISOString(); };
const e = (art, ereignis, inhalt) => ({ id: crypto.randomUUID(), art, ereignis, eingabe: ereignis, inhalt, benutzer_id: 'b-test', benutzer: 'test' });
const alt = tagIso(60, 8);
const KOPF = crypto.randomUUID();
const daten = [
  e('einstellungen', alt, { eingerichtet: true, design: 'H', modus: 'hell', farbstaerke: 'sanft', eingabeart: 'regler', durchschnitt: true,
    diagramm: 'linie', vorlesen: false, figur: 'frau', schrift: 'normal', kontrast: false,
    erinnerung: { aktiv: false, uhrzeit: '19:00', server: 'https://ntfy.sh', kanal: '' }, eigeneSchmerzarten: [], eigeneBegleitung: [], tagebuchPin: null }),
  e('anamnese', alt, { vorname: 'Anna', nachname: 'Beispiel', geburtsdatum: '1980-05-04', geschlecht: 'weiblich', groesseCm: 168, gewichtKg: 70,
    vorerkrankungen: [], diagnosen: [], datenschutzGelesen: true }),
  { ...e('beschwerde', alt, { bezeichnung: 'Kopf', stelle: 'Kopf', seite: 'mittig' }), id: KOPF },
];
// Schmerz an den Tagen 2–21 vor heute (heute selbst bleibt leer); Tag 2 = Wert 9 (für die Kalenderfarbe)
const SCHLAF = [3, 5, 7, 9, 11, 13];     // 6 Tage „Schlecht geschlafen“ → Zeile erscheint (6 mit, 14 ohne)
const KAFFEE = [4, 6, 8, 10];            // nur 4 Tage „Kaffee“ → KEINE Zeile
for (let t = 2; t <= 21; t++) {
  const staerke = t === 2 ? 9 : SCHLAF.includes(t) ? 7 : 3;
  daten.push(e('schmerz', tagIso(t, 13), { beschwerde: KOPF, stelle: 'Kopf', genauer: [], staerke, arten: [] }));
  daten.push(e('befinden', tagIso(t, 8), { art: 'tag', geistig: 3, koerperlich: 4 }));
}
for (const t of SCHLAF) daten.push(e('ausloeser', tagIso(t, 7), { merkmal: 'Schlecht geschlafen' }));
for (const t of KAFFEE) daten.push(e('ausloeser', tagIso(t, 9), { merkmal: 'Kaffee' }));
fs.writeFileSync(DATEI, JSON.stringify(daten));

// Erwartete Monate wie monat.ts (lokale Kalenderrechnung): von Mitternacht vor (n-1) Tagen bis heute, höchstens 3
const erwarteteMonate = (tage) => {
  const von = new Date(jetzt); von.setHours(0, 0, 0, 0); von.setDate(von.getDate() - (tage - 1));
  const liste = [];
  for (let n = jetzt.getFullYear() * 12 + jetzt.getMonth(); n >= von.getFullYear() * 12 + von.getMonth() && liste.length < 3; n--)
    liste.push(new Date(Math.floor(n / 12), (n % 12) + 1, 0).getDate());
  return liste;
};

const server = spawn(process.execPath, ['attrappe.mjs', DIST, DATEI, String(PORT)], { stdio: 'ignore' });
for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} if (i > 50) throw new Error('Server'); await new Promise((r) => setTimeout(r, 200)); }

const b = await chromium.launch({ channel: 'msedge' });
let fehler = 0, pruefungen = 0;
const pruef = (ok, t) => { pruefungen++; console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };

async function seite(vp, bewegung = 'no-preference') {
  const p = await (await b.newContext({ viewport: vp, locale: 'de-DE', reducedMotion: bewegung })).newPage();
  const js = [];
  p.on('pageerror', (x) => js.push(x.message));
  p.on('console', (m) => { if (m.type() === 'error') js.push(m.text()); });
  await p.goto(URL); await p.locator('nav.nav').waitFor();
  await p.locator('nav.nav button', { hasText: 'Verlauf' }).click(); await p.waitForTimeout(400);
  return { p, js };
}
const zeitraum = async (p, text) => { await p.locator('.zeitraum button', { hasText: text }).click(); await p.waitForTimeout(300); };

try {
  // ---------- Handy ----------
  const { p, js } = await seite({ width: 390, height: 844 });

  // Muster-Karte (Standard 30 Tage)
  const karte = p.locator('section.muster');
  pruef(await karte.count() === 1, 'Muster-Karte erscheint bei genügend Tagen');
  pruef(await karte.locator('li', { hasText: 'Schlecht geschlafen' }).count() === 1, 'Zeile „Schlecht geschlafen“ (6 Tage mit, 14 ohne) ist da');
  pruef(await karte.locator('li', { hasText: 'Kaffee' }).count() === 0, 'keine Zeile „Kaffee“ (nur 4 Tage)');
  const zeile = (await karte.locator('li').first().innerText()).replace(/\s+/g, ' ');
  pruef(zeile.includes('Ø 7,0') && zeile.includes('6 Tagen') && zeile.includes('14 Tagen'), `Zahlen der Zeile stimmen (${zeile})`);
  pruef((await karte.innerText()).includes('Zusammenhang, kein Beweis. Tage ohne Schmerzeintrag zählen nicht mit.'), 'Hinweis „Zusammenhang, kein Beweis“ steht da');
  pruef(await karte.locator('.erklaerung').count() === 0, 'Hilfe ist zuerst zu');
  await karte.locator('button.frage').click();
  pruef(await karte.locator('.erklaerung').count() === 1, '?-Knopf öffnet die Hilfe');

  // Monatskalender
  for (const [text, tage] of [['30 Tage', 30], ['1 Jahr', 365], ['7 Tage', 7]]) {
    await zeitraum(p, text);
    const soll = erwarteteMonate(tage);
    const monate = await p.locator('section.monat').count();
    const kaestchen = await p.locator('section.monat .tag').count();
    pruef(monate === soll.length && kaestchen === soll.reduce((a, x) => a + x, 0),
      `${text}: ${monate} Monatskalender mit ${kaestchen} Kästchen (erwartet ${soll.length} / ${soll.reduce((a, x) => a + x, 0)})`);
  }
  await zeitraum(p, '30 Tage');
  const vorgestern = new Date(jetzt); vorgestern.setDate(vorgestern.getDate() - 2);
  const monatName = vorgestern.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
  const kal = p.locator('section.monat', { has: p.locator('h3', { hasText: monatName }) });
  const farbeTag = (n) => kal.locator(`.tag[aria-label^="${n}.:"]`).evaluate((el) => getComputedStyle(el).backgroundColor);
  const mitWert = await farbeTag(vorgestern.getDate());
  const label = await kal.locator(`.tag[aria-label^="${vorgestern.getDate()}.:"]`).getAttribute('aria-label');
  const ohneWert = await p.locator('section.monat .tag[aria-label$="kein Schmerzwert"]').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  pruef(label.includes('stärkster Schmerz 9') && mitWert !== ohneWert, `Tag mit Wert 9 ist gefärbt (${mitWert}), Tag ohne grau (${ohneWert})`);

  // Leerer Zeitraum → keine Muster-Karte
  await zeitraum(p, 'Heute');
  pruef(await p.locator('section.muster').count() === 0, '„Heute“ (keine Daten): Muster-Karte wird nicht angezeigt');
  await zeitraum(p, '30 Tage');

  // Zeitraum-Knöpfe am Handy in einer Zeile
  const zeilenTops = await p.locator('.zeitraum button').evaluateAll((l) => new Set(l.map((x) => Math.round(x.getBoundingClientRect().top))).size);
  const sw = await p.evaluate(() => document.documentElement.scrollWidth);
  pruef(zeilenTops === 1 && sw <= 390, `Zeitraum-Knöpfe in einer Zeile, Seite nicht breiter als das Handy (${sw} px)`);

  // Lebendige Kurve im Verlauf
  const svg = p.locator('figure.diagramm svg.lebendig').first();
  pruef(await p.locator('figure.diagramm svg.lebendig').count() >= 3, 'Verlauf-Diagramme sind lebendig');
  const breite = await svg.locator('path.verlauf').evaluate((el) => getComputedStyle(el).strokeWidth);
  pruef(breite === '2.5px', `Linie 2.5 px (${breite})`);
  pruef(await svg.locator('linearGradient stop').count() === 2 && await svg.locator('path.flaeche').count() === 1, 'Fläche mit Farbverlauf');
  const ids = await p.locator('figure.diagramm linearGradient').evaluateAll((l) => l.map((x) => x.id));
  pruef(ids.length >= 3 && new Set(ids).size === ids.length, `Farbverlauf-Kennung je Diagramm eindeutig (${ids.length})`);
  pruef(await svg.locator('text.letzter-wert').textContent() === '3', 'Zahl am letzten Punkt (3)');
  const anim = await svg.locator('rect.aufdeck').evaluate((el) => { const s = getComputedStyle(el); return `${s.animationName}|${s.animationDuration}`; });
  pruef(anim.includes('aufdecken') && anim.endsWith('|0.6s'), `Aufdecken 600 ms (${anim})`);
  const achse = await svg.locator('text.achse').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  pruef(achse >= 11, `Achsenschrift mindestens 11 px (${achse})`);

  // Report: Verlaufskurve unverändert
  await p.locator('nav.nav button', { hasText: 'Report' }).click(); await p.waitForTimeout(800);
  const kurven = p.locator('figure.kurve svg');
  const n = await kurven.count();
  const reportBreiten = await p.locator('figure.kurve svg path').evaluateAll((l) => [...new Set(l.map((x) => x.getAttribute('stroke-width')))]);
  pruef(n > 0 && reportBreiten.length === 1 && reportBreiten[0] === '2', `Report: ${n} Verlaufskurven, Linie unverändert 2 px (${reportBreiten})`);
  pruef(await p.locator('figure.kurve linearGradient, figure.kurve .aufdeck, figure.kurve .letzter-wert').count() === 0, 'Report: kein Farbverlauf, kein Aufdecken, keine Zahl');
  pruef(!js.length, 'Handy: keine Skript-/Konsolenfehler' + (js.length ? ': ' + js.join(' | ') : ''));

  // ---------- Reduzierte Bewegung: sofort sichtbar ----------
  const r = await seite({ width: 1440, height: 900 }, 'reduce');
  const animR = await r.p.locator('rect.aufdeck').first().evaluate((el) => getComputedStyle(el).animationName);
  pruef(animR === 'none', `reduzierte Bewegung: keine Aufdeck-Animation (${animR})`);
  pruef(!r.js.length, 'Computer: keine Skript-/Konsolenfehler' + (r.js.length ? ': ' + r.js.join(' | ') : ''));
} finally {
  await b.close(); server.kill();
  fs.rmSync(DATEI, { force: true });
}
console.log(`${pruefungen} Prüfungen – ` + (fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN'));
process.exit(fehler ? 1 : 0);
