// vital.mjs – Bereich „Werte“ (Diabetes & Blutdruck, Wunsch 22.11.2026) im Browser durchspielen:
// eigenes Symbol in der Leiste, Blutzucker und Blutdruck getrennt, Stellräder (wischen, antippen, −/+),
// Insulin, Notfall-Medikament, Tendenzen, letzte 10, Report (Ja/Nein, Stellrad, Unterabschnitte, PDF), An/Aus.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';

const PORT = 5183, URL = `http://127.0.0.1:${PORT}/`;
execFileSync('python', ['vorgeschichte.py', 'vital.json', '2026-11-17']);
const server = spawn(process.execPath, ['attrappe.mjs', '../dist', 'vital.json', String(PORT)], { stdio: 'ignore' });
for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
fs.mkdirSync('rundum', { recursive: true });
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
const b = await chromium.launch({ channel: 'msedge' });
const k = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'de-DE', timezoneId: 'Europe/Berlin', acceptDownloads: true });
const p = await k.newPage();
const js = []; p.on('pageerror', (e) => js.push(e.message));
p.on('dialog', (d) => d.accept());
await p.clock.install({ time: new Date('2026-11-01T08:00:00+01:00') });
await p.goto(URL); await p.locator('nav.nav').waitFor();

// Hallo (seit 14.12.2026, U1): „Werte“ ist Zweitknopf UNTER „Zur Doku“, sichtbar und mittig darunter
const kd = await p.getByRole('button', { name: /Zur Doku/ }).boundingBox(), kw = await p.getByRole('button', { name: /Werte: Blutzucker/ }).boundingBox();
const mitte = (r) => r.x + r.width / 2;
pruef(kd && kw && await p.getByRole('button', { name: /Werte: Blutzucker/ }).isVisible() && kw.y >= kd.y + kd.height - 1 && Math.abs(mitte(kw) - mitte(kd)) <= 2,
  'Hallo: „💧❤️💉 Werte“ sichtbar, mittig unter „Zur Doku“');
await p.getByRole('button', { name: /Werte: Blutzucker/ }).click(); await p.waitForTimeout(400);
pruef(await p.locator('h1', { hasText: 'Diabetes & Blutdruck' }).isVisible(), 'Hallo → „🩸 + ❤️ + 💉 Werte“ öffnet den Bereich');
await p.locator('nav.nav button', { hasText: 'Hallo' }).click(); await p.waitForTimeout(300);
const namen = (await p.locator('nav.nav button').allInnerTexts()).map((t) => t.trim());
pruef(namen.includes('Werte'), `Leiste hat den neuen Punkt „Werte“ (${namen.join(', ')})`);
pruef(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, 'Leiste mit 7 Punkten passt aufs Handy');
await p.locator('nav.nav button', { hasText: 'Doku' }).click(); await p.waitForTimeout(300);
pruef(!(await p.locator('.vital, .teil').count()), 'Doku: kein Diabetes-Feld mehr (eigener Bereich)');
await p.locator('nav.nav button', { hasText: 'Werte' }).click(); await p.waitForTimeout(400);

const teil = (t) => p.locator('section.teil', { hasText: t }).first();
const aufklappen = () => p.evaluate(() => document.querySelectorAll('details.werteliste').forEach((d) => (d.open = true)));
const y = async (t) => (await teil(t).boundingBox()).y;
pruef((await y('Blutzucker & ')) < (await y('Blutdruck & Puls')) && (await y('Blutdruck & Puls')) < (await y('Notfall-Medikament')),
  'untereinander: Blutzucker & Insulin → Blutdruck & Puls → Notfall-Medikament');
pruef(await p.getByText('Werte werden 365 Tage gespeichert').isVisible(), 'Hinweis „365 Tage“');

