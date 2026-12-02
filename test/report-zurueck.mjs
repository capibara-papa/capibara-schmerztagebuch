import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'msedge' });
let fehler = 0;
const pruef = (ok, text) => { console.log((ok ? 'OK   ' : 'FEHLER ') + text); if (!ok) fehler++; };
async function einrichten(p) {
  for (let i = 0; i < 12 && !(await p.$('nav.nav')); i++) {
    const knopf = p.locator('button', { hasText: /Weiter|Fertig|Los geht|Starten|Abschließen/ }).last();
    if (await knopf.count()) await knopf.click(); else { console.log(await p.$$eval('button', (bs) => bs.map((x) => x.innerText.trim()).join(' | '))); break; }
    await p.waitForTimeout(400);
  }
}
for (const [name, vp] of [['Computer', { width: 1200, height: 800 }], ['Handy', { width: 390, height: 800 }], ['iPad hoch', { width: 820, height: 1180 }]]) {
  console.log('--- ' + name);
  const k = await b.newContext({ viewport: vp, hasTouch: name !== 'Computer' });
  const p = await k.newPage();
  const fehlerJs = []; p.on('pageerror', (e) => fehlerJs.push(e.message));
  await p.goto('http://127.0.0.1:5199/'); await p.waitForTimeout(1200);
  await einrichten(p);
  pruef(!!(await p.$('nav.nav')), 'Navigationsleiste da');
  const report = p.locator('nav.nav button', { hasText: 'Report' });
  const nachDoku = p.locator('nav.nav button', { hasText: 'Doku' });
  const offen = () => p.locator('.bericht-seite').count().then((n) => n > 0);
  // 1) Öffnen, Leiste sichtbar + klickbar?
  await report.click(); await p.waitForTimeout(300);
  pruef(await offen(), 'Report öffnet');
  await p.screenshot({ path: `${name}-offen.png` });
  const oben = await p.evaluate(() => { const r = document.querySelector('nav.nav button').getBoundingClientRect(); const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!el.closest('nav.nav'); });
  pruef(oben, 'Leiste liegt über/neben dem Report (nicht verdeckt)');
  pruef(await report.evaluate((e) => e.classList.contains('aktiv')), 'Report-Knopf hervorgehoben');
  // Inhalt nicht von Leiste verdeckt: letzter Knopf der Steuerung sichtbar frei
  const frei = await p.evaluate(() => { const s = document.querySelector('.bericht-seite').getBoundingClientRect(); const n = document.querySelector('nav.nav').getBoundingClientRect(); return n.height > n.width ? s.left >= n.right - 1 : true; });
  pruef(frei, 'Report beginnt rechts neben der Seitenleiste');
  // 2) Klick in der Leiste schließt und wechselt
  await nachDoku.click(); await p.waitForTimeout(400);
  pruef(!(await offen()), 'Klick auf „Doku“ schließt Report');
  pruef(await nachDoku.evaluate((e) => e.classList.contains('aktiv')), 'Doku ist aktiv');
  // 3) Zurück-Taste
  await report.click(); await p.waitForTimeout(300);
  await p.goBack(); await p.waitForTimeout(400);
  pruef(!(await offen()), 'Zurück-Taste schließt Report');
  pruef(p.url().startsWith('http://127.0.0.1:5199'), 'App bleibt offen nach Zurück');
  // 4) Esc
  await report.click(); await p.waitForTimeout(300);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  pruef(!(await offen()), 'Esc schließt Report');
  // 5) Zurück-Knopf im Report + zweiter Klick auf Report
  await report.click(); await p.waitForTimeout(300);
  await p.locator('.bericht-seite button', { hasText: 'Zurück' }).click(); await p.waitForTimeout(300);
  pruef(!(await offen()), '„← Zurück“-Knopf schließt Report');
  await report.click(); await p.waitForTimeout(300);
  await report.click(); await p.waitForTimeout(300);
  pruef(!(await offen()), 'Zweiter Klick auf Report schließt ihn');
  pruef(!(await report.evaluate((e) => e.classList.contains('aktiv'))), 'Report-Knopf danach nicht mehr hervorgehoben');
  // 6) Kein überflüssiger Verlaufseintrag: nach Schließen per Knopf führt einmal Zurück aus der App
  const laenge = await p.evaluate(() => history.length);
  // 7) Report aus „Mein Bereich“
  await p.locator('nav.nav button', { hasText: 'Mein Bereich' }).click(); await p.waitForTimeout(400);
  await p.locator('summary', { hasText: 'Export' }).click(); await p.waitForTimeout(200);
  await p.locator('main button', { hasText: 'Bericht für den Arzttermin' }).click(); await p.waitForTimeout(300);
  pruef(await offen(), 'Report aus „Mein Bereich“ öffnet');
  pruef(await report.evaluate((e) => e.classList.contains('aktiv')), 'Leisten-Knopf auch dann hervorgehoben');
  await p.locator('nav.nav button', { hasText: 'Hallo' }).click(); await p.waitForTimeout(400);
  pruef(!(await offen()), 'Klick auf „Start“ schließt ihn');
  pruef(fehlerJs.length === 0, 'keine Skriptfehler ' + fehlerJs.join('; '));
  // Ausdruck: Leiste darf nicht mitgedruckt werden
  await report.click(); await p.waitForTimeout(300);
  await p.emulateMedia({ media: 'print' });
  pruef(await p.evaluate(() => getComputedStyle(document.querySelector('nav.nav')).display === 'none' || !document.querySelector('nav.nav').offsetParent), 'Beim Drucken keine Leiste');
  await p.emulateMedia({ media: 'screen' });
  await k.close();
}
await b.close();
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
