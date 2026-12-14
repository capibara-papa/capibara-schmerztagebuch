// kopfknopf.mjs – Knopf „🧠 Kopfschmerzen“ (Wunsch 21.11.2026): ein Tipp → Kopf-Seite mit 3D-Gehirn, Speichern klappt
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
const PORT = 5186, URL = `http://127.0.0.1:${PORT}/`;
let server = null;
async function starten(datei, leer) {
  if (server) { server.kill(); await new Promise((r) => setTimeout(r, 300)); }
  if (leer) {
    // leeres Konto, aber schon eingerichtet (ohne Beschwerden)
    fs.writeFileSync(datei, JSON.stringify([{ id: 'e1', art: 'einstellungen', eingabe: '2026-11-01T08:00:00.000Z', benutzer_id: 'b-test',
      inhalt: { eingerichtet: true, design: 'H', modus: 'hell', eingabeart: 'reihe', reiheEingefuehrt: true, figur: 'frau' } }]));
  } else execFileSync('python', ['vorgeschichte.py', datei, '2026-11-17']);
  server = spawn(process.execPath, ['attrappe.mjs', '../dist', datei, String(PORT)], { stdio: 'ignore' });
  for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) return; } catch {} await new Promise((r) => setTimeout(r, 200)); }
}
const b = await chromium.launch({ channel: 'msedge' });
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
for (const [fall, leer] of [['mit bekanntem Kopfschmerz', false], ['neues Konto ohne Kopfschmerz', true]]) {
  console.log('\n' + fall);
  await starten('kopfknopf.json', leer);
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage();
  const js = []; p.on('pageerror', (e) => js.push(e.message));
  await p.goto(URL); await p.locator('nav.nav').waitFor();
  await p.locator('nav.nav button', { hasText: 'Doku' }).click(); await p.waitForTimeout(300);
  const knopf = p.getByRole('button', { name: /Kopfschmerzen/ });
  pruef(await knopf.isVisible(), 'Knopf „🧠 Kopfschmerzen“ sichtbar');
  await p.locator('.seite').screenshot({ path: `rundum/kopfknopf-${leer ? 'leer' : 'bekannt'}.png` });
  await knopf.click(); await p.waitForTimeout(900);
  pruef(await p.locator('canvas.k3d-gl, canvas.k3d-2d').first().isVisible(), 'ein Tipp → 3D-Gehirn sichtbar');
  pruef(await p.locator('h1', { hasText: /Kopf/ }).isVisible(), 'Überschrift: ' + (await p.locator('h1').first().innerText()));
  // Stärke 6 wählen und bis zum Ende speichern
  await p.locator('.schritt .regler button, .schritt .reihe button', { hasText: /^6$/ }).first().click(); await p.waitForTimeout(200);
  for (let i = 0; i < 6 && !(await p.locator('.meldung', { hasText: 'gespeichert' }).count()); i++) {
    const w = p.getByRole('button', { name: /^(Weiter|Speichern|Fertig)/ }).last();
    if (!(await w.count())) break;
    await w.click(); await p.waitForTimeout(500);
  }
  pruef(await p.locator('.meldung', { hasText: 'gespeichert' }).isVisible(), 'Eintrag gespeichert');
  if (leer) {
    await p.getByRole('button', { name: /Schmerz eintragen/ }).click(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /Alter Schmerz/ }).click(); await p.waitForTimeout(300);
    const liste = (await p.locator('.vorige li').allInnerTexts()).map((t) => t.split(/\r?\n/)[0]).join(' / ');
    pruef(await p.locator('.vorige li', { hasText: 'Kopfschmerzen' }).count() > 0, `„Kopfschmerzen“ steht danach unter „Alter Schmerz“ (${liste})`);
  }
  pruef(!js.length, 'keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));
  await p.context().close();
}
await b.close(); server.kill();
console.log(fehler ? `\n${fehler} FEHLER` : '\nALLE PRÜFUNGEN BESTANDEN');