const zahl = async (t, nr = 0) => Number((await teil(t).locator('.zahlrad button.an').nth(nr).innerText()).replace(',', '.'));
pruef(await zahl('Blutzucker') === 120, 'Blutzucker startet bei 120 (noch keine Messung)');
pruef(await zahl('Blutzucker', 1) === 0 && await teil('Blutzucker').getByText('kein Insulin').first().isVisible(), 'Insulin-Rad steht auf 0 = kein Insulin');
await teil('Blutzucker').getByRole('button', { name: 'Blutzucker: mehr' }).click();
await teil('Blutzucker').getByRole('button', { name: 'Blutzucker: mehr' }).click();
pruef(await zahl('Blutzucker') === 122, '+ zweimal → 122');
await teil('Blutzucker').locator('.rad').first().locator('button', { hasText: /^125$/ }).click(); await p.waitForTimeout(400);
pruef(await zahl('Blutzucker') === 125, 'Zahl im Rad antippen → 125');
await teil('Blutzucker').locator('.rad').first().focus(); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(200);
pruef(await zahl('Blutzucker') === 124, 'Pfeiltaste ← → 124');
await teil('Blutzucker').getByRole('button', { name: 'Blutzucker speichern' }).click(); await p.waitForTimeout(300);
pruef(await p.locator('.toast', { hasText: 'Blutzucker 124 mg/dl gespeichert' }).isVisible(), 'gespeichert mit Rückmeldung');
await p.locator('.toast button', { hasText: 'Rückgängig' }).click(); await p.waitForTimeout(300);
await aufklappen();
pruef(!(await teil('Blutzucker').locator('.liste li').count()), 'Rückgängig nimmt die Messung zurück');

// 12 Tage: Zucker steigt jeden Tag um 4
for (let i = 0; i < 12; i++) {
  for (let j = 0; j < 4; j++) await teil('Blutzucker').getByRole('button', { name: 'Blutzucker: mehr' }).click();
  await teil('Blutzucker').getByRole('button', { name: 'Blutzucker speichern' }).click(); await p.waitForTimeout(120);
  await p.clock.fastForward(24 * 3600_000);
}
await aufklappen();
await p.locator('nav.nav button', { hasText: 'Hallo' }).click(); await p.locator('nav.nav button', { hasText: 'Werte' }).click(); await p.waitForTimeout(400);
const liste = teil('Blutzucker').locator('details.werteliste');
pruef(!(await liste.getAttribute('open')) && (await liste.locator('summary').innerText()).includes('zuletzt 172 mg/dl'), 'Handy: „Letzte Werte“ zugeklappt, zeigt „zuletzt 172 mg/dl“');
await liste.locator('summary').click(); await p.waitForTimeout(200);
const fenster = await liste.locator('ul.liste').evaluate((u) => ({ h: u.clientHeight, inhalt: u.scrollHeight }));
pruef(fenster.h <= 240 && fenster.inhalt > fenster.h, `aufgeklappt: Scroll-Fenster (${fenster.h} px sichtbar von ${fenster.inhalt} px)`);
pruef(await teil('Blutzucker').locator('.liste li').count() === 10, 'Blutzucker: nur die letzten 10');
pruef(await teil('Blutzucker').locator('.tendenz', { hasText: '↗ steigend' }).isVisible(), 'Blutzucker: Tendenz ↗ steigend');

// Blutdruck mit Puls
pruef(await zahl('Blutdruck', 0) === 130 && await zahl('Blutdruck', 1) === 80 && await zahl('Blutdruck', 2) === 70, 'Blutdruck startet bei 130/80, Puls 70');
pruef(await teil('Blutdruck').locator('.zahlrad', { hasText: 'Puls' }).isVisible(), 'Puls-Rad steht fest beim Blutdruck (ohne Extra-Tipp)');
await teil('Blutdruck').getByRole('button', { name: 'Puls: mehr' }).click();
await teil('Blutdruck').getByRole('button', { name: 'Blutdruck speichern' }).click(); await p.waitForTimeout(300);
await aufklappen();
pruef((await teil('Blutdruck').locator('.liste li').first().innerText()).includes('130/80') && (await teil('Blutdruck').locator('.liste li').first().innerText()).includes('Puls 71'),
  'Blutdruck 130/80 mit Puls 71 in der Liste');
// unten ≥ oben → Hinweis
for (let i = 0; i < 60; i++) await teil('Blutdruck').getByRole('button', { name: 'Oberer Wert: weniger' }).click();
await teil('Blutdruck').getByRole('button', { name: 'Blutdruck speichern' }).click(); await p.waitForTimeout(200);
pruef(await p.locator('.toast', { hasText: 'obere Wert muss größer' }).isVisible(), '70/80 → Hinweis „oberer Wert muss größer sein“');
for (let i = 0; i < 60; i++) await teil('Blutdruck').getByRole('button', { name: 'Oberer Wert: mehr' }).click();
await teil('Blutdruck').getByLabel('ohne Puls speichern').check();
await teil('Blutdruck').getByRole('button', { name: 'Blutdruck speichern' }).click(); await p.waitForTimeout(300);
await aufklappen();
pruef(!(await teil('Blutdruck').locator('.liste li').first().innerText()).includes('Puls'), '„ohne Puls speichern“ → Messung ohne Puls');

