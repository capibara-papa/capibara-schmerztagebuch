// pakete.mjs – Abgleich nach langer Zeit ohne Verbindung (10.12.2026):
// 1200 wartende Einträge + 1 übergroßer Eintrag (> 2 MB) liegen auf dem Gerät. Der Server (und die Attrappe)
// nimmt je Anfrage höchstens 500 Einträge / 2 MB an. Erwartet: alle 1200 kommen in Paketen an,
// der übergroße wird geparkt (seit 14.12.2026: Ablage „nicht übertragbar“ statt ewig in der Warteschlange),
// nichts hängt fest. Eigener Testserver.
import { chromium } from 'playwright-core';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { spawn } from 'node:child_process';

const PORT = 5241, URL = `http://127.0.0.1:${PORT}/`, DATEI = 'pakete.json', ANZAHL = 1200;
fs.writeFileSync(DATEI, '[]');
const server = spawn(process.execPath, ['attrappe.mjs', '../dist', DATEI, String(PORT)], { stdio: 'ignore' });
for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} if (i > 50) throw new Error('Server'); await new Promise((r) => setTimeout(r, 200)); }

const b = await chromium.launch({ channel: 'msedge' });
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE' })).newPage();
const js = []; p.on('pageerror', (e) => js.push(e.message));
const posts = []; // Anzahl Einträge je Sendung
p.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/api/daten')) posts.push(JSON.parse(r.postData() ?? '{}').eintraege?.length ?? 0); });

// Warteschlange vorbereiten (Schlüssel wie in src/lib/daten/speicher.svelte.ts), dann die App neu laden
await p.goto(URL); await p.waitForTimeout(800);
const eintrag = (i, text) => ({ id: crypto.randomUUID(), art: 'notiz', eingabe: '2026-11-17T08:00:00Z', inhalt: { text },
  benutzer_id: 'b-test', benutzer: 'test' });
const warte = Array.from({ length: ANZAHL }, (_, i) => eintrag(i, `Testnotiz ${i + 1} ohne Verbindung geschrieben`));
const riese = eintrag(-1, 'x'.repeat(2_200_000));
warte.splice(600, 0, riese);
await p.evaluate((w) => localStorage.setItem('stb-warteschlange', JSON.stringify(w)), warte);
await p.reload();

const offen = () => p.evaluate(() => JSON.parse(localStorage.getItem('stb-warteschlange') ?? '[]').length);
for (let i = 0; i < 100 && (await offen()) > 0; i++) await p.waitForTimeout(300);
await p.waitForTimeout(500);

const gespeichert = JSON.parse(fs.readFileSync(DATEI, 'utf-8'));
const ids = new Set(gespeichert.map((e) => e.id));
pruef(warte.filter((e) => e !== riese).every((e) => ids.has(e.id)), `alle ${ANZAHL} Einträge sind angekommen (${gespeichert.length} gespeichert)`);
pruef(!ids.has(riese.id), 'der übergroße Eintrag wurde abgelehnt');
const rest = await p.evaluate(() => JSON.parse(localStorage.getItem('stb-warteschlange') ?? '[]'));
const park = await p.evaluate(() => JSON.parse(localStorage.getItem('stb-nicht-uebertragbar') ?? '[]'));
pruef(rest.length === 0, `Warteschlange danach leer (${rest.length} übrig)`);
pruef(park.length === 1 && park[0].eintrag.id === riese.id, `nur der abgelehnte Eintrag ist geparkt (${park.length})`);
pruef(posts.length > 0 && Math.max(...posts) <= 200, `${posts.length} Sendungen, höchstens ${Math.max(...posts)} Einträge je Sendung`);
pruef(!js.length, 'keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));

// Zweiter Durchgang: nach Neuladen wird nichts mehr geschickt (der geparkte Eintrag wartet auf „Erneut versuchen“)
posts.length = 0;
await p.reload(); await p.waitForTimeout(2000);
pruef(posts.length === 0, `nach Neuladen keine Sendung (${posts.join(',')})`);
pruef(JSON.parse(fs.readFileSync(DATEI, 'utf-8')).length === gespeichert.length, 'nichts doppelt gespeichert');

await b.close(); server.kill();
fs.rmSync(DATEI, { force: true });
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
