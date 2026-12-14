// nicht-uebertragbar.mjs – Einträge, die der Heimserver dauerhaft ablehnt (14.12.2026).
// Die Antworten auf POST /api/daten steuert der Test selbst (Playwright fängt die Anfrage ab):
//   (a) „ungültiger Inhalt“ → geparkt, auch nach > 60 s (Uhr vorgespult) nicht erneut gesendet, Hinweis sichtbar
//   (b) „Datenbank nicht erreichbar“ → bleibt in der Warteschlange und wird weiter versucht
//   (c) „Erneut versuchen“ → wieder in der Warteschlange, kommt danach an
//   (d) „Löschen“ nur mit Rückfrage (Abbrechen behält den Eintrag)
//   (e) Paket mit 400 → halbiert, nur der schuldige Eintrag wird geparkt, die anderen kommen an
// Aufruf: node nicht-uebertragbar.mjs [bau-ordner] [port]   (Standard ../dist, Port 5261)
import { chromium } from 'playwright-core';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';

const DIST = process.argv[2] ?? '../dist', PORT = Number(process.argv[3] ?? 5261);
const URL = `http://127.0.0.1:${PORT}/`, DATEI = '_nicht-uebertragbar.json';
const WS = 'stb-warteschlange', PARK = 'stb-nicht-uebertragbar';
execFileSync('python', ['vorgeschichte.py', DATEI, '2026-11-17']);
const server = spawn(process.execPath, ['attrappe.mjs', DIST, DATEI, String(PORT)], { stdio: 'ignore' });
for (let i = 0; ; i++) { try { if ((await fetch(URL + 'api/ich')).ok) break; } catch {} if (i > 50) throw new Error('Server'); await new Promise((r) => setTimeout(r, 200)); }

const b = await chromium.launch({ channel: 'msedge' });
let fehler = 0;
const pruef = (ok, t) => { console.log((ok ? 'OK     ' : 'FEHLER ') + t); if (!ok) fehler++; };
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'de-DE' })).newPage();
const js = []; p.on('pageerror', (e) => js.push(e.message));

// ---------- Server-Antworten steuern ----------
const antwort = new Map();   // Kennung → Antworttext je Eintrag (sonst „gespeichert“)
const schuldig = new Set();  // Kennungen, bei denen das GANZE Paket mit 400 abgelehnt wird
const gesendet = [];         // je Sendung die Liste der Kennungen
await p.route('**/api/daten', async (route) => {
  const r = route.request();
  if (r.method() !== 'POST') return route.fallback();
  const ids = (JSON.parse(r.postData() ?? '{}').eintraege ?? []).map((e) => e.id);
  gesendet.push(ids);
  if (ids.some((id) => schuldig.has(id))) return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ fehler: 'Ungültige Anfrage.' }) });
  const ergebnis = Object.fromEntries(ids.map((id) => [id, antwort.get(id) ?? 'gespeichert']));
  return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ergebnis }) });
});
const wieOft = (id) => gesendet.filter((l) => l.includes(id)).length;
const lies = (k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '[]'), k);
const inWS = async (id) => (await lies(WS)).some((e) => e.id === id);
const inPark = async (id) => (await lies(PARK)).some((g) => g.eintrag.id === id);
const eintrag = (text) => ({ id: crypto.randomUUID(), art: 'notiz', eingabe: '2026-11-18T07:30:00Z', inhalt: { text }, benutzer_id: 'b-test', benutzer: 'test' });
/** Wartende Einträge auf das Gerät legen und die App neu laden */
async function vorlegen(liste) {
  await p.evaluate(([k, l]) => localStorage.setItem(k, JSON.stringify(l)), [WS, liste]);
  await p.reload(); await p.locator('nav.nav').waitFor(); await p.waitForTimeout(800);
}
const hinweis = () => p.locator('p.hinweis', { hasText: 'nicht übertragen werden' });

await p.clock.install({ time: new Date('2026-11-18T08:00:00+01:00') });
await p.goto(URL); await p.locator('nav.nav').waitFor();

