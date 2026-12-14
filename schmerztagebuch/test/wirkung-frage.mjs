// wirkung-frage.mjs – Test zu Paket D (14.12.2026, nur erfundene Daten):
//  • Medikament vor 90 min, danach kein Schmerzwert → Karte „Wie ist der Schmerz jetzt?“ auf der Startseite
//  • ✕ blendet aus, auch nach dem Neuladen weg; im Gerät steht nur die Einnahmezeit
//  • Schmerzwert nach der Einnahme → keine Karte
//  • „Jetzt eintragen“: Beschwerde vorhanden → ihr Verlauf; Beschwerde fehlt / unbekannt → Doku-Startseite
//  • Hauptknopf „Zur Doku“ 56 px hoch, keine Konsolenfehler
// Aufruf (im Ordner test): node wirkung-frage.mjs [<dist-ordner>]   – Standard ../dist
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';

// Alle Testdaten in einem eigenen Temp-Ordner (nichts im Repo, unabhängig von anderen Testdateien)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wirkung-frage-'));
const PORT = 5252, URL = `http://127.0.0.1:${PORT}/`, DIST = process.argv[2] || '../dist', DATEI = path.join(tmp, 'daten.json');
const MIN = 60_000, jetzt = Date.now();
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
// Grunddaten (Einstellungen + Anamnese) selbst erzeugen: erfundene Vorgeschichte, davon nur diese beiden Arten
const VORGESCHICHTE = path.join(tmp, 'vorgeschichte.json');
execFileSync('python', ['vorgeschichte.py', VORGESCHICHTE, '2026-11-17']);
const basis = JSON.parse(fs.readFileSync(VORGESCHICHTE, 'utf-8')).filter((e) => e.art === 'einstellungen' || e.art === 'anamnese');
// Bausteine: Beschwerde, Schmerzwert, Medikament (Zeiten relativ zu jetzt, in Minuten)
const B = (id, name) => ({ id, art: 'beschwerde', ereignis: iso(jetzt - 3 * 86_400_000), eingabe: iso(jetzt - 3 * 86_400_000), inhalt: { bezeichnung: name, stelle: name, seite: 'mittig' } });
const S = (id, b, name, vorMin, staerke) => ({ id, art: 'schmerz', ereignis: iso(jetzt - vorMin * MIN), eingabe: iso(jetzt - vorMin * MIN), inhalt: { beschwerde: b, stelle: name, genauer: [], staerke } });
const M = (id, name, vorMin) => ({ id, art: 'medikament', ereignis: iso(jetzt - vorMin * MIN), eingabe: iso(jetzt - vorMin * MIN), inhalt: { name } });

let fehler = 0; const pruef = (b, t) => { console.log((b ? 'OK     ' : 'FEHLER ') + t); if (!b) fehler++; };
const js = [];
const b = await chromium.launch({ channel: 'msedge' });

// Einen Fall durchspielen: Daten schreiben, eigene Attrappe starten, frische Seite (leerer Gerätespeicher)
async function fall(daten, ablauf) {
  fs.writeFileSync(DATEI, JSON.stringify([...basis, ...daten]));
  const server = spawn(process.execPath, ['attrappe.mjs', DIST, DATEI, String(PORT)], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => js.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') js.push(m.text()); });
  try {
    await p.goto(URL); await p.locator('nav.nav').waitFor(); await p.waitForTimeout(500);
    await ablauf(p);
  } finally { await ctx.close(); server.kill(); await new Promise((r) => setTimeout(r, 300)); }
}
const karte = (p) => p.locator('section.wirkung');
const ibu = M('m1', 'Ibuprofen 400', 90);
const vorher = S('s0', 'b-knie', 'Rechtes Knie', 180, 7);   // Wert 1,5 h vor der Einnahme → Beschwerde bekannt

// 1) Karte sichtbar, Hauptknopf 56 px, ✕ → weg und nach Neuladen weiterhin weg
await fall([B('b-knie', 'Rechtes Knie'), vorher, ibu], async (p) => {
  pruef(await karte(p).isVisible(), 'Karte „Wie ist der Schmerz jetzt?“ sichtbar (Medikament vor 90 min, kein Wert danach)');
  const satz = await karte(p).innerText();
  pruef(/Du hast um \d\d:\d\d Ibuprofen 400 eingetragen\./.test(satz), 'Satz mit Uhrzeit und Name');
  const h = await p.getByRole('button', { name: /Zur Doku/ }).evaluate((e) => e.getBoundingClientRect().height);
  pruef(Math.round(h) === 56, `Hauptknopf „Zur Doku“ 56 px hoch (${h})`);
  await karte(p).getByRole('button', { name: 'Frage ausblenden' }).click(); await p.waitForTimeout(300);
  pruef(await karte(p).count() === 0, '✕ blendet die Karte aus');
  const gemerkt = await p.evaluate(() => localStorage.getItem('stb-wirkung-weg'));
  pruef(gemerkt === ibu.ereignis, `im Gerät nur die Einnahmezeit gemerkt (${gemerkt})`);
  await p.reload(); await p.locator('nav.nav').waitFor(); await p.waitForTimeout(500);
  pruef(await karte(p).count() === 0, 'nach dem Neuladen weiterhin weg');
});

// 2) Schmerzwert nach der Einnahme → keine Karte
await fall([B('b-knie', 'Rechtes Knie'), vorher, ibu, S('s1', 'b-knie', 'Rechtes Knie', 30, 4)], async (p) => {
  pruef(await karte(p).count() === 0, 'mit Schmerzwert nach der Einnahme: keine Karte');
});

// 3) Beschwerde vorhanden → „Jetzt eintragen“ führt in ihren Verlauf (vorgewählt)
await fall([B('b-knie', 'Rechtes Knie'), vorher, ibu], async (p) => {
  await karte(p).getByRole('button', { name: 'Jetzt eintragen' }).click(); await p.waitForTimeout(500);
  pruef(await p.getByRole('heading', { name: 'Bekannter Schmerz' }).isVisible(), 'Beschwerde vorhanden: Verlauf geöffnet');
  pruef(await p.locator('ul.vorige.bekannt button[aria-pressed="true"]', { hasText: 'Rechtes Knie' }).count() === 1, '„Rechtes Knie“ ist vorgewählt');
});

// 4) Beschwerde gelöscht/unbekannt → Doku-Startseite (darf nicht still nichts tun)
await fall([S('s0', 'b-geloescht', 'Rechtes Knie', 180, 7), ibu], async (p) => {
  pruef(await karte(p).isVisible(), 'Karte auch bei unbekannter Beschwerde sichtbar');
  await karte(p).getByRole('button', { name: 'Jetzt eintragen' }).click(); await p.waitForTimeout(500);
  pruef(await p.getByRole('heading', { name: 'Was tut weh?' }).isVisible(), 'Beschwerde unbekannt: Doku-Startseite');
});

// 5) Ohne Wert davor (keine Beschwerde) → Doku-Startseite
await fall([ibu], async (p) => {
  await karte(p).getByRole('button', { name: 'Jetzt eintragen' }).click(); await p.waitForTimeout(500);
  pruef(await p.getByRole('heading', { name: 'Was tut weh?' }).isVisible(), 'ohne Beschwerde: Doku-Startseite');
});

pruef(!js.length, 'keine Konsolen- oder Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));
await b.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
process.exit(fehler ? 1 : 0);
