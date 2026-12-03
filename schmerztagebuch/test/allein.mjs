// Ablauf-Test der eigenständigen App im Browser (nur erfundene Eingaben)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const S = 'rundum/';
const URL = 'http://127.0.0.1:5310/';
let fehler = 0; const ok = (b, t) => { console.log((b ? 'OK     ' : 'FEHLER ') + t); if (!b) fehler++; };
const b = await chromium.launch({ channel: 'msedge' });
const ctx = await b.newContext({ viewport: { width: 393, height: 800 }, isMobile: true, hasTouch: true, acceptDownloads: true });
const p = await ctx.newPage();
const api = []; p.on('request', (r) => { if (r.url().includes('/api/')) api.push(r.url()); });
p.on('pageerror', (e) => { console.log('SEITENFEHLER', e.message); fehler++; });
await p.goto(URL); await p.waitForTimeout(1500);
// 1. Einrichtung
for (let i = 0; i < 8; i++) {
  const los = p.getByRole('button', { name: /Los geht/ }); if (await los.count()) { await los.click(); break; }
  await p.getByRole('button', { name: /Weiter →/ }).click(); await p.waitForTimeout(200);
}
await p.locator('nav.nav').waitFor(); ok(true, 'Einrichtung durchlaufen');
// 2. Blutzucker speichern
await p.locator('nav.nav button', { hasText: 'Werte' }).click(); await p.waitForTimeout(400);
await p.getByRole('button', { name: 'Blutzucker speichern' }).click(); await p.waitForTimeout(800);
ok((await p.locator('body').innerText()).includes('zuletzt 120 mg/dl'), 'Blutzucker gespeichert');
// 3. neu laden → noch da
await p.reload(); await p.locator('nav.nav').waitFor(); await p.locator('nav.nav button', { hasText: 'Werte' }).click(); await p.waitForTimeout(500);
ok((await p.locator('body').innerText()).includes('zuletzt 120 mg/dl'), 'nach Neuladen noch da');
// 4. PIN einschalten
await p.locator('nav.nav button', { hasText: 'Mein' }).click(); await p.waitForTimeout(400);
await p.locator('summary', { hasText: 'Ich & Einstellungen' }).click(); await p.waitForTimeout(250); await p.locator('summary', { hasText: 'PIN-Sperre' }).click(); await p.waitForTimeout(300);
ok((await p.locator('body').innerText()).includes('PIN-Sperre: Aus'), 'PIN ab Werk aus');
await p.getByRole('button', { name: 'PIN-Sperre einschalten' }).click();
const felder = p.locator('form input[type=password]'); await felder.nth(0).fill('2468'); await felder.nth(1).fill('2468');
await p.getByRole('button', { name: 'Speichern' }).click(); await p.waitForTimeout(1500);
ok((await p.locator('body').innerText()).includes('PIN-Sperre ist an'), 'PIN eingeschaltet');
await p.reload(); await p.waitForTimeout(1500);
ok((await p.locator('body').innerText()).includes('Bitte PIN eingeben'), 'nach Neuladen: PIN-Feld');
await p.screenshot({ path: S + 'al_pin.png' });
for (const z of '1111') await p.getByRole('button', { name: z, exact: true }).click();
await p.getByRole('button', { name: 'Entsperren' }).click(); await p.waitForTimeout(1500);
ok((await p.locator('body').innerText()).includes('Die PIN stimmt nicht'), 'falsche PIN abgelehnt');
for (const z of '2468') await p.getByRole('button', { name: z, exact: true }).click();
await p.getByRole('button', { name: 'Entsperren' }).click(); await p.waitForTimeout(1500);
ok(await p.locator('nav.nav').count() === 1, 'richtige PIN: App offen');
// 5. Sicherung speichern (Browser: Download)
await p.locator('nav.nav button', { hasText: 'Mein' }).click(); await p.waitForTimeout(400);
await p.locator('summary', { hasText: 'Datensicherung' }).click(); await p.waitForTimeout(300);
const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Sicherung speichern/ }).click()]);
const pfad = S + 'sicherung_test.json'; await dl.saveAs(pfad);
const inhalt = JSON.parse(fs.readFileSync(pfad, 'utf-8'));
ok(inhalt.format === 'schmerztagebuch-sicherung' && inhalt.eintraege.some((e) => e.art === 'vitalwert'), `Sicherung enthält ${inhalt.eintraege.length} Einträge`);
ok(!JSON.stringify(inhalt).includes('2468'), 'PIN steht nicht in der Sicherung');
await p.waitForTimeout(500);
ok((await p.locator('body').innerText()).includes('Letzte Sicherung'), 'Datum der letzten Sicherung angezeigt');
// 6. „neues Handy“: frischer Browser, Sicherung laden
const ctx2 = await b.newContext({ viewport: { width: 393, height: 800 }, isMobile: true, hasTouch: true });
const q = await ctx2.newPage(); q.on('pageerror', (e) => { console.log('SEITENFEHLER', e.message); fehler++; });
await q.goto(URL); await q.waitForTimeout(1500);
for (let i = 0; i < 8; i++) { const los = q.getByRole('button', { name: /Los geht/ }); if (await los.count()) { await los.click(); break; } await q.getByRole('button', { name: /Weiter →/ }).click(); await q.waitForTimeout(200); }
await q.locator('nav.nav button', { hasText: 'Mein' }).click(); await q.waitForTimeout(400);
await q.locator('summary', { hasText: 'Datensicherung' }).click(); await q.waitForTimeout(300);
await q.locator('input[type=file]').setInputFiles(pfad); await q.waitForTimeout(1500);
const t = await q.locator('body').innerText();
ok(/✓ \d+ Einträge und \d+ Fotos übernommen/.test(t), 'Sicherung geladen: ' + (t.match(/✓ [^\n]*übernommen\./)?.[0] ?? '–'));
await q.locator('nav.nav button', { hasText: 'Werte' }).click(); await q.waitForTimeout(500);
ok((await q.locator('body').innerText()).includes('zuletzt 120 mg/dl'), 'Blutzucker auf dem „neuen Handy“ da');
await q.locator('nav.nav button', { hasText: 'Mein' }).click(); await q.waitForTimeout(300);
await q.locator('summary', { hasText: 'Datensicherung' }).click(); await q.waitForTimeout(300);
await q.locator('input[type=file]').setInputFiles(pfad); await q.waitForTimeout(1500);
ok((await q.locator('body').innerText()).includes('schon vorhanden'), 'zweites Laden: nichts doppelt');
ok(api.length === 0, 'keine einzige Anfrage an einen Server (' + api.length + ')');
await b.close();
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
