// auswertung.mjs – Tests für die Auswertungs-Bausteine (Wirkung, Muster, Monatskalender, Zeitraum), ohne Browser.
// Bündelt test/auswertung-eintrag.ts mit rolldown und führt es in Node aus – immer in Zeitzone Europe/Berlin,
// damit Mitternacht und Sommerzeit-Wechsel (29.03.2026 / 25.10.2026) echt geprüft werden.
//   node auswertung.mjs   (aus dem Ordner test/)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const aus = path.resolve('rundum/auswertung');
fs.mkdirSync(aus, { recursive: true });
execFileSync(process.execPath, ['../node_modules/rolldown/bin/cli.mjs', 'auswertung-eintrag.ts', '--platform', 'node', '--format', 'esm',
  '-d', aus, '--entry-file-names', 'auswertung.mjs'], { stdio: 'pipe' });
const ergebnisse = JSON.parse(execFileSync(process.execPath, [path.join(aus, 'auswertung.mjs')],
  { encoding: 'utf-8', env: { ...process.env, TZ: 'Europe/Berlin' } }));

let fehler = 0;
for (const { ok, text } of ergebnisse) { console.log((ok ? 'OK     ' : 'FEHLER ') + text); if (!ok) fehler++; }
console.log(fehler ? `${fehler} FEHLER` : `ALLE PRÜFUNGEN BESTANDEN (${ergebnisse.length})`);
process.exit(fehler ? 1 : 0);
