// report-auswertung.mjs – Report mit Auswertungen (14.12.2026, Paket B):
// „Schmerz vor und nach Medikamenten“ (ab 3 Paaren), „Auslöser: Tage mit und ohne“ (ab 5 Tagen je Gruppe),
// Monatskalender, Zeitraum „Seit Arzttermin“ (nur mit besprochener Frage), PDF-Hinweis, Tippfehler „Zeitraum. Befinden“,
// U6: nur „PDF sichern“ grün, Werkzeugleiste so breit wie das Blatt.
// Erfundene Probedaten: report-auswertung.json (wird nur in einen Temp-Ordner kopiert, nie verändert).
// Aufruf (im Ordner test): node report-auswertung.mjs [gebauter-ordner]   (Standard ../dist)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const DIST = process.argv[2] || '../dist';
const PORT = 5251, URL = `http://127.0.0.1:${PORT}/`;
// Die Attrappe schreibt in ihre Datendatei → Kopie im Temp-Ordner benutzen
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'report-auswertung-'));
const DATEN = path.join(tmp, 'daten.json');
fs.copyFileSync('report-auswertung.json', DATEN);
const server = spawn(process.execPath, ['attrappe.mjs', DIST, DATEN, String(PORT)], { stdio: 'ignore' });
for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} if (i > 50) throw new Error('Server startet nicht'); await new Promise((r) => setTimeout(r, 200)); }

let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
const b = await chromium.launch({ channel: 'msedge' });

/** Neue Seite mit fester Uhrzeit (14.12.2026 12:00); ohneTermin = besprochene Arztfrage aus den Daten entfernen */
async function seite(ohneTermin = false) {
  const k = await b.newContext({ viewport: { width: 1200, height: 900 }, locale: 'de-DE', timezoneId: 'Europe/Berlin', acceptDownloads: true });
  const p = await k.newPage();
  const js = []; p.on('pageerror', (e) => js.push(e.message));
  if (ohneTermin) {
    await p.route('**/api/daten', async (r) => {
      if (r.request().method() !== 'GET') return r.continue();
      const liste = JSON.parse(fs.readFileSync(DATEN, 'utf-8')).filter((e) => e.art !== 'arztfrage');
      await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(liste) });
    });
  }
  await p.clock.install({ time: new Date('2026-12-14T12:00:00+01:00') });
  await p.goto(URL); await p.locator('nav.nav').waitFor();
  await p.locator('nav.nav button', { hasText: 'Report' }).click();
  await p.locator('.bericht-seite article.bericht').waitFor();
  return { k, p, js };
}
const zeitraumKnopf = (p, t) => p.locator('.steuerung .optionen button', { hasText: t });
const abschnitt = (p, t) => p.locator('article.bericht section', { has: p.locator('h2', { hasText: t }) });

