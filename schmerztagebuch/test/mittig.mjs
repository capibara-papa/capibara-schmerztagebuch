// mittig.mjs – alle Seiten mittig? (Wunsch 19.11.2026). Bildschirmfotos + Prüfung: Inhalt links/rechts gleich weit vom Rand
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';

const PORT = 5196, URL = `http://127.0.0.1:${PORT}/`;
execFileSync('python', ['vorgeschichte.py', 'mittig.json', '2026-11-17']);
const server = spawn(process.execPath, ['attrappe.mjs', '../dist', 'mittig.json', String(PORT)], { stdio: 'ignore' });
for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} if (i > 50) throw new Error('Server'); await new Promise((r) => setTimeout(r, 200)); }
fs.mkdirSync('mittig', { recursive: true });

const b = await chromium.launch({ channel: 'msedge' });
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
for (const [geraet, vp] of [['Handy', { width: 390, height: 844 }], ['iPad', { width: 820, height: 1180 }], ['Computer', { width: 1440, height: 900 }]]) {
  const p = await (await b.newContext({ viewport: vp, locale: 'de-DE', hasTouch: geraet !== 'Computer' })).newPage();
  await p.clock.install({ time: new Date('2026-11-18T08:00:00+01:00') });
  await p.goto(URL); await p.locator('nav.nav').waitFor();
  for (const n of ['Hallo', 'Doku', 'Werte', 'Tagebuch', 'Verlauf', 'Mein Bereich', 'Report']) {
    await p.locator('nav.nav button', { hasText: n }).click(); await p.waitForTimeout(500);
    // Mitte des Inhalts (sichtbare Karten/Blöcke) gegenüber der Mitte des freien Bereichs rechts der Leiste
    const m = await p.evaluate(() => {
      const nav = document.querySelector('nav.nav').getBoundingClientRect();
      const links = nav.height > nav.width ? nav.right : 0; // Leiste links (quer) oder unten (hochkant)
      const wurzel = document.querySelector('.bericht-overlay, .bericht, .seite');
      const kinder = [...wurzel.querySelectorAll(':scope > *, :scope > * > .karte')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 40 && r.height > 10);
      const l = Math.min(...kinder.map((r) => r.left)), r = Math.max(...kinder.map((r) => r.right));
      return { frei: (links + innerWidth) / 2, inhalt: (l + r) / 2, l: Math.round(l), r: Math.round(r), breite: innerWidth, sw: document.documentElement.scrollWidth };
    });
    const ab = Math.abs(m.frei - m.inhalt);
    pruef(ab <= 12, `${geraet} ${n}: Inhalt ${m.l}–${m.r}, Abweichung von der Mitte ${Math.round(ab)} px`);
    pruef(m.sw <= vp.width, `${geraet} ${n}: nichts ragt seitlich heraus`);
    await p.screenshot({ path: `mittig/${geraet}-${n}.png` });
    if (n === 'Report') { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
  }
}
await b.close(); server.kill();
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
