// nav-pille.mjs – gleitende Pille in der Navigationsleiste (14.12.2026, Paket H / U4).
// Handy (Leiste unten) und Computer (Leiste links): Nach jedem Wechsel Hallo → Doku → Verlauf → Report
// liegt die Pille (±2 px) über dem aktiven Knopf; „Mein Bereich“ einzeilig; keine Konsolenfehler.
// Aufruf (im Ordner test): node nav-pille.mjs [gebauter-ordner]   (Standard ../dist)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';

const DIST = process.argv[2] || '../dist';
const PORT = 5254, URL = `http://127.0.0.1:${PORT}/`;
// Erfundene Vorgeschichte in einen Temp-Ordner (nichts im Repo)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nav-pille-'));
const DATEN = path.join(tmp, 'daten.json');
execFileSync('python', ['vorgeschichte.py', DATEN, '2026-11-17']);
const server = spawn(process.execPath, ['attrappe.mjs', DIST, DATEN, String(PORT)], { stdio: 'ignore' });
for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} if (i > 50) throw new Error('Server'); await new Promise((r) => setTimeout(r, 200)); }

const b = await chromium.launch({ channel: 'msedge' });
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };

// Abstand Pille ↔ aktiver Knopf (größte Abweichung einer Kante in px)
const abweichung = (p) => p.evaluate(() => {
  const k = document.querySelector('nav.nav button.aktiv'), pi = document.querySelector('nav.nav .pille');
  if (!k || !pi) return 999;
  const a = k.getBoundingClientRect(), c = pi.getBoundingClientRect();
  return Math.max(Math.abs(a.left - c.left), Math.abs(a.top - c.top), Math.abs(a.right - c.right), Math.abs(a.bottom - c.bottom));
});

async function durchlauf(name, viewport, reducedMotion = 'no-preference') {
  const ctx = await b.newContext({ viewport, locale: 'de-DE', reducedMotion });
  const p = await ctx.newPage();
  const fehlerListe = [];
  p.on('pageerror', (e) => fehlerListe.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') fehlerListe.push(m.text()); });
  await p.clock.install({ time: new Date('2026-11-18T08:00:00+01:00') });
  await p.goto(URL); await p.locator('nav.nav').waitFor(); await p.waitForTimeout(500);

  for (const punkt of ['Hallo', 'Doku', 'Verlauf', 'Report']) {
    await p.locator('nav.nav button', { hasText: punkt }).first().click();
    await p.waitForTimeout(450); // Übergang 220 ms abwarten
    const aktivText = (await p.locator('nav.nav button.aktiv').first().innerText().catch(() => '')).trim();
    const d = await abweichung(p);
    pruef(aktivText === punkt && d <= 2, `${name}: ${punkt} aktiv, Pille darüber (Abweichung ${d.toFixed(1)} px)`);
  }
  // Nur eine sichtbare Markierung: der Knopf selbst hat keinen eigenen Hintergrund mehr
  const bg = await p.locator('nav.nav button.aktiv').first().evaluate((k) => getComputedStyle(k).backgroundColor);
  pruef(bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent', `${name}: Aktiv-Knopf ohne eigenen Hintergrund (${bg})`);

  // „Mein Bereich“ einzeilig und nicht über den Knopf hinaus
  const m = await p.evaluate(() => {
    const knoepfe = [...document.querySelectorAll('nav.nav button')];
    const mein = knoepfe.find((k) => k.textContent.includes('Mein Bereich'));
    const hallo = knoepfe.find((k) => k.textContent.includes('Hallo'));
    const s = mein.querySelector('span').getBoundingClientRect(), h = hallo.querySelector('span').getBoundingClientRect();
    const k = mein.getBoundingClientRect();
    return { hoehe: s.height, einzeilig: h.height, ueber: Math.max(k.left - s.left, s.right - k.right) };
  });
  pruef(m.hoehe <= m.einzeilig * 1.3, `${name}: „Mein Bereich“ einzeilig (${m.hoehe.toFixed(1)} px, eine Zeile ${m.einzeilig.toFixed(1)} px)`);
  pruef(m.ueber <= 1, `${name}: „Mein Bereich“ passt in seinen Knopf (Überstand ${m.ueber.toFixed(1)} px)`);

  if (reducedMotion === 'reduce') {
    const dauer = await p.locator('nav.nav .pille').evaluate((e) => parseFloat(getComputedStyle(e).transitionDuration) || 0);
    pruef(dauer <= 0.001, `${name}: reduzierte Bewegung – Pille springt ohne Übergang (${dauer}s)`);
  }
  pruef(!fehlerListe.length, `${name}: keine Konsolenfehler` + (fehlerListe.length ? ': ' + fehlerListe.join(' | ') : ''));
  await ctx.close();
}

try {
  await durchlauf('Handy', { width: 390, height: 844 });
  await durchlauf('Computer', { width: 1366, height: 900 });
  await durchlauf('Handy ruhig', { width: 390, height: 844 }, 'reduce');
} finally {
  await b.close(); server.kill();
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
process.exit(fehler ? 1 : 0);
