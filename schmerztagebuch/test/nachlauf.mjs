// nachlauf.mjs – Stellrad mit der Maus ziehen: Nachlauf, Einrasten, danach Stillstand (Wunsch 22.11.2026)
import { chromium } from 'playwright-core';
import { spawn, execFileSync } from 'node:child_process';
const PORT = 5180, URL = `http://127.0.0.1:${PORT}/`;
execFileSync('python', ['vorgeschichte.py', 'nachlauf.json', '2026-11-17']);
const server = spawn(process.execPath, ['attrappe.mjs', '../dist', 'nachlauf.json', String(PORT)], { stdio: 'ignore' });
for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
const b = await chromium.launch({ channel: 'msedge' });
const q = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const js = []; q.on('pageerror', (e) => js.push(e.message));
await q.goto(URL); await q.locator('nav.nav').waitFor();
await q.locator('nav.nav button', { hasText: 'Werte' }).click(); await q.waitForTimeout(600);
const teil = q.locator('section.teil', { hasText: 'Blutzucker' }).first();
const wert = async () => Number(await teil.locator('.zahlrad button.an').first().innerText());
const band = teil.locator('.band').first();
const start = await wert();
const box = await band.boundingBox();
const x = box.x + box.width / 2, y = box.y + box.height / 2;
// schnell nach links ziehen und loslassen (Schwung)
await q.mouse.move(x + 100, y); await q.mouse.down();
for (let i = 1; i <= 8; i++) { await q.mouse.move(x + 100 - i * 25, y); await q.waitForTimeout(8); }
await q.mouse.up();
const direkt = await band.evaluate((e) => e.scrollLeft);
await q.waitForTimeout(150);
const kurzDanach = await band.evaluate((e) => e.scrollLeft);
pruef(kurzDanach > direkt + 5, `Nachlauf: das Rad läuft nach dem Loslassen weiter (${Math.round(direkt)} → ${Math.round(kurzDanach)})`);
await q.waitForTimeout(2200);
const ende = await wert();
pruef(ende > start + 4, `Wert gestiegen durch Ziehen + Nachlauf (${start} → ${ende})`);
const s1 = await band.evaluate((e) => e.scrollLeft); await q.waitForTimeout(700); const s2 = await band.evaluate((e) => e.scrollLeft);
pruef(s1 === s2, 'danach Stillstand (keine laufende Animation)');
const mitte = await band.evaluate((e) => { const m = e.getBoundingClientRect(); const c = m.left + m.width / 2;
  const an = e.querySelector('button.an').getBoundingClientRect(); return Math.abs(an.left + an.width / 2 - c); });
pruef(mitte < 3, `eingerastet: gewählte Zahl genau in der Mitte (Abstand ${mitte.toFixed(1)} px)`);
// Kurzer Klick auf eine Zahl wählt sie weiterhin
const ziel = await teil.locator('.band').first().locator('button.an').evaluate((e) => Number(e.dataset.wert) + 2);
await teil.locator('.band').first().locator(`button[data-wert="${ziel}"]`).click(); await q.waitForTimeout(500);
pruef(await wert() === ziel, `Klick auf eine Zahl wählt sie (${ziel})`);
// Langsam ziehen ohne Schwung: rastet ohne Nachlauf ein
const v0 = await wert();
await q.mouse.move(x, y); await q.mouse.down();
for (let i = 1; i <= 4; i++) { await q.mouse.move(x + i * 14, y); await q.waitForTimeout(40); }
await q.waitForTimeout(200); await q.mouse.up(); await q.waitForTimeout(900);
const v1 = await wert();
pruef(v1 < v0 && v0 - v1 <= 2, `langsam nach rechts gezogen, stillgehalten: kleiner Schritt ohne Nachlauf (${v0} → ${v1})`);
pruef(!js.length, 'keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));
await b.close(); server.kill();
console.log(fehler ? `\n${fehler} FEHLER` : '\nALLE PRÜFUNGEN BESTANDEN');
