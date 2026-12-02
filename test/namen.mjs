// namen.mjs – Sicherungsnetz für den Umbau der Körperfigur (Etappe E0, 02.12.2026).
//
// Die wählbaren Stellen-Namen müssen beim Umbau GLEICH bleiben – sonst passen alte Einträge, Suche, Verlauf und
// Report nicht mehr. Dieser Test bündelt die Körper-Daten (test/namen-eintrag.ts), geht die Wege durch und
// vergleicht mit dem festgehaltenen Stand test/namen-vorher.json.
//   node namen.mjs            → vergleichen: alle Namen bis Ebene 4 und alle Stellen je Ansicht unverändert,
//                               jede früher erreichbare Ansicht ist bis Ebene 4 erreichbar
//   node namen.mjs ebenen     → zusätzlich: höchstens 4 Ebenen, keine Kreise (Ziel der Etappe E2)
//   node namen.mjs festhalten → aktuellen Stand als Vorher-Stand speichern (nur bewusst!)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const modus = process.argv[2] ?? 'vergleichen';
const aus = path.resolve('rundum/namen');
fs.mkdirSync(aus, { recursive: true });
execFileSync(process.execPath, ['../node_modules/rolldown/bin/cli.mjs', 'namen-eintrag.ts', '--platform', 'node', '--format', 'esm',
  '-d', aus, '--entry-file-names', 'namen.mjs'], { stdio: 'pipe' });
// „ebenen“: so zählen, wie die App jetzt navigiert (Grenze 4, Kreise gesperrt, Feinwahl als Knöpfe)
const stand = JSON.parse(execFileSync(process.execPath, [path.join(aus, 'namen.mjs'), ...(modus === 'ebenen' ? ['regeln'] : [])],
  { encoding: 'utf-8', maxBuffer: 1 << 28 }));

if (modus === 'festhalten') {
  fs.writeFileSync('namen-vorher.json', JSON.stringify(stand, null, 1));
  console.log(`festgehalten: ${stand.namen.length} Namen bis Ebene 4, ${Object.keys(stand.zonen).length} Ansichten, `
    + `erreichbar ${stand.alle.length} (bis Ebene 4: ${stand.bis4.length}), Tiefe ${JSON.stringify(stand.tiefe)}, Kreise ${stand.kreise}`);
  process.exit(0);
}

let fehler = 0; const pruef = (b, t) => { console.log((b ? 'OK     ' : 'FEHLER ') + t); if (!b) fehler++; };
const vorher = JSON.parse(fs.readFileSync('namen-vorher.json', 'utf-8'));
const unterschied = (a, b) => a.filter((x) => !new Set(b).has(x));
const kurz = (l) => l.slice(0, 6).join(' | ') + (l.length > 6 ? ` … (+${l.length - 6})` : '');

const fehlt = unterschied(vorher.namen, stand.namen), dazu = unterschied(stand.namen, vorher.namen);
pruef(!fehlt.length, `kein Stellen-Name bis Ebene 4 verloren (${stand.namen.length})` + (fehlt.length ? ': ' + kurz(fehlt) : ''));
pruef(!dazu.length, 'keine unerwarteten neuen Namen' + (dazu.length ? ': ' + kurz(dazu) : ''));
const geaendert = Object.keys(vorher.zonen).filter((id) => JSON.stringify(vorher.zonen[id]) !== JSON.stringify(stand.zonen[id] ?? null));
pruef(!geaendert.length, `alle Stellen je Ansicht unverändert (${Object.keys(stand.zonen).length} Ansichten)` + (geaendert.length ? ': ' + geaendert.join(', ') : ''));
const unerreichbar = unterschied(vorher.alle, stand.bis4);
if (modus === 'ebenen') {
  pruef(!unerreichbar.length, 'jede früher erreichbare Ansicht ist bis Ebene 4 erreichbar' + (unerreichbar.length ? ': ' + unerreichbar.join(', ') : ''));
  const max = Math.max(...Object.values(stand.tiefe));
  pruef(max <= 4, `höchstens 4 Ebenen (tiefste: ${max} – ${JSON.stringify(stand.tiefe)})`);
  pruef(stand.kreise === 0, `kein Kreis wird betreten (gesperrte Kreisstellen: ${stand.kreise} – zählt nur, wenn die App sie zuließe)`);
} else if (unerreichbar.length) {
  console.log(`HINWEIS nur tiefer als Ebene 4 erreichbar: ${unerreichbar.join(', ')}`);
}
console.log(fehler ? `${fehler} FEHLER` : 'ALLE PRÜFUNGEN BESTANDEN');
process.exit(fehler ? 1 : 0);
