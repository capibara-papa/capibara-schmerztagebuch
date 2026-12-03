// ruhend.mjs – Test zu den Wünschen vom 23.11.2026 (nur erfundene Daten):
//  • Beschwerde ohne Wert seit über 5 Tagen: nicht in „Alter Schmerz“ (Doku) und nicht im Verlauf –
//    aber unter „Länger als 5 Tage ohne Eintrag“ antippbar, im Verlauf per Knopf zeigbar, im Report weiter enthalten.
//  • Skala im Verlauf: schlechter Wert (10) steht OBEN, guter Wert (1) unten.
//  • Mein Bereich: ein Feld „Ich & Einstellungen“ mit Meine Person, Konto, Aussehen & Bedienung, Zurücksetzen.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { spawn } from 'node:child_process';

const PORT = 5188, URL = `http://127.0.0.1:${PORT}/`;
const tag = 86_400_000, jetzt = Date.now();
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const basis = JSON.parse(fs.readFileSync('herz.json', 'utf-8')).filter((e) => e.art === 'einstellungen' || e.art === 'anamnese');
const B = (id, name, vor) => ({ id, art: 'beschwerde', ereignis: iso(jetzt - vor * tag), eingabe: iso(jetzt - vor * tag), inhalt: { bezeichnung: name, stelle: name, seite: 'mittig' } });
const S = (id, b, name, vor, staerke) => ({ id, art: 'schmerz', ereignis: iso(jetzt - vor * tag), eingabe: iso(jetzt - vor * tag), inhalt: { beschwerde: b, stelle: name, genauer: [], staerke } });
const daten = [...basis,
  B('b-aktiv', 'Rechtes Knie', 10), S('s1', 'b-aktiv', 'Rechtes Knie', 3, 2), S('s2', 'b-aktiv', 'Rechtes Knie', 1, 9),
  B('b-ruht', 'Unterer Rücken', 20), S('s3', 'b-ruht', 'Unterer Rücken', 7, 6)];
fs.writeFileSync('rundum/ruhend.json', JSON.stringify(daten));
const server = spawn(process.execPath, ['attrappe.mjs', '../dist', 'rundum/ruhend.json', String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));

let fehler = 0; const pruef = (b, t) => { console.log((b ? 'OK     ' : 'FEHLER ') + t); if (!b) fehler++; };
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const js = []; p.on('pageerror', (e) => js.push(e.message));
await p.goto(URL); await p.locator('nav.nav').waitFor();
const nav = async (n) => { await p.locator('nav.nav button', { hasText: n }).click(); await p.waitForTimeout(400); };

// Doku → Alter Schmerz
await nav('Doku');
pruef((await p.locator('body').innerText()).includes('(1 + 1 ruhend)'), 'Knopf „Alter Schmerz“ zählt 1 aktive + 1 ruhende');
await p.getByRole('button', { name: /Alter Schmerz/ }).click(); await p.waitForTimeout(400);
const liste = p.locator('ul.vorige.bekannt:not(.ruhend)');
pruef(await liste.getByText('Rechtes Knie').count() === 1, 'aktive Beschwerde steht in der Liste');
pruef(await liste.getByText('Unterer Rücken').count() === 0, 'ruhende Beschwerde steht NICHT in der Liste');
await p.getByRole('button', { name: /Länger als 5 Tage ohne Eintrag \(1\)/ }).click(); await p.waitForTimeout(300);
pruef(await p.locator('ul.ruhend').getByText('Unterer Rücken').count() === 1, '„Länger als 5 Tage ohne Eintrag“ zeigt sie, antippbar');

// Verlauf
await nav('Verlauf');
const titel = async () => (await p.locator('figure.diagramm figcaption').allInnerTexts()).join(' | ');
pruef(!(await titel()).includes('Unterer Rücken') && (await titel()).includes('Rechtes Knie'), 'Verlauf: nur die aktive Beschwerde');
await p.getByRole('button', { name: /1 ruhende Beschwerde zeigen/ }).click(); await p.waitForTimeout(300);
pruef((await titel()).includes('Unterer Rücken'), 'Verlauf: per Knopf auch die ruhende zeigbar');
// Skala: Wert 9 (schlecht) muss höher liegen (kleineres y) als Wert 2 (gut)
const knie = p.locator('figure.diagramm', { hasText: 'Rechtes Knie' });
const ys = await knie.locator('circle.punkt').evaluateAll((k) => k.map((c) => Number(c.getAttribute('cy'))));
pruef(ys.length === 2 && ys[1] < ys[0], `Skala: schlechter Wert oben (y gut=${ys[0]?.toFixed(0)}, y schlecht=${ys[1]?.toFixed(0)})`);
const achse = await knie.locator('text.achse').evaluateAll((t) => t.filter((x) => /^(1|10)$/.test(x.textContent)).map((x) => [x.textContent, Number(x.getAttribute('y'))]));
const y1 = achse.find((a) => a[0] === '1')?.[1], y10 = achse.find((a) => a[0] === '10')?.[1];
pruef(y10 < y1, 'Achse: 10 oben, 1 unten');
await knie.screenshot({ path: 'rundum/ruhend-skala.png' });

// Report enthält die ruhende Beschwerde weiterhin
await nav('Report'); await p.waitForTimeout(600);
pruef((await p.locator('.bericht').innerText()).includes('Unterer Rücken'), 'Report: ruhende Beschwerde weiter enthalten');

// Mein Bereich: ein Feld mit vier Teilen
await nav('Mein Bereich');
const themen = await p.locator('details.gruppe > summary').allInnerTexts();
pruef(!themen.some((t) => /Konto|Meine Person|Aussehen|Bedienung|Zurücksetzen/.test(t)), 'keine eigenen Felder mehr für Konto/Person/Aussehen/Bedienung/Zurücksetzen');
await p.locator('summary', { hasText: 'Ich & Einstellungen' }).click(); await p.waitForTimeout(300);
const teile = (await p.locator('details.teil > summary').allInnerTexts()).map((t) => t.replace(/[▸▾]/g, '').trim());
pruef(['Meine Person', 'Konto', 'Aussehen & Bedienung', 'Zurücksetzen'].every((t) => teile.some((x) => x.includes(t))), 'darin: ' + teile.join(' · '));
await p.locator('summary', { hasText: 'Aussehen & Bedienung' }).click(); await p.waitForTimeout(300);
const inhalt = await p.locator('details.teil[open]').innerText();
pruef(['Farbdesign', 'Figur', 'Diagramm'].every((t) => inhalt.includes(t)), 'Aussehen, Bedienung und Verlauf in einem Teil');
await p.locator('summary', { hasText: 'Zurücksetzen' }).click(); await p.waitForTimeout(300);
pruef(await p.locator('details.teil[open]').count() === 1, 'immer nur ein Teil offen');
pruef(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, 'nichts ragt seitlich heraus');
await p.screenshot({ path: 'rundum/ruhend-meinbereich.png', fullPage: true });

pruef(!js.length, 'keine Skriptfehler' + (js.length ? ': ' + js.join(' | ') : ''));
await b.close(); server.kill();
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
