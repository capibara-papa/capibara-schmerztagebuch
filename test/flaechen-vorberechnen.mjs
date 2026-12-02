// flaechen-vorberechnen.mjs – rechnet die Flächen „aus einem Guss“ aller Außenansichten voraus (Gate 2, 02.12.2026).
//   node flaechen-vorberechnen.mjs          → schreibt src/lib/design/flaechen-daten.json (nach Zeichnungsänderungen!)
//   node flaechen-vorberechnen.mjs pruefen  → prüft nur: sind die Daten vollständig und passen sie zur Zeichnung?
// Läuft in Edge (Playwright), weil die Messung SVG-Funktionen des Browsers braucht.
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const modus = process.argv[2] ?? 'schreiben';
const tmp = path.resolve('rundum/flaechen');
fs.mkdirSync(tmp, { recursive: true });
execFileSync(process.execPath, ['../node_modules/rolldown/bin/cli.mjs', 'flaechen-eintrag.ts', '--platform', 'browser', '--format', 'iife',
  '-d', tmp, '--entry-file-names', 'flaechen.js'], { stdio: 'pipe' });
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage();
await p.setContent('<!doctype html><html><body></body></html>');
await p.addScriptTag({ content: fs.readFileSync(path.join(tmp, 'flaechen.js'), 'utf-8') });
const start = Date.now();
const { aus, fehler } = await p.evaluate(() => window.rechnen());
await b.close();
const ziel = '../src/lib/design/flaechen-daten.json';
const anzahl = Object.keys(aus).length;
if (modus === 'pruefen') {
  const alt = JSON.parse(fs.readFileSync(ziel, 'utf-8'));
  const veraltet = Object.keys(aus).filter((k) => alt[k]?.pruef !== aus[k].pruef);
  console.log(veraltet.length ? `FEHLER veraltet/fehlend: ${veraltet.join(', ')} – bitte „node flaechen-vorberechnen.mjs“` : `OK alle ${anzahl} Ansichten vorberechnet und aktuell`);
  process.exit(veraltet.length || fehler.length ? 1 : 0);
}
fs.writeFileSync(ziel, JSON.stringify(aus));
console.log(`${anzahl} Ansichten vorberechnet in ${((Date.now() - start) / 1000).toFixed(1)} s, ${(fs.statSync(ziel).size / 1024).toFixed(0)} KB`);
if (fehler.length) { console.log('FEHLER bei: ' + fehler.join(' | ')); process.exit(1); }
