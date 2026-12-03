// scanner.mjs – Medikamenten-Scanner (Wunsch 22.11.2026) im Browser durchspielen.
// Foto-Weg (wie die Kamera-App am Handy) mit erzeugten Codes aus codes.mjs; Live-Kamera mit einer
// künstlichen Kamera, die das Bild eines Codes zeigt.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';

execFileSync(process.execPath, ['codes.mjs']);
const PORT = 5185, URL = `http://127.0.0.1:${PORT}/`;
execFileSync('python', ['vorgeschichte.py', 'scanner.json', '2026-11-17']);
const server = spawn(process.execPath, ['attrappe.mjs', '../dist', 'scanner.json', String(PORT)], { stdio: 'ignore' });
for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
fs.mkdirSync('rundum', { recursive: true });

let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
const b = await chromium.launch({ channel: 'msedge' });
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'de-DE' })).newPage();
const js = []; p.on('pageerror', (e) => js.push(e.message));
await p.clock.install({ time: new Date('2026-11-22T09:00:00+01:00') });
await p.goto(URL); await p.locator('nav.nav').waitFor();
await p.locator('nav.nav button', { hasText: 'Doku' }).click(); await p.waitForTimeout(300);
await p.getByRole('button', { name: /kein Schmerz/ }).click(); await p.waitForTimeout(400);

const toast = p.locator('.toast');
async function scanFoto(datei) {
  await p.getByRole('button', { name: /Packung scannen/ }).click(); await p.waitForTimeout(250);
  await p.locator('.fenster input[type="file"]').setInputFiles(`codes/${datei}.png`);
  await p.waitForTimeout(900);
}

// 1) securPharm IFA: unbekannt in der eigenen Liste → Name aus dem Netz → Übernehmen
await scanFoto('ifa-ibuflam');
pruef(await p.locator('.fenster .name', { hasText: 'IBUFLAM akut 400 mg Filmtabletten' }).isVisible(), 'IFA-Code: Name aus der PZN-Suche angezeigt');
pruef(await p.locator('.fenster', { hasText: 'Charge CH4711A' }).isVisible(), 'Charge gelesen');
pruef(await p.locator('.fenster', { hasText: 'verwendbar bis 12/2027' }).isVisible(), 'Verfallsdatum gelesen');
pruef(await p.locator('.fenster a', { hasText: 'Suchseite' }).getAttribute('href').then((h) => h.includes('04100218')), 'Link zur Suchseite enthält die PZN');
await p.locator('.fenster').screenshot({ path: 'rundum/scanner-vorschlag.png' });
await p.getByRole('button', { name: '✓ Übernehmen' }).click(); await p.waitForTimeout(400);
pruef(await toast.filter({ hasText: 'IBUFLAM akut 400 mg Filmtabletten eingetragen' }).isVisible(), 'Übernehmen → Einnahme eingetragen');
pruef(await toast.filter({ hasText: 'verwendbar bis 12/2027' }).isVisible(), 'Rückmeldung nennt das Verfallsdatum');

// 2) Gleiche PZN im GS1-Format, 20 Minuten später: jetzt bekannt → ohne Rückfrage sofort eingetragen
await p.clock.runFor(20 * 60_000);
await scanFoto('gs1-ibuflam');
pruef(!(await p.locator('.fenster').count()), 'GS1-Code, bekannte PZN: kein Fenster mehr, sofort eingetragen');
pruef(await toast.filter({ hasText: 'IBUFLAM' }).isVisible(), 'Rückmeldung „eingetragen“');

// 3) Gleich noch einmal (unter 15 Min.): die bestehende Nachfrage „wie oft wirklich?“ greift
await scanFoto('gs1-ibuflam');
pruef(await p.locator('.medinfo.anzahl').isVisible(), 'Doppelt gescannt: Nachfrage „wie oft wirklich genommen?“');
await p.keyboard.press('Escape'); await p.waitForTimeout(200);

// 4) Alter Strichcode
await scanFoto('strich-paracetamol');
pruef(await p.locator('.fenster .name', { hasText: 'PARACETAMOL ratiopharm 500 mg' }).isVisible(), 'Strichcode (Code 39): Name gefunden');
await p.getByRole('button', { name: '✓ Übernehmen' }).click(); await p.waitForTimeout(300);

// 5) Unbekannte PZN: Suchseite anbieten, Name notfalls einmal eintragen
await scanFoto('strich-unbekannt');
pruef(await p.locator('.fenster', { hasText: 'wurde im Netz nicht gefunden' }).isVisible(), 'unbekannte PZN: Hinweis');
pruef(await p.locator('.fenster a', { hasText: 'Suchseite mit der PZN öffnen' }).getAttribute('href').then((h) => h.includes('12345678')), 'Suchseite mit der PZN angeboten');
await p.locator('.fenster input[aria-label="Name des Medikaments"]').fill('Testmittel 5 mg');
await p.getByRole('button', { name: 'Übernehmen', exact: true }).click(); await p.waitForTimeout(300);
await p.clock.runFor(20 * 60_000);
await scanFoto('strich-unbekannt');
pruef(await toast.filter({ hasText: 'Testmittel 5 mg eingetragen' }).isVisible(), 'danach kennt die App den Namen (eigene Liste)');

