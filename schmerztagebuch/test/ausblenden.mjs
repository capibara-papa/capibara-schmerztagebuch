// ausblenden.mjs – „Nicht mehr verfolgen“ (✕): seit 22.11.2026 in der Liste „Alter Schmerz“ der Doku
// (vorher an den Kacheln). Ausblenden, bleibt nach Neuladen, „Nicht mehr verfolgt“ holt zurück.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';

const PORT = 5195, URL = `http://127.0.0.1:${PORT}/`;
execFileSync('python', ['vorgeschichte.py', 'ausblenden.json', '2026-11-17']);
const server = spawn(process.execPath, ['attrappe.mjs', '../dist', 'ausblenden.json', String(PORT)], { stdio: 'ignore' });
for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} if (i > 50) throw new Error('Server'); await new Promise((r) => setTimeout(r, 200)); }
fs.mkdirSync('tage', { recursive: true });

const b = await chromium.launch({ channel: 'msedge' });
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE', hasTouch: true })).newPage();
const js = []; p.on('pageerror', (e) => js.push(e.message));
await p.clock.install({ time: new Date('2026-11-18T08:00:00+01:00') });
await p.goto(URL); await p.locator('nav.nav').waitFor();
const zurListe = async () => {
  await p.locator('nav.nav button', { hasText: 'Doku' }).click(); await p.waitForTimeout(400);
  await p.getByRole('button', { name: /Alter Schmerz/ }).click(); await p.waitForTimeout(400);
};
await zurListe();

const zeilen = p.locator('.vorige li');
const vorher = await zeilen.count();
pruef(vorher >= 2, `„Alter Schmerz“ zeigt ${vorher} bekannte Schmerzen`);
pruef(await p.locator('.schmerz-weg').count() === vorher, 'jeder hat ein ✕');
const ersteName = (await zeilen.first().locator('b').first().innerText()).trim();
const xBox = await zeilen.first().locator('.schmerz-weg').boundingBox();
pruef(xBox && xBox.width >= 34 && xBox.height >= 34, `✕ hat eine ausreichende Tippfläche (${Math.round(xBox?.width)}×${Math.round(xBox?.height)})`);
await p.screenshot({ path: 'tage/ausblenden-0.png' });

// ✕ antippen: Eintrag weg, wird NICHT ausgewählt
await zeilen.first().locator('.schmerz-weg').tap(); await p.waitForTimeout(300);
pruef(await zeilen.count() === vorher - 1, `„${ersteName}“ ist ausgeblendet`);
pruef(!(await p.locator('.vorige button.an').count()), 'Tipp aufs ✕ wählt nichts aus');

// Gespeichert? Neu laden
await p.clock.runFor(3000); await p.waitForTimeout(800);
await p.reload(); await p.locator('nav.nav').waitFor(); await zurListe();
pruef(await zeilen.count() === vorher - 1, 'bleibt nach Neuladen ausgeblendet (gespeichert)');
const knopf = p.getByRole('button', { name: /Nicht mehr verfolgt \(1\)/ });
pruef(await knopf.isVisible(), '„Nicht mehr verfolgt (1)“ wird angeboten');
await knopf.click(); await p.waitForTimeout(250);
await p.screenshot({ path: 'tage/ausblenden-1.png' });
await p.locator('.versteckt .chip', { hasText: ersteName }).click(); await p.waitForTimeout(300);
pruef(await zeilen.count() === vorher, 'Antippen in der Liste holt es zurück');
pruef(!(await p.getByRole('button', { name: /Nicht mehr verfolgt/ }).count()), 'Liste verschwindet, wenn nichts mehr ausgeblendet ist');
pruef(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, 'nichts ragt seitlich heraus');
pruef(!js.length, 'keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));

await b.close(); server.kill();
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
