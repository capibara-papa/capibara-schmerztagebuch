// ebenen.ts – Wie tief darf man in die Körperfigur hineintippen? (Etappe E2, Wunsch 01.12.2026: „eine tiefe Ebene weniger“)
//
// Ebenen: 1 = ganzer Körper › 2 = Region (z. B. Rechte Schulter) › 3 = Struktur (Schulter von vorn, Knochen/Sehnen)
//         › 4 = genaue Stelle. Tiefer geht es nicht mehr (vorher bis zu 6, bei der Schulter sogar im Kreis).
// Feinwahl: Die allgemeinen Ansichten „Abschnitte einer Sehne“, „Abschnitte eines Bandes“ und „Wirbelsegment“
// sind keine eigene Ebene mehr – ihre Stellen erscheinen als Knöpfe unter dem Bild. Die gespeicherten Namen bleiben
// genau gleich („Rechte Schulter: … – Supraspinatussehne – Sehnenmitte“).
// Genutzt von Koerpergrafik.svelte, Ansicht.svelte, suche.ts und dem Test test/namen.mjs.

/** Ansichten, deren Stellen als Knöpfe unter dem Bild angeboten werden (statt einer weiteren Ebene) */
export const FEINWAHL = ['sehne_abschnitte', 'band_abschnitte', 'wirbel_segment'];

/** Höchstens so viele Detailansichten übereinander (Ebene 2 bis 4) */
export const MAX_ANSICHTEN = 3;

export const istFeinwahl = (ziel?: string): boolean => !!ziel && FEINWAHL.includes(ziel);

/**
 * Darf aus der aktuell geöffneten Ansicht noch eine Ebene tiefer gegangen werden?
 * @param offen Kennungen der geöffneten Ansichten (ohne Feinwahl), oberste zuletzt
 * @param ziel  Kennung der Ansicht, die geöffnet würde
 */
export function darfTiefer(offen: string[], ziel?: string): boolean {
  if (!ziel || istFeinwahl(ziel)) return false;   // Feinwahl → Knöpfe statt Ebene
  if (offen.includes(ziel)) return false;          // kein Kreis (z. B. Rotatorenmanschette ↔ Oberarmkopf)
  return offen.length < MAX_ANSICHTEN;
}