// ---------- (a) + (b) ----------
const A = eintrag('kaputt'), B = eintrag('Datenbank kurz weg');
antwort.set(A.id, 'ungültiger Inhalt'); antwort.set(B.id, 'Datenbank nicht erreichbar');
await vorlegen([A, B]);
pruef(await inPark(A.id) && !(await inWS(A.id)), '(a) „ungültiger Inhalt“ → geparkt, nicht mehr in der Warteschlange');
const aVorher = wieOft(A.id), bVorher = wieOft(B.id);
await p.clock.fastForward(65_000); await p.waitForTimeout(500);
await p.clock.fastForward(65_000); await p.waitForTimeout(500);
pruef(wieOft(A.id) === aVorher && aVorher === 1, `(a) nach 130 s nicht erneut gesendet (${wieOft(A.id)}× insgesamt)`);
pruef(await hinweis().isVisible() && (await hinweis().innerText()).includes('1 Eintrag konnte'), '(a) Hinweis „1 Eintrag konnte nicht übertragen werden“ sichtbar');
pruef(await inWS(B.id) && !(await inPark(B.id)), '(b) „Datenbank nicht erreichbar“ → bleibt in der Warteschlange');
pruef(wieOft(B.id) > bVorher, `(b) wird weiter versucht (${bVorher} → ${wieOft(B.id)} Sendungen)`);

// ---------- (c) Erneut versuchen ----------
await hinweis().getByRole('button', { name: 'Ansehen' }).click();
const fenster = p.getByRole('dialog', { name: 'Nicht übertragen' });
await fenster.waitFor();
pruef((await fenster.innerText()).includes('beschädigt') && (await fenster.innerText()).includes('Tagebuch'), '(c) Fenster zeigt Art und Grund verständlich');
antwort.set(A.id, 'Datenbank nicht erreichbar'); // erst noch vorübergehend gestört …
await fenster.getByRole('button', { name: 'Erneut versuchen' }).click(); await p.waitForTimeout(600);
pruef(await inWS(A.id) && !(await inPark(A.id)), '(c) „Erneut versuchen“ → wieder in der Warteschlange');
pruef(!(await fenster.isVisible()) && !(await hinweis().isVisible()), '(c) Fenster und Hinweis verschwinden (nichts mehr geparkt)');
antwort.delete(A.id); antwort.delete(B.id);           // … dann klappt es
await p.clock.fastForward(31_000); await p.waitForTimeout(800);
pruef(!(await inWS(A.id)) && !(await inWS(B.id)), '(c) danach kommen beide an, Warteschlange leer');

// ---------- (e) Paket-400 ----------
const D = Array.from({ length: 5 }, (_, i) => eintrag(`Paket ${i + 1}`));
schuldig.add(D[2].id);
gesendet.length = 0;
await vorlegen(D);
const park = await lies(PARK);
pruef(park.length === 1 && park[0].eintrag.id === D[2].id && park[0].grund === 'Ungültige Anfrage.', `(e) nur der schuldige Eintrag geparkt (${park.length})`);
pruef(!(await lies(WS)).length, '(e) die übrigen vier sind angekommen, Warteschlange leer');
pruef(gesendet.some((l) => l.length === 5) && gesendet.some((l) => l.length === 1 && l[0] === D[2].id), `(e) halbiert bis zum Einzeleintrag (Sendungen: ${gesendet.map((l) => l.length).join(',')})`);

// ---------- (d) Löschen mit Rückfrage ----------
await hinweis().getByRole('button', { name: 'Ansehen' }).click(); await fenster.waitFor();
await fenster.getByRole('button', { name: 'Löschen' }).click();
pruef(await fenster.getByText('Wirklich löschen?').isVisible(), '(d) Rückfrage erscheint');
await fenster.getByRole('button', { name: 'Abbrechen' }).click();
pruef(await inPark(D[2].id), '(d) Abbrechen behält den Eintrag');
await fenster.getByRole('button', { name: 'Löschen' }).click();
await fenster.getByRole('button', { name: 'Ja, löschen' }).click(); await p.waitForTimeout(500);
pruef(!(await inPark(D[2].id)) && !(await hinweis().isVisible()) && !(await fenster.isVisible()), '(d) „Ja, löschen“ entfernt ihn, Hinweis weg');
gesendet.length = 0;
await p.clock.fastForward(65_000); await p.waitForTimeout(500);
pruef(!gesendet.some((l) => l.includes(D[2].id)), '(d) gelöschter Eintrag wird nie wieder gesendet');

pruef(!js.length, 'keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));
await b.close(); server.kill();
fs.rmSync(DATEI, { force: true });
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
process.exit(fehler ? 1 : 0);