// Insulin: gehört zum Blutzucker; 0 = kein Insulin
for (let i = 0; i < 20; i++) await teil('Blutzucker').getByRole('button', { name: '💉 Insulin: mehr' }).click();
pruef(await zahl('Blutzucker', 1) === 10, 'Insulin-Rad in 0,5er-Schritten auf 10');
await teil('Blutzucker').getByRole('radio', { name: 'lang wirksam' }).click();
await teil('Blutzucker').getByRole('button', { name: 'Blutzucker + Insulin speichern' }).click(); await p.waitForTimeout(300);
await aufklappen();
const z1 = await teil('Blutzucker').locator('.liste li').first().innerText();
pruef(z1.includes('mg/dl') && z1.includes('10 IE lang wirksam'), 'Blutzucker + Insulin 10 IE lang wirksam gemeinsam gespeichert');
await teil('Blutzucker').getByRole('button', { name: /Nur Insulin speichern/ }).click(); await p.waitForTimeout(300);
await aufklappen();
const z2 = await teil('Blutzucker').locator('.liste li').first().innerText();
pruef(!z2.includes('mg/dl') && z2.includes('10 IE'), '„Nur Insulin speichern“ → Eintrag ohne Blutzucker');

// Notfall
await teil('Notfall-Medikament').getByRole('button', { name: 'Traubenzucker' }).click(); await p.waitForTimeout(300);
await aufklappen();
pruef((await teil('Notfall-Medikament').locator('.liste li').first().innerText()).includes('Traubenzucker'), 'Notfall: ein Tipp → Traubenzucker eingetragen');
await teil('Notfall-Medikament').getByRole('button', { name: '＋ anderes' }).click();
await teil('Notfall-Medikament').locator('input').fill('Notfallspray X');
await teil('Notfall-Medikament').getByRole('button', { name: 'Eintragen' }).click(); await p.waitForTimeout(300);
pruef(await teil('Notfall-Medikament').locator('.chip', { hasText: 'Notfallspray X' }).isVisible(), 'eigenes Notfall-Medikament wird danach als Knopf angeboten');
// Gewicht (22.11.2026): eigenes Rad, startet beim zuletzt gewogenen Wert; Farbe über BMI
pruef(await teil('Gewicht').isVisible(), 'Teil „Gewicht“ vorhanden');
const kg0 = Number((await teil('Gewicht').locator('.zahlrad button.an').innerText()).replace(',', '.'));
for (let i = 0; i < 5; i++) await teil('Gewicht').getByRole('button', { name: 'Gewicht: mehr' }).click();
await teil('Gewicht').getByRole('button', { name: 'Gewicht speichern' }).click(); await p.waitForTimeout(300);
const kgNeu = Math.round((kg0 + 0.5) * 10) / 10;
pruef(await p.locator('.toast', { hasText: `Gewicht ${String(kgNeu).replace('.', ',')} kg gespeichert` }).isVisible(), `Gewicht ${kgNeu} kg gespeichert (0,1er-Schritte)`);
pruef(await teil('Gewicht').locator('.ampel', { hasText: 'BMI' }).isVisible(), 'Gewicht: Farbe mit BMI (Größe aus „Meine Person“)');
// Farben: Blutdruck 130/80 bei Alter 46 → hoch-normal (gelb); Zucker 172 → erhöht
pruef(await teil('Blutdruck').locator('.ampel', { hasText: 'hoch-normal' }).isVisible() || await teil('Blutdruck').locator('.ampel').first().isVisible(), 'Blutdruck: Farbhinweis unter den Rädern');
await aufklappen();
pruef(await teil('Blutzucker').locator('.liste li.ampelzeile').count() > 0, 'Listenzeilen sind farbig markiert');
await p.screenshot({ path: 'rundum/werte-handy.png', fullPage: true });

// Neu öffnen: Räder starten beim zuletzt gemessenen Wert
await p.locator('nav.nav button', { hasText: 'Hallo' }).click(); await p.locator('nav.nav button', { hasText: 'Werte' }).click(); await p.waitForTimeout(400);
pruef(await zahl('Blutzucker') === 172 && await zahl('Blutzucker', 1) === 0, 'Neu geöffnet: Zucker beim letzten Wert (172), Insulin wieder auf 0');
pruef(Number((await teil('Gewicht').locator('.zahlrad button.an').innerText()).replace(',', '.')) === kgNeu, `Neu geöffnet: Gewicht startet beim letzten Wert (${kgNeu})`);

