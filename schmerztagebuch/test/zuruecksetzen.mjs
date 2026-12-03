// zuruecksetzen.mjs – Zurücksetzen in Mein Bereich (Wunsch 20.11.2026):
// Erklärung vor der Zustimmung, PIN-Abfrage (wenn PIN gesetzt), „Neu anfangen“ blendet aus, „Aufheben“ holt zurück,
// nach Neuladen bleibt der Zustand, Einstellungen zurücksetzen behält PIN und führt zur Ersteinrichtung.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';

const PORT = 5193, URL = `http://127.0.0.1:${PORT}/`;
execFileSync('python', ['vorgeschichte.py', 'zuruecksetzen.json', '2026-11-17']);
const server = spawn(process.execPath, ['attrappe.mjs', '../dist', 'zuruecksetzen.json', String(PORT)], { stdio: 'ignore' });
for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} if (i > 50) throw new Error('Server'); await new Promise((r) => setTimeout(r, 200)); }
fs.mkdirSync('mittig', { recursive: true });

const b = await chromium.launch({ channel: 'msedge' });
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE' })).newPage();
const js = []; p.on('pageerror', (e) => js.push(e.message));
await p.clock.install({ time: new Date('2026-11-18T08:00:00+01:00') });
await p.goto(URL); await p.locator('nav.nav').waitFor();
const nav = async (t) => { await p.locator('nav.nav button', { hasText: t }).click(); await p.waitForTimeout(450); };
/** Anzahl bekannter Schmerzen (Doku → „Alter Schmerz“; nicht wählbar = 0) */
const kacheln = async () => {
  const alt = p.getByRole('button', { name: /Alter Schmerz/ });
  if (await alt.isDisabled()) return 0;
  await alt.click(); await p.waitForTimeout(300);
  const n = await p.locator('.vorige li').count();
  await p.getByRole('button', { name: /Zurück/ }).first().click(); await p.waitForTimeout(300);
  return n;
};
const zuMeinBereich = async () => { await nav('Mein Bereich'); await p.locator('summary', { hasText: 'Ich & Einstellungen' }).click(); await p.waitForTimeout(250);
  await p.locator('summary', { hasText: 'Zurücksetzen' }).click(); await p.waitForTimeout(300); };

await nav('Doku');
const vorher = await kacheln();
pruef(vorher > 0, `vorher: ${vorher} bekannte Schmerzen`);

// PIN festlegen (Tagebuch → PIN)
await nav('Tagebuch');
await p.getByRole('button', { name: 'PIN festlegen' }).click();
const pins = p.locator('input[type="password"]');
await pins.nth(0).fill('4711'); await pins.nth(1).fill('4711');
await p.getByRole('button', { name: /speichern|festlegen/i }).last().click(); await p.waitForTimeout(300);

// Neu anfangen: Erklärung, Zustimmung, PIN
await zuMeinBereich();
await p.getByRole('button', { name: /Tagebuch neu anfangen/ }).click(); await p.waitForTimeout(250);
pruef(await p.getByText('Es wird', { exact: false }).filter({ hasText: 'nichts gelöscht' }).count() > 0, 'Erklärung nennt: nichts wird gelöscht');
pruef(await p.getByText('jederzeit aufheben', { exact: false }).count() > 0, 'Erklärung nennt: kann aufgehoben werden');
const los = p.getByRole('button', { name: 'Jetzt neu anfangen' });
pruef(await los.isDisabled(), 'ohne Haken und PIN gesperrt');
await p.getByLabel('Ich habe verstanden, was passiert.').check();
pruef(await los.isDisabled(), 'mit Haken, aber ohne PIN noch gesperrt');
await p.locator('.zr input[type="password"]').fill('1234');
await los.click(); await p.waitForTimeout(250);
pruef(await p.locator('.zr .fehler', { hasText: 'PIN stimmt nicht' }).isVisible(), 'falsche PIN wird abgelehnt');
await p.locator('.zr').screenshot({ path: 'mittig/Zuruecksetzen-erklaerung.png' });
await p.locator('.zr input[type="password"]').fill('4711');
await los.click(); await p.waitForTimeout(400);
// Zweite Abfrage (23.11.2026): erst „Ja, wirklich …“ führt aus
pruef(await p.locator('.zr .nochmal', { hasText: 'Bist du ganz sicher?' }).isVisible(), 'zweite Abfrage „Bist du ganz sicher?“ erscheint');
pruef(!(await p.locator('.zr .ok', { hasText: 'Neu angefangen' }).count()), 'vor dem zweiten Ja ist noch nichts passiert');
await p.locator('.zr').screenshot({ path: 'mittig/Zuruecksetzen-nochmal.png' });
await p.getByRole('button', { name: 'Ja, wirklich neu anfangen' }).click(); await p.waitForTimeout(400);
pruef(await p.locator('.zr .ok', { hasText: 'Neu angefangen' }).isVisible(), 'Bestätigung erscheint');

await nav('Doku');
pruef(await kacheln() === 0, 'Doku: keine alten Schmerzen mehr unter „Alter Schmerz“');
await nav('Verlauf');
pruef(!(await p.locator('.diagramm').filter({ hasText: 'Kopf' }).count()), 'Verlauf: alte Beschwerden ausgeblendet');

// Neu laden: bleibt so (am Server gespeichert)
await p.clock.runFor(3000); await p.waitForTimeout(600);
await p.reload(); await p.locator('nav.nav').waitFor(); await nav('Doku');
pruef(await kacheln() === 0, 'nach Neuladen weiterhin neu angefangen');


// Aufheben
await zuMeinBereich();
await p.getByRole('button', { name: /Neuanfang vom .* aufheben/ }).click(); await p.waitForTimeout(250);
await p.getByLabel('Ich habe verstanden, was passiert.').check();
await p.locator('.zr input[type="password"]').fill('4711');
await p.getByRole('button', { name: 'Aufheben' }).click(); await p.waitForTimeout(300);
await p.getByRole('button', { name: 'Ja, aufheben' }).click(); await p.waitForTimeout(400);
await nav('Doku');
pruef(await kacheln() === vorher, `nach Aufheben wieder ${vorher} bekannte Schmerzen`);

// Einstellungen zurücksetzen: PIN bleibt, Ersteinrichtung startet
await zuMeinBereich();
await p.getByRole('button', { name: /Einstellungen zurücksetzen/ }).click(); await p.waitForTimeout(250);
pruef(await p.getByText('Danach startet die Ersteinrichtung', { exact: false }).count() > 0, 'Erklärung zu Einstellungen');
await p.getByLabel('Ich habe verstanden, was passiert.').check();
await p.locator('.zr input[type="password"]').fill('4711');
await p.locator('.zr button.haupt').click(); await p.waitForTimeout(300);
pruef(await p.locator('nav.nav').count() === 1, 'Einstellungen: vor dem zweiten Ja noch nichts zurückgesetzt');
await p.getByRole('button', { name: 'Ja, wirklich zurücksetzen' }).click(); await p.waitForTimeout(600);
pruef(!(await p.locator('nav.nav').count()), 'danach erscheint die Ersteinrichtung');
pruef(await p.evaluate(() => !!JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /einstell/i.test(k)) ?? 'null'))?.tagebuchPin), 'PIN ist erhalten geblieben');
pruef(!js.length, 'keine Skriptfehler' + (js.length ? ': ' + js.join('; ') : ''));

await b.close(); server.kill();
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
