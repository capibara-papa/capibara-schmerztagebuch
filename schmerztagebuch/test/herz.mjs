// herz.mjs – Hilfe-Herz oben rechts: sichtbar, innerhalb der Spalte, öffnet die Nummern (Handy, iPad, Computer)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';

const PORT = 5194, URL = `http://127.0.0.1:${PORT}/`;
execFileSync('python', ['vorgeschichte.py', 'herz.json', '2026-11-17']);
const server = spawn(process.execPath, ['attrappe.mjs', '../dist', 'herz.json', String(PORT)], { stdio: 'ignore' });
for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} if (i > 50) throw new Error('Server'); await new Promise((r) => setTimeout(r, 200)); }
fs.mkdirSync('tage', { recursive: true });

const b = await chromium.launch({ channel: 'msedge' });
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
for (const [name, vp] of [['Handy', { width: 390, height: 844 }], ['iPad', { width: 820, height: 1180 }], ['Computer', { width: 1280, height: 800 }]]) {
  const p = await (await b.newContext({ viewport: vp, locale: 'de-DE' })).newPage();
  await p.clock.install({ time: new Date('2026-11-18T08:00:00+01:00') });
  await p.goto(URL); await p.locator('nav.nav').waitFor();
  const herz = p.locator('.hilfe-ecke');
  const r = await herz.boundingBox();
  const spalte = await p.locator('.seite.hallo').boundingBox();
  // Nur der sichtbare Text der Begrüßung (ohne den Innenabstand der Überschrift)
  const h1 = await p.locator('.hallo h1').evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return { x: b.x, width: b.width }; });
  pruef(r && r.x + r.width <= spalte.x + spalte.width + 1 && r.y >= spalte.y - 1, `${name}: Herz in der rechten oberen Ecke, innerhalb der Spalte`);
  pruef(h1.x + h1.width <= r.x + 1, `${name}: Begrüßung überlappt das Herz nicht`);
  pruef(await p.evaluate(() => document.documentElement.scrollWidth) <= vp.width, `${name}: nichts ragt seitlich heraus`);
  await p.screenshot({ path: `tage/herz-${name}.png`, clip: { x: spalte.x, y: 0, width: spalte.width, height: 320 } });
  await herz.click(); await p.waitForTimeout(300);
  pruef(await p.locator('.hilfe-seite', { hasText: 'TelefonSeelsorge' }).isVisible(), `${name}: Tipp aufs Herz öffnet die Nummernübersicht`);
  await p.locator('.hilfe-seite button[aria-label="Schließen"]').click(); await p.waitForTimeout(250);
  pruef(!(await p.locator('.hilfe-seite').count()), `${name}: wieder geschlossen`);
}
await b.close(); server.kill();
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