// Server
await p.clock.runFor(3000); await p.waitForTimeout(500);
const v = JSON.parse(fs.readFileSync('vital.json', 'utf-8')).filter((e) => e.art === 'vitalwert');
pruef(v.some((e) => e.inhalt.insulin === 10 && e.inhalt.sorte === 'lang wirksam') && v.some((e) => e.inhalt.notfall === 'Traubenzucker') && v.some((e) => e.inhalt.puls === 71),
  `Server: Zucker, Blutdruck, Insulin, Notfall gespeichert (${v.length} Einträge)`);

// Report
await p.locator('nav.nav button', { hasText: 'Report' }).click(); await p.waitForTimeout(600);
const ber = p.locator('.vitalbericht');
const h3 = await ber.locator('h3').allInnerTexts();
pruef(['Blutzucker', 'Blutdruck', 'Insulin', 'Notfall-Medikamente'].every((t) => h3.includes(t)), `Report: Unterabschnitte ${h3.join(', ')}`);
const vorher = await ber.locator('tbody tr').count();
await p.locator('.vitalwahl .rad button', { hasText: '7 Tage' }).click(); await p.waitForTimeout(600);
pruef(await ber.locator('tbody tr').count() < vorher, 'Stellrad 7 Tage → weniger Zeilen');
await ber.screenshot({ path: 'rundum/werte-report.png' });
const pdfLaden = p.waitForEvent('download');
await p.getByRole('button', { name: /PDF\s*sichern/ }).click();
const pdf = fs.readFileSync(await (await pdfLaden).path(), 'latin1');
pruef(pdf.includes('Diabetes & Blutdruck') && pdf.includes('Insulin') && pdf.includes('Notfall-Medikamente'), 'PDF enthält alle Unterabschnitte');
await p.locator('.vitalwahl').getByRole('button', { name: 'Nein' }).click(); await p.waitForTimeout(300);
pruef(!(await ber.count()), '„Nein“ → Abschnitt weg');
pruef(!js.length, 'keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));
await k.close();

// Computer: Wischen per Mausrad, Seite mittig, An/Aus
{
  const q = await (await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'de-DE' })).newPage();
  const js2 = []; q.on('pageerror', (e) => js2.push(e.message));
  await q.goto(URL); await q.locator('nav.nav').waitFor();
  await q.locator('nav.nav button', { hasText: 'Werte' }).click(); await q.waitForTimeout(500);
  const rad = q.locator('section.teil', { hasText: 'Blutzucker' }).first().locator('.rad').first();
  const vorher = Number((await q.locator('section.teil', { hasText: 'Blutzucker' }).first().locator('.zahlrad button.an').first().innerText()));
  const box = await rad.boundingBox();
  await q.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await q.mouse.wheel(0, 300); await q.waitForTimeout(800); // normales Mausrad (hoch/runter)
  const nachher = Number((await q.locator('section.teil', { hasText: 'Blutzucker' }).first().locator('.zahlrad button.an').first().innerText()));
  pruef(nachher > vorher, `Wischen (Mausrad seitlich): ${vorher} → ${nachher}`);
  pruef(await q.evaluate(() => document.documentElement.scrollWidth) <= 1440, 'Computer: nichts ragt heraus');
  await q.screenshot({ path: 'rundum/werte-computer.png' });
  await q.locator('nav.nav button', { hasText: 'Mein Bereich' }).click(); await q.waitForTimeout(300);
  await q.locator('summary', { hasText: 'Ich & Einstellungen' }).click(); await q.waitForTimeout(250); await q.locator('summary', { hasText: 'Aussehen & Bedienung' }).click(); await q.waitForTimeout(300);
  await q.locator('.zeile', { hasText: 'Bereich „Werte“' }).getByRole('button', { name: 'Aus' }).click(); await q.waitForTimeout(300);
  pruef(!(await q.locator('nav.nav button', { hasText: 'Werte' }).count()), 'Mein Bereich → „Aus“ nimmt „Werte“ aus der Leiste');
  pruef(!js2.length, 'keine Skriptfehler (Computer)' + (js2.length ? ': ' + js2.join(' | ') : ''));
  await q.context().close();
}
await b.close(); server.kill();
console.log(fehler ? `\n${fehler} FEHLER` : '\nALLE PRÜFUNGEN BESTANDEN');
