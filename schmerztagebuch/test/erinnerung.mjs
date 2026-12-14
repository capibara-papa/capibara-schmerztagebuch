// erinnerung.mjs – prüft die Kalenderrechnung der Handy-Erinnerung (Paket F5, 14.12.2026).
//
// Bündelt src/lib/allein/erinnerung-termine.ts (rolldown, wie namen.mjs) in einen Temp-Ordner und prüft
// termine(), folgetag() und heuteSchonEingetragen(). Kein Server, kein Port.
//   node test/erinnerung.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Deutsche Zeitzone fest einstellen – sonst wären die Sommerzeit-Fälle vom Rechner abhängig
process.env.TZ = 'Europe/Berlin';

const hier = path.dirname(fileURLToPath(import.meta.url));
const aus = fs.mkdtempSync(path.join(os.tmpdir(), 'erinnerung-'));
execFileSync(process.execPath, [path.join(hier, '../node_modules/rolldown/bin/cli.mjs'),
  path.join(hier, '../src/lib/allein/erinnerung-termine.ts'), '--platform', 'node', '--format', 'esm',
  '-d', aus, '--entry-file-names', 'termine.mjs'], { stdio: 'pipe' });
const { termine, folgetag, heuteSchonEingetragen } = await import(pathToFileURL(path.join(aus, 'termine.mjs')).href);
fs.rmSync(aus, { recursive: true, force: true });

let fehler = 0, anzahl = 0;
const pruef = (b, t) => { anzahl++; console.log((b ? 'OK     ' : 'FEHLER ') + t); if (!b) fehler++; };
// Lokale Darstellung „TT.MM.JJJJ HH:MM“ zum Vergleichen
const zwei = (n) => String(n).padStart(2, '0');
const txt = (d) => `${zwei(d.getDate())}.${zwei(d.getMonth() + 1)}.${d.getFullYear()} ${zwei(d.getHours())}:${zwei(d.getMinutes())}`;
const alleUm = (l, hhmm) => l.every((d) => txt(d).endsWith(' ' + hhmm));

// 1) Normalfall: Uhrzeit kommt noch, nichts eingetragen → heute zuerst, 30 Termine
let l = termine(new Date(2026, 11, 14, 10, 0), '19:00', false);
pruef(l.length === 30, `30 Termine (${l.length})`);
pruef(txt(l[0]) === '14.12.2026 19:00', `heute noch dran (${txt(l[0])})`);
pruef(txt(l[29]) === '12.01.2027 19:00', `letzter Termin nach Jahreswechsel (${txt(l[29])})`);
pruef(l.every((d, i) => i === 0 || d.getDate() !== l[i - 1].getDate()), 'jeden Tag genau ein Termin');

// 2) heute schon eingetragen → heutiger Termin entfällt, Start morgen
l = termine(new Date(2026, 11, 14, 10, 0), '19:00', true);
pruef(txt(l[0]) === '15.12.2026 19:00' && l.length === 30, `heuteSchon: Start morgen (${txt(l[0])})`);

// 3) Uhrzeit vorbei (auch genau jetzt) → Start morgen
l = termine(new Date(2026, 11, 14, 19, 30), '19:00', false);
pruef(txt(l[0]) === '15.12.2026 19:00', `Uhrzeit vorbei: Start morgen (${txt(l[0])})`);
l = termine(new Date(2026, 11, 14, 19, 0), '19:00', false);
pruef(txt(l[0]) === '15.12.2026 19:00', `genau jetzt zählt als vorbei (${txt(l[0])})`);

// 4) Sommerzeit 29.03.2026: Uhrzeit bleibt 19:00, Abstand über die Umstellung nur 23 Stunden
l = termine(new Date(2026, 2, 27, 8, 0), '19:00', false, 5);
pruef(alleUm(l, '19:00'), `Sommerzeit: alle um 19:00 (${l.map(txt).join(', ')})`);
pruef(l[2].getTime() - l[1].getTime() === 23 * 3600e3, '28.→29.03.: 23 Stunden Abstand');
// Frühe Uhrzeit nahe der Umstellung (03:30 gibt es am 29.03. nur in Sommerzeit)
l = termine(new Date(2026, 2, 28, 12, 0), '03:30', false, 3);
pruef(alleUm(l, '03:30'), `Sommerzeit 03:30 (${l.map(txt).join(', ')})`);