// ---------- 1) Mit besprochener Arztfrage ----------
{
  const { k, p, js } = await seite();
  await zeitraumKnopf(p, '3 Monate').click(); await p.waitForTimeout(200);
  const wirkung = abschnitt(p, 'Schmerz vor und nach Medikamenten');
  pruef(await wirkung.count() === 1, 'Wirkung: Abschnitt erscheint (Ibuprofen mit 3 Paaren)');
  const wText = (await wirkung.count()) ? await wirkung.innerText() : '';
  pruef(wText.includes('Ibuprofen'), 'Wirkung: Ibuprofen steht in der Tabelle');
  pruef(!wText.includes('Paracetamol'), 'Wirkung: Paracetamol mit nur 2 Paaren fehlt');
  pruef(wText.includes('Zählung, keine Bewertung'), 'Wirkung: Hinweis „Zählung, keine Bewertung“');
  const muster = abschnitt(p, 'Auslöser: Tage mit und ohne');
  const mText = (await muster.count()) ? await muster.innerText() : '';
  pruef(mText.includes('Wenig Schlaf'), 'Muster: „Wenig Schlaf“ (6 Tage mit, 14 ohne) erscheint');
  pruef(!mText.includes('Wetter'), 'Muster: „Wetter“ mit nur 2 Tagen fehlt');
  pruef(mText.includes('Zusammenhang, kein Beweis'), 'Muster: Hinweis „Zusammenhang, kein Beweis“');
  const monate = await p.locator('.bericht .kalender .monat').count();
  pruef(monate === 2, `Kalender: November und Dezember sichtbar (${monate} Monate)`);
  pruef(await p.locator('.bericht .kalender h3', { hasText: 'Dezember 2026' }).count() === 1, 'Kalender: Titel „Dezember 2026“');
  pruef(await p.locator('.bericht .kalender .tag[aria-label="13.: stärkster Schmerz 6"]').count() === 1, 'Kalender: 13.12. mit stärkstem Schmerz 6');
  const blick = await p.locator('section.blick p').first().innerText();
  pruef(blick.includes('im Zeitraum. Befinden'), `Tippfehler behoben: „${blick.slice(0, 60)} …“`);

  // U6: nur „PDF sichern“ grün, Leiste so breit wie das Blatt
  pruef(await p.locator('.steuerung > button.haupt').count() === 1, 'U6: genau ein Hauptknopf in der Leiste');
  pruef(/PDF\s*sichern/.test(await p.locator('.steuerung > button.haupt').innerText()), 'U6: Hauptknopf ist „PDF sichern“');
  const breiten = await p.evaluate(() => [document.querySelector('.steuerung').getBoundingClientRect().width,
    document.querySelector('article.bericht').getBoundingClientRect().width]);
  pruef(Math.abs(breiten[0] - breiten[1]) <= 2, `U6: Leiste ${Math.round(breiten[0])} px = Blatt ${Math.round(breiten[1])} px`);

  // PDF: Hinweise und Kalender enthalten
  const laden = p.waitForEvent('download');
  await p.getByRole('button', { name: /PDF\s*sichern/ }).click();
  const pdf = fs.readFileSync(await (await laden).path(), 'latin1');
  pruef(pdf.includes('Zählung, keine Bewertung'), 'PDF: enthält „Zählung, keine Bewertung“');
  pruef(pdf.includes('Auslöser: Tage mit und ohne') && pdf.includes('Zusammenhang, kein Beweis'), 'PDF: Muster-Abschnitt mit Hinweis');
  pruef(pdf.includes('Dezember 2026') && pdf.includes('Monatskalender'), 'PDF: Monatskalender');

  // Zeitraum „Seit Arzttermin“: nur noch 2 Ibuprofen-Paare → Abschnitt verschwindet
  const arzt = zeitraumKnopf(p, 'Seit Arzttermin');
  pruef(await arzt.count() === 1 && (await arzt.innerText()).includes('(01.12.)'), 'Zeitraum: „Seit Arzttermin (01.12.)“ angeboten');
  await arzt.click(); await p.waitForTimeout(200);
  pruef(await arzt.getAttribute('aria-checked') === 'true', 'Zeitraum: „Seit Arzttermin“ gewählt');
  pruef(await abschnitt(p, 'Schmerz vor und nach Medikamenten').count() === 0, 'Seit Arzttermin: Wirkung bei 2 Paaren nicht gezeigt');
  pruef(/01\.12\.2026 bis .*14\.12\.2026/.test(await p.locator('article.bericht header').innerText()), 'Seit Arzttermin: Kopf zeigt 01.12.2026 bis 14.12.2026');
  pruef(js.length === 0, 'keine Skriptfehler ' + js.join('; '));
  await k.close();
}

// ---------- 2) Ohne besprochene Arztfrage ----------
{
  const { k, p, js } = await seite(true);
  pruef(await zeitraumKnopf(p, '30 Tage').count() === 1, 'Ohne Termin: Zeitraum-Knöpfe da');
  pruef(await zeitraumKnopf(p, 'Seit Arzttermin').count() === 0, 'Ohne Termin: kein „Seit Arzttermin“');
  pruef(js.length === 0, 'keine Skriptfehler ' + js.join('; '));
  await k.close();
}

await b.close();
server.kill();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
process.exit(fehler ? 1 : 0);
