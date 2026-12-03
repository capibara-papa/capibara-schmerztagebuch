// flaechen-eintrag.ts – wird von test/flaechen-vorberechnen.mjs als Skript gebündelt und im Browser ausgeführt.
// Rechnet alle Außenansichten fein voraus (je Figur, wo es figur-abhängige Stellen gibt).
import { ANSICHTEN } from '../src/lib/design/anatomie';
import { messen, FEIN, istGuss, zeichnungsPruefwert } from '../src/lib/design/flaechen-messen';
import { vorratSchluessel } from '../src/lib/design/flaechen-vorrat';

(window as unknown as { rechnen: () => unknown }).rechnen = () => {
  const aus: Record<string, { pruef: string; formen: Record<string, string> }> = {};
  const fehler: string[] = [];
  for (const [id, a] of Object.entries(ANSICHTEN)) {
    if (!istGuss(a)) continue;
    const figuren = a.zonen.some((z) => z.nur) ? ['frau', 'mann', 'divers'] : ['frau'];
    for (const figur of figuren) {
      const zonen = a.zonen.filter((z) => !z.nur || z.nur.includes(figur as 'frau'));
      const formen = messen(a, zonen, FEIN);
      // Stellen ohne Fläche (z. B. außerhalb des Umrisses) bleiben in der App als „Insel“ mit ihrer Form obenauf
      if (!formen) fehler.push(`${id}/${figur}: Messung gescheitert`);
      if (formen) aus[vorratSchluessel(id, a, figur)] = { pruef: zeichnungsPruefwert(a, zonen), formen };
    }
  }
  return { aus, fehler };
};
