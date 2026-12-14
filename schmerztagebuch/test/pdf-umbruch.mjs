// pdf-umbruch.mjs – Seitenumbruch im PDF-Bauer (14.12.2026): Überschrift nie allein unten, keine leere Seite, kein Endlos-Umbruch.
// Bündelt test/pdf-umbruch-eintrag.ts mit rolldown und führt es in Node aus (ohne Browser, ohne Server).
//   node pdf-umbruch.mjs   (aus dem Ordner test/)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const aus = path.resolve('rundum/pdf-umbruch');
fs.mkdirSync(aus, { recursive: true });
execFileSync(process.execPath, ['../node_modules/rolldown/bin/cli.mjs', 'pdf-umbruch-eintrag.ts', '--platform', 'node', '--format', 'esm',
  '-d', aus, '--entry-file-names', 'pdf-umbruch.mjs'], { stdio: 'pipe' });
const ergebnisse = JSON.parse(execFileSync(process.execPath, [path.join(aus, 'pdf-umbruch.mjs')],
  { encoding: 'utf-8' }));

let fehler = 0;
for (const { ok, text } of ergebnisse) { console.log((ok ? 'OK     ' : 'FEHLER ') + text); if (!ok) fehler++; }
console.log(fehler ? `${fehler} FEHLER` : `ALLE PRÜFUNGEN BESTANDEN (${ergebnisse.length})`);
process.exit(fehler ? 1 : 0);
