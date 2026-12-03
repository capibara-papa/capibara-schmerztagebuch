// kopfwege.mjs – Kopf: jede Fläche führt zu einer passenden, unterscheidbaren Detailansicht (Wunsch 21.11.2026)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
const PORT = 5187, URL = `http://127.0.0.1:${PORT}/`;
execFileSync('python', ['vorgeschichte.py', 'kopfwege.json', '2026-11-17']);
const server = spawn(process.execPath, ['attrappe.mjs', '../dist', 'kopfwege.json', String(PORT)], { stdio: 'ignore' });
for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
fs.mkdirSync('rundum', { recursive: true });
const b = await chromium.launch({ channel: 'msedge' });
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage();
const js = []; p.on('pageerror', (e) => js.push(e.message));
await p.goto(URL); await p.locator('nav.nav').waitFor();
await p.locator('nav.nav button', { hasText: 'Doku' }).click(); await p.waitForTimeout(300);
await p.getByRole('button', { name: /Alter Schmerz/ }).click(); await p.waitForTimeout(300);
await p.locator('.vorige button', { hasText: 'Kopf' }).first().click();
await p.getByRole('button', { name: /Weiter/ }).click(); await p.waitForTimeout(800);
// Liste „Was ist was?“ ist bei vielen Stellen zugeklappt (22.11.2026) → für den Test aufklappen
const auf = () => p.evaluate(() => document.querySelectorAll('details.wasistwas').forEach((d) => (d.open = true)));
await auf(); await p.waitForTimeout(200);
const ergebnis = {};
const flaechen = await p.locator('button.genauer').evaluateAll((bs) => bs.map((x) => x.getAttribute('aria-label').replace(' genauer ansehen', '')));
for (const f of flaechen) {
  await auf();
  await p.getByRole('button', { name: `${f} genauer ansehen`, exact: true }).click(); await p.waitForTimeout(300);
  await auf(); await p.waitForTimeout(100);
  const krume = (await p.locator('.krumen').last().innerText()).trim();
  const titel = await p.locator('figure svg').last().evaluate((s) => s.closest('figure')?.querySelector('.kopf, h3, title')?.textContent ?? '').catch(() => '');
  const hervor = await p.locator('li:not(.blass-li):not(.trenner) > button:not(.genauer)').allInnerTexts();
  const blass = await p.locator('li.blass-li').count();
  ergebnis[f] = { krume, oben: hervor.slice(0, 4).join(', '), alle: hervor.join(', '), blass };
  await p.locator('.kg svg').first().screenshot({ path: `rundum/kopfbild-${f.replace(/[^a-zA-Z0-9äöüÄÖÜß]+/g, '_')}.png` }).catch(() => {});
  await p.screenshot({ path: `rundum/kopfweg-${f.replace(/[^a-zA-Z0-9äöüÄÖÜß]+/g, '_')}.png` });
  await p.getByRole('button', { name: /Zurück/ }).first().click(); await p.waitForTimeout(250);
}
for (const [f, e] of Object.entries(ergebnis)) console.log(`  ${f.padEnd(30)} → ${e.oben}  (blass: ${e.blass})`);
const sig = Object.fromEntries(Object.entries(ergebnis).map(([f, e]) => [f, e.oben]));
pruef(sig['Hinterkopf unten'] !== sig['Schädelbasis / Nackenansatz'], 'Hinterkopf unten ≠ Schädelbasis');
pruef(sig['Hinterkopf unten'] !== sig['Hinterkopf oben'], 'Hinterkopf unten ≠ Hinterkopf oben');
pruef(sig['Scheitel'] !== sig['Stirn'], 'Scheitel ≠ Stirn');
pruef(/Hinterhauptnerv/.test(ergebnis['Hinterkopf unten']?.alle ?? ''), 'Hinterkopf unten zeigt die Hinterhauptnerven');
pruef(!js.length, 'keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));
await b.close(); server.kill();
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
