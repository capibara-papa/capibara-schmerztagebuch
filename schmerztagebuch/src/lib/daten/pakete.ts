// pakete.ts – teilt eine lange Liste in Pakete auf, die der Heimserver annimmt.
// Der Server nimmt je Anfrage höchstens 500 Einträge und 2 MB an (server/daten.go, datenbank.go).
// Wir bleiben mit 200 Einträgen und 1 MB deutlich darunter. Reine Logik, kein Netz.

/**
 * Teilt `liste` in aufeinanderfolgende Pakete mit höchstens `maxAnzahl` Einträgen und
 * höchstens `maxBytes` (Summe der JSON-Größen je Eintrag). Reihenfolge bleibt erhalten.
 * Ein einzelner Eintrag, der allein schon zu groß ist, bekommt ein eigenes Paket.
 */
export function inPakete<T>(liste: T[], maxAnzahl = 200, maxBytes = 1_000_000): T[][] {
  const pakete: T[][] = [];
  let aktuell: T[] = [];
  let bytes = 0;
  for (const e of liste) {
    const groesse = groesseVon(e) + 1; // +1 für das Komma zwischen den Einträgen
    if (aktuell.length && (aktuell.length >= maxAnzahl || bytes + groesse > maxBytes)) {
      pakete.push(aktuell);
      aktuell = [];
      bytes = 0;
    }
    aktuell.push(e);
    bytes += groesse;
  }
  if (aktuell.length) pakete.push(aktuell);
  return pakete;
}

/** Größe eines Eintrags in Bytes, wie er verschickt wird (JSON, UTF-8) */
function groesseVon(e: unknown): number {
  return new TextEncoder().encode(JSON.stringify(e) ?? '').length;
}
