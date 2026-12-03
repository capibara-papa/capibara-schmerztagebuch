// namen-eintrag.ts – wird von test/namen.mjs gebündelt (rolldown) und in Node ausgeführt.
// Geht die Wege durch die Körperfigur (Ebene 1 → Region → tiefer …) und sammelt die vollen Stellen-Namen,
// genau so zusammengesetzt wie in Ansicht.svelte (voll): „Vorsatz: Name“ bzw. „Vorsatz – Name“.
//
// Ebenen-Zählung (Plan E2): 1 = Körper, 2 = Region, 3 = Struktur, 4 = genaue Stelle. Feinwahl-Ansichten
// (Sehne, Band, Wirbelsegment) erscheinen als Knöpfe unter dem Bild und zählen NICHT als eigene Ebene.
// Ausgabe:
//   namen     – alle vollen Namen bis einschließlich Ebene 4 (das ist der Maßstab: darf sich nicht ändern)
//   zonen     – je Ansicht die Namen ihrer Stellen (Zeichnung darf sich ändern, die Stellen nicht)
//   alle      – alle Ansichten, die überhaupt erreichbar sind (beliebig tief)
//   bis4      – Ansichten, die bis Ebene 4 erreichbar sind
//   tiefe     – größte Ebene je Region (beliebig tief, Kreise abgeschnitten); kreise – Anzahl Kreisstellen
import { VORN, HINTEN, ansichtZu } from '../src/lib/design/koerper';
import { ANSICHTEN } from '../src/lib/design/anatomie';
import { FEINWAHL, darfTiefer } from '../src/lib/design/ebenen';

const MAX = 4;
// „regeln“: wie die App navigiert (ab E2: Grenze und Kreis-Sperre aus ebenen.ts); „frei“: alter Zustand ohne Grenze
const REGELN = process.argv.includes('regeln');

const namen = new Set<string>(), alle = new Set<string>(), bis4 = new Set<string>();
const tiefe: Record<string, number> = {};
let kreise = 0;

function hinab(id: string, vorsatz: string, pfad: string[], ebene: number, region: string): void {
  const a = ANSICHTEN[id];
  if (!a) return;
  alle.add(id);
  if (ebene <= MAX) bis4.add(id);
  tiefe[region] = Math.max(tiefe[region] ?? 0, ebene);
  for (const z of a.zonen) {
    const name = vorsatz.includes(': ') ? `${vorsatz} – ${z.name}` : `${vorsatz}: ${z.name}`;
    if (ebene <= MAX) namen.add(name + (z.nur ? ` [nur ${z.nur.join('/')}]` : ''));
    if (!z.tiefer || !ANSICHTEN[z.tiefer]) continue;
    const fein = FEINWAHL.includes(z.tiefer);
    if (REGELN) {
      // Feinwahl: Knöpfe in derselben Ebene (nicht weiter hinein); sonst nur, wenn die App es erlaubt
      const offen = pfad.filter((x) => !FEINWAHL.includes(x));
      if (FEINWAHL.includes(id)) continue;
      if (!fein && !darfTiefer(offen, z.tiefer)) continue; // gesperrt: zu tief oder Kreis
    } else if (pfad.includes(z.tiefer)) { kreise++; continue; }
    const naechste = fein ? ebene : ebene + 1;
    if (ebene > MAX + 3) continue; // Sicherung gegen sehr lange Ketten (nur für „alle“/„tiefe“)
    hinab(z.tiefer, name, [...pfad, z.tiefer], naechste, region);
  }
}

for (const zone of [...VORN, ...HINTEN]) {
  namen.add(zone.name);
  const e = ansichtZu(zone);
  if (!e) continue;
  hinab(e.id, e.vorsatz, [e.id], 2, e.id);
}

const zonen: Record<string, string[]> = {};
for (const [id, a] of Object.entries(ANSICHTEN)) zonen[id] = a.zonen.map((z) => z.name + (z.nur ? ` [nur ${z.nur.join('/')}]` : '')).sort();

const sortiert = (s: Set<string>) => [...s].sort((a, b) => a.localeCompare(b, 'de'));
console.log(JSON.stringify({ namen: sortiert(namen), zonen, alle: sortiert(alle), bis4: sortiert(bis4), tiefe, kreise }));