// 5) Winterzeit 25.10.2026: Uhrzeit bleibt 19:00, Abstand 25 Stunden
l = termine(new Date(2026, 9, 23, 8, 0), '19:00', false, 5);
pruef(alleUm(l, '19:00'), `Winterzeit: alle um 19:00 (${l.map(txt).join(', ')})`);
pruef(l[2].getTime() - l[1].getTime() === 25 * 3600e3, '24.→25.10.: 25 Stunden Abstand');

// 6) Monatswechsel inkl. Schaltjahr-Februar
l = termine(new Date(2026, 0, 30, 6, 0), '07:15', false, 3);
pruef(l.map(txt).join(',') === '30.01.2026 07:15,31.01.2026 07:15,01.02.2026 07:15', `Monatswechsel (${l.map(txt).join(', ')})`);
l = termine(new Date(2028, 1, 28, 8, 0), '07:15', true, 2);
pruef(l.map(txt).join(',') === '29.02.2028 07:15,01.03.2028 07:15', `Schalttag (${l.map(txt).join(', ')})`);

// 7) Ungültige Eingaben → keine Termine
pruef(termine(new Date(), '25:00', false).length === 0, 'Uhrzeit 25:00 ungültig');
pruef(termine(new Date(), '', false).length === 0, 'leere Uhrzeit ungültig');
pruef(termine(new Date(), '7:5', false).length === 0, 'Uhrzeit ohne zwei Stellen ungültig');
pruef(termine(new Date(), '19:00', false, 0).length === 0, '0 Tage → keine Termine');

// 8) folgetag: Ersatz-Erinnerung einen Kalendertag später, auch über die Umstellung
pruef(txt(folgetag(new Date(2026, 2, 28, 19, 0))) === '29.03.2026 19:00', 'folgetag über Sommerzeit');
pruef(txt(folgetag(new Date(2026, 11, 31, 19, 0))) === '01.01.2027 19:00', 'folgetag über Jahreswechsel');

// 9) heuteSchonEingetragen: wie der Server (art 'tag', Ereigniszeit sonst Eingabe, ab heute 0:00 Ortszeit)
const jetzt = new Date(2026, 11, 14, 10, 0);
const iso = (d) => d.toISOString();
pruef(heuteSchonEingetragen([{ art: 'tag', ereignis: iso(new Date(2026, 11, 14, 0, 30)) }], jetzt), 'Tagesabfrage heute 00:30 zählt');
pruef(!heuteSchonEingetragen([{ art: 'tag', ereignis: iso(new Date(2026, 11, 13, 23, 59)) }], jetzt), 'Tagesabfrage gestern 23:59 zählt nicht');
pruef(!heuteSchonEingetragen([{ art: 'jetzt', ereignis: iso(new Date(2026, 11, 14, 9, 0)) }], jetzt), '„gerade jetzt“-Eintrag zählt nicht');
pruef(heuteSchonEingetragen([{ art: 'tag', eingabe: iso(new Date(2026, 11, 14, 9, 0)) }], jetzt), 'ohne Ereigniszeit zählt die Eingabezeit');
pruef(!heuteSchonEingetragen([{ art: 'tag', ereignis: 'kaputt' }, { art: 'tag' }], jetzt), 'kaputte/fehlende Zeit zählt nicht');
pruef(!heuteSchonEingetragen([], jetzt), 'leere Liste');

console.log(fehler ? `${fehler} von ${anzahl} Prüfungen FEHLGESCHLAGEN` : `Alle ${anzahl} Prüfungen bestanden.`);
process.exit(fehler ? 1 : 0);