// 6) Abgelaufene Packung → Warnung
await scanFoto('ifa-abgelaufen');
await p.waitForTimeout(200);
// bekannt (Paracetamol) → sofort eingetragen; die Warnung steht in der Rückmeldung? → hier: Fenster zu, Verfall in der Meldung
pruef(await toast.filter({ hasText: 'Verfallsdatum überschritten (01/2024)' }).isVisible(), 'abgelaufene Packung: deutliche Warnung in der Rückmeldung');

// 7) Kein Medikament
await scanFoto('kein-medikament');
pruef(await p.locator('.fenster .hinweis', { hasText: 'kein Medikamenten-Code' }).isVisible(), 'Fremder Code: Hinweis statt Eintrag');
await p.getByRole('button', { name: 'Abbrechen' }).click(); await p.waitForTimeout(200);

// 8) Neu laden: eigene Liste ist gespeichert (Server), PZN bleibt bekannt
await p.clock.runFor(20 * 60_000); await p.waitForTimeout(500);
await p.reload(); await p.locator('nav.nav').waitFor();
await p.locator('nav.nav button', { hasText: 'Doku' }).click(); await p.waitForTimeout(300);
await p.getByRole('button', { name: /kein Schmerz/ }).click(); await p.waitForTimeout(400);
await scanFoto('strich-paracetamol');
pruef(await toast.filter({ hasText: 'PARACETAMOL' }).isVisible(), 'nach Neuladen: PZN bekannt, sofort eingetragen');
const daten = JSON.parse(fs.readFileSync('scanner.json', 'utf-8'));
const med = daten.filter((e) => e.art === 'medikament' && e.inhalt.pzn);
pruef(med.length >= 4 && med.some((e) => e.inhalt.charge === 'CH4711A' && e.inhalt.verfall === '12/2027'), `Server hat ${med.length} gescannte Einnahmen mit PZN/Charge/Verfall`);
pruef(daten.filter((e) => e.art === 'pzn').length === 3, 'eigene Medikamentenliste: 3 PZN gespeichert');
pruef(!js.length, 'keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));
await b.close();

// 9) Live-Kamera: künstliche Kamera zeigt den IFA-Code
console.log('\nLive-Kamera (künstliche Kamera)');
{
  // Ein Videobild aus dem Code machen (MJPEG = aneinandergehängte JPEG-Bilder)
  const bb = await chromium.launch({ channel: 'msedge' });
  const bild = await (await bb.newContext({ viewport: { width: 640, height: 480 } })).newPage();
  await bild.setContent(`<body style="margin:0;background:#fff;display:grid;place-items:center;height:480px"><img src="data:image/png;base64,${fs.readFileSync('codes/ifa-ibuflam.png').toString('base64')}" style="width:300px"></body>`);
  const jpg = await bild.screenshot({ type: 'jpeg', quality: 95 });
  fs.writeFileSync('codes/kamera.mjpeg', Buffer.concat([jpg, jpg, jpg]));
  await bb.close();
  const bk = await chromium.launch({ channel: 'msedge', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${process.cwd()}/codes/kamera.mjpeg`] });
  const k = await bk.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera'] });
  const q = await k.newPage();
  const js2 = []; q.on('pageerror', (e) => js2.push(e.message));
  await q.goto(URL); await q.locator('nav.nav').waitFor();
  await q.locator('nav.nav button', { hasText: 'Doku' }).click(); await q.waitForTimeout(300);
  await q.getByRole('button', { name: /kein Schmerz/ }).click(); await q.waitForTimeout(400);
  await q.getByRole('button', { name: /Packung scannen/ }).click(); await q.waitForTimeout(200);
  pruef(await q.getByRole('button', { name: /Kamera starten/ }).isVisible(), 'Live-Kamera wird angeboten (sichere Verbindung)');
  await q.getByRole('button', { name: /Kamera starten/ }).click();
  let erkannt = false;
  for (let i = 0; i < 40 && !erkannt; i++) { await q.waitForTimeout(250); erkannt = (await q.locator('.toast', { hasText: 'IBUFLAM' }).count()) > 0 || (await q.locator('.fenster .name').count()) > 0 || (await q.locator('.medinfo.anzahl', { hasText: 'IBUFLAM' }).count()) > 0; }
  pruef(erkannt, 'Live-Kamera erkennt den Code von selbst');
  pruef(!js2.length, 'keine Skriptfehler (Kamera)' + (js2.length ? ': ' + js2.join(' | ') : ''));
  await bk.close();
}
server.kill();
console.log(fehler ? `\n${fehler} FEHLER` : '\nALLE PRÜFUNGEN BESTANDEN');
