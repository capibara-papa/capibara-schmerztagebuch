// alleseiten.mjs – jede Seite am Handy (390 px) und am Computer: nichts darf seitlich überstehen, keine Skriptfehler
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'msedge' });
let fehler = 0;
for (const [geraet, vp] of [['Handy', { width: 390, height: 844 }], ['Computer', { width: 1280, height: 800 }], ['iPad', { width: 820, height: 1180 }]]) {
  const p = await (await b.newContext({ viewport: vp, hasTouch: geraet !== 'Computer' })).newPage();
  const js = []; p.on('pageerror', (e) => js.push(e.message));
  await p.goto('http://127.0.0.1:5199/'); await p.locator('nav.nav').waitFor();
  for (const n of ['Hallo', 'Doku', 'Tagebuch', 'Verlauf', 'Mein Bereich']) {
    await p.locator('nav.nav button', { hasText: n }).click(); await p.waitForTimeout(450);
    if (n === 'Mein Bereich') for (const g of await p.locator('summary').all()) await g.click();
    await p.waitForTimeout(200);
    const w = await p.evaluate(() => document.documentElement.scrollWidth);
    const ok = w <= vp.width; if (!ok) fehler++;
    console.log(`${ok ? 'OK    ' : 'FEHLER'} ${geraet} ${n}: Breite ${w}px`);
    await p.screenshot({ path: `tour/neu-${geraet}-${n}.png`, fullPage: n === 'Doku' });
  }
  if (js.length) { fehler++; console.log('FEHLER Skript:', js.join('; ')); }
}
await b.close();
console.log(fehler ? `${fehler} FEHLER` : 'ALLE SEITEN OK');
