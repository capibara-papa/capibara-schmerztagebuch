// haeufig.ts – Namen nach Häufigkeit sortieren (für die Schnellknöpfe, z. B. Medikamente).
// Groß/klein zählt zusammen; angezeigt wird die zuletzt benutzte Schreibweise.

export interface Haeufig { name: string; anzahl: number; zuletzt: string }

/** Häufigste zuerst; bei Gleichstand das zuletzt benutzte zuerst */
export function haeufigkeitNach(liste: { name: string; zeit: string }[]): Haeufig[] {
  const je = new Map<string, Haeufig>();
  for (const { name, zeit } of liste) {
    const n = name.trim();
    if (!n) continue;
    const k = n.toLowerCase();
    const alt = je.get(k);
    if (!alt) je.set(k, { name: n, anzahl: 1, zuletzt: zeit });
    else {
      alt.anzahl++;
      if (zeit >= alt.zuletzt) { alt.zuletzt = zeit; alt.name = n; }
    }
  }
  return [...je.values()].sort((a, b) => b.anzahl - a.anzahl || b.zuletzt.localeCompare(a.zuletzt));
}
