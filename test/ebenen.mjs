// ebenen.mjs – Test zu Etappe E2 (02.12.2026, „eine tiefe Ebene weniger“), nur erfundene Daten.
// Weg: Neuer Schmerz → Direktwahl „Supraspinatus-Sehne (oben)“ → höchstens 4 Ebenen offen →
// Stelle antippen → Feinwahl-Knöpfe erscheinen → „Sehnenmitte“ → gespeichert wird der alte lange Name.
// Danach so oft wie möglich „genauer ›“: die Tiefe darf nie über 4 Ebenen steigen.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { spawn } from 'node:child_process';

const PORT = 5185, URL = `http://127.0.0.1:${PORT}/`;
fs.writeFileSync('rundum/ebenen.json', fs.readFileSync('herz.json'));
const server = spawn(process.execPath, ['attrappe.mjs', '../dist', 'rundum/ebenen.json', String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
let fehler = 0; const pruef = (b, t) => { console.log((b ? 'OK     ' : 'FEHLER ') + t); if (!b) fehler++; };

const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const js = []; p.on('pageerror', (e) => js.push(e.message));
await p.goto(URL); await p.locator('nav.nav').waitFor();
await p.locator('nav.nav button', { hasText: 'Doku' }).click(); await p.waitForTimeout(400);
await p.getByRole('button', { name: /Neuer Schmerz/ }).click(); await p.waitForTimeout(600);

const krumen = () => p.locator('p.krumen').innerText();
const glieder = async () => (await krumen()).split(' › ').length;
const allesAufklappen = () => p.evaluate(() => document.querySelectorAll('details.wasistwas').forEach((d) => { d.open = true; }));

await p.locator('#kg-suche').fill('supraspinatus-sehne (oben) re'); await p.waitForTimeout(500);
const treffer = p.locator('.suche li button', { hasText: 'Supraspinatus-Sehne (oben)' }).first();
pruef(await treffer.count() === 1, 'Direktwahl findet „Supraspinatus-Sehne (oben)“');
await treffer.click(); await p.waitForTimeout(700);
pruef(await p.locator('figure.ansicht').count() === 1, 'eine Ansicht sichtbar');
const g1 = await glieder();
pruef(g1 >= 3 && g1 <= 4, `höchstens 4 Ebenen (${await krumen()})`);

const zone = p.locator('path[role=button][aria-label*="Supraspinatus-Sehne (oben)"]').first();
await zone.click(); await p.waitForTimeout(400);
const fein = p.locator('.feinwahl');
pruef(await fein.isVisible(), 'Feinwahl-Knöpfe erscheinen unter dem Bild');
await fein.getByRole('button', { name: 'Sehnenmitte' }).click(); await p.waitForTimeout(300);
pruef(/Supraspinatus-Sehne \(oben\) – Sehnenmitte/.test(await p.evaluate(() => document.body.innerText)),
  'gewählt: „… Supraspinatus-Sehne (oben) – Sehnenmitte“ (alter Name)');
await p.locator('.kg').screenshot({ path: 'rundum/ebenen-feinwahl.png' });

// So tief wie möglich: immer das erste sichtbare „genauer ›“ antippen
await allesAufklappen();
for (let i = 0; i < 5; i++) {
  const genauer = p.locator('.wasistwas button.genauer:visible');
  if (!(await genauer.count())) break;
  await genauer.first().click(); await p.waitForTimeout(400);
  await allesAufklappen();
}
pruef(await glieder() <= 4, `auch nach wiederholtem „genauer ›“ höchstens 4 Ebenen (${await krumen()})`);

pruef(!js.length, 'keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));
await b.close(); server.kill();
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
process.exit(fehler ? 1 : 0);
