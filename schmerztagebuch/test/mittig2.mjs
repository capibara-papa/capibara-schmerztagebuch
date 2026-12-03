// mittig2.mjs – Unterseiten ansehen (20.11.2026): Hallo, Doku (Schnell-Seite, „Mehrere genauer“, „Andere Stelle“),
// Mein Bereich (nur ein Thema offen), Erinnerung (Knopf in der Karte), Zurücksetzen
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';

const PORT = 5197, URL = `http://127.0.0.1:${PORT}/`;
execFileSync('python', ['vorgeschichte.py', 'mittig2.json', '2026-11-17']);
const server = spawn(process.execPath, ['attrappe.mjs', '../dist', 'mittig2.json', String(PORT)], { stdio: 'ignore' });
for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} if (i > 50) throw new Error('Server'); await new Promise((r) => setTimeout(r, 200)); }
fs.mkdirSync('mittig', { recursive: true });
const b = await chromium.launch({ channel: 'msedge' });
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
const nav = (p, t) => p.locator('nav.nav button', { hasText: t }).click().then(() => p.waitForTimeout(450));

for (const [geraet, vp] of [['Handy', { width: 390, height: 844 }], ['Computer', { width: 1440, height: 900 }]]) {
  const p = await (await b.newContext({ viewport: vp, locale: 'de-DE' })).newPage();
  await p.clock.install({ time: new Date('2026-11-18T08:00:00+01:00') });
  await p.goto(URL); await p.locator('nav.nav').waitFor();
  const namen = (await p.locator('nav.nav button').allInnerTexts()).map((t) => t.trim());
  pruef(namen[0] === 'Hallo' && namen[1] === 'Doku', `${geraet}: Leiste heißt „Hallo“ und „Doku“ (${namen.slice(0, 2).join(', ')})`);
  pruef(await p.locator('.hallo h1').isVisible() && !(await p.locator('.hallo .kachel').count()), `${geraet}: Hallo zeigt nur die Begrüßung`);
  await p.screenshot({ path: `mittig/${geraet}-Hallo.png`, fullPage: true });
  await p.getByRole('button', { name: /Zur Doku/ }).click(); await p.waitForTimeout(450);
  pruef(await p.locator('h1', { hasText: 'Was tut weh?' }).isVisible() && await p.getByRole('button', { name: /Alter Schmerz/ }).isVisible(), `${geraet}: „Zur Doku“ öffnet „Alter / Neuer Schmerz“`);
  await p.screenshot({ path: `mittig/${geraet}-Doku.png`, fullPage: true });

  await p.getByRole('button', { name: /Alter Schmerz/ }).click(); await p.waitForTimeout(450);
  pruef(await p.locator('h1', { hasText: 'Bekannter Schmerz' }).isVisible(), `${geraet}: „Alter Schmerz“ führt zu „Bekannter Schmerz“`);
  await p.screenshot({ path: `mittig/${geraet}-Doku-bekannt.png`, fullPage: true });
  await p.getByRole('button', { name: /Zurück/ }).first().click(); await p.waitForTimeout(400);
  await p.getByRole('button', { name: /Neuer Schmerz/ }).click(); await p.waitForTimeout(450);
  pruef(await p.locator('h1', { hasText: 'Neuer Schmerz' }).isVisible(), `${geraet}: „Neuer Schmerz“ führt zur Figur`);
  await p.screenshot({ path: `mittig/${geraet}-Doku-neu.png` });

  await nav(p, 'Mein Bereich');
  // seit 23.11.2026: Meine Person/Aussehen liegen in „Ich & Einstellungen“
  for (const t of ['Ich & Einstellungen', 'Meine Person', 'Erinnerung']) { await p.locator('summary', { hasText: t }).click(); await p.waitForTimeout(300); }
  pruef(await p.locator('details.gruppe[open]').count() === 1, `${geraet}: Mein Bereich – nur ein Thema offen`);
  const an = p.locator('details.gruppe[open] button', { hasText: /^An$/ });
  if (await an.count()) { await an.first().click(); await p.waitForTimeout(300); }
  const karte = await p.locator('details.gruppe[open] .gruppe-inhalt').boundingBox();
  const knopf = await p.getByRole('button', { name: 'Neu erzeugen' }).boundingBox();
  pruef(karte && knopf && knopf.x + knopf.width <= karte.x + karte.width + 1, `${geraet}: „Neu erzeugen“ bleibt in der Karte`);
  await p.locator('details.gruppe[open]').screenshot({ path: `mittig/${geraet}-Erinnerung.png` });
  await p.locator('summary', { hasText: 'Ich & Einstellungen' }).click(); await p.waitForTimeout(300);
  await p.locator('summary', { hasText: 'Zurücksetzen' }).click(); await p.waitForTimeout(500);
  await p.locator('details.gruppe[open]').screenshot({ path: `mittig/${geraet}-Zuruecksetzen.png` });
  pruef(await p.evaluate(() => document.documentElement.scrollWidth) <= vp.width, `${geraet}: nichts ragt seitlich heraus`);
}
await b.close(); server.kill();
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
