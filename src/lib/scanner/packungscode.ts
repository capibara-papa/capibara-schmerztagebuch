// packungscode.ts – liest PZN, Charge und Verfallsdatum aus dem Code einer deutschen Medikamentenpackung.
//
// Drei Formate kommen vor:
//  1) securPharm-DataMatrix im IFA-Format (ASC MH10.8.2):  [)>␞06␝9N11<PZN8><2 Prüfz.>␝1T<Charge>␝D<JJMMTT>␝S<Seriennr.>␞␄
//     „9N“ = PPN (Pharmacy Product Number) = „11“ + PZN + 2 Prüfziffern
//  2) securPharm-DataMatrix im GS1-Format:  01<GTIN-14>17<JJMMTT>10<Charge>␝21<Seriennr.>
//     Deutsche Packungen haben eine NTIN: GTIN = 04150 + PZN8 + Prüfziffer
//  3) Alter Strichcode (Code 39) mit der PZN: „-04100218“ bzw. 7-stellig „-1234567“ (alte PZN7)
// ␝ = Gruppentrenner (GS, 0x1D), ␞ = Satztrenner (RS, 0x1E), ␄ = Ende (EOT, 0x04).
// Nur die PZN wird für den Namen gebraucht; Charge und Verfall werden zum Eintrag gespeichert.

export interface Packungscode {
  pzn: string;             // immer achtstellig
  charge?: string;
  verfall?: string;        // „MM/JJJJ“ (bei Tag 00 = Monatsende)
  verfallIso?: string;     // letzter Gültigkeitstag „JJJJ-MM-TT“ (zum Vergleichen)
  seriennummer?: string;
  format: 'ifa' | 'gs1' | 'strichcode';
}

/** Prüfziffer einer achtstelligen PZN (Gewichte 1…7, Summe mod 11; Rest 10 = ungültig) */
export function pznGueltig(p: string): boolean {
  if (!/^\d{8}$/.test(p)) return false;
  let summe = 0;
  for (let i = 0; i < 7; i++) summe += Number(p[i]) * (i + 1);
  const pz = summe % 11;
  return pz !== 10 && pz === Number(p[7]);
}

/** „JJMMTT“ → Anzeige und letzter Gültigkeitstag (TT = 00 bedeutet: bis Monatsende) */
function verfallAus(jjmmtt: string): { verfall: string; verfallIso: string } | null {
  const m = /^(\d{2})(\d{2})(\d{2})$/.exec(jjmmtt);
  if (!m) return null;
  const jahr = 2000 + Number(m[1]), monat = Number(m[2]);
  if (monat < 1 || monat > 12) return null;
  const letzter = new Date(jahr, monat, 0).getDate();
  const tag = Number(m[3]) === 0 ? letzter : Math.min(Number(m[3]), letzter);
  const mm = String(monat).padStart(2, '0');
  return { verfall: `${mm}/${jahr}`, verfallIso: `${jahr}-${mm}-${String(tag).padStart(2, '0')}` };
}

/** Feste Längen der GS1-Datenbezeichner, die auf Arzneimittelpackungen vorkommen */
const GS1_FEST: Record<string, number> = { '01': 14, '17': 6, '11': 6, '15': 6 };

/** Liest den Text eines gescannten Codes; liefert null, wenn keine gültige PZN darin steckt. */
export function packungscodeLesen(roh: string): Packungscode | null {
  // Kennungen mancher Scanner („]d2“) und ein führendes Trennzeichen (FNC1 → GS bei GS1-Codes) entfernen
  const text = roh.replace(/^(\]d2|\]C1|\]Q3)/, '').replace(/^\x1d+/, '');

  // 1) IFA-Format: Felder durch GS/RS getrennt, PPN beginnt mit „9N“
  if (text.includes('9N')) {
    const felder = text.split(/[\x1d\x1e\x04]/).map((f) => f.trim()).filter(Boolean);
    const ppn = felder.find((f) => f.startsWith('9N'))?.slice(2) ?? '';
    const pzn = /^11(\d{8})\d{2}$/.exec(ppn)?.[1];
    if (pzn && pznGueltig(pzn)) {
      const charge = felder.find((f) => f.startsWith('1T'))?.slice(2);
      const v = felder.find((f) => /^D\d{6}$/.test(f));
      const sn = felder.find((f) => /^S\S/.test(f))?.slice(1); // Seriennummer („S…“)
      return { pzn, charge, seriennummer: sn, ...(v ? verfallAus(v.slice(1)) ?? {} : {}), format: 'ifa' };
    }
  }

  // 2) GS1-Format: Datenbezeichner nacheinander, variable Felder enden am GS-Zeichen
  if (/^01\d{14}/.test(text)) {
    const werte: Record<string, string> = {};
    let rest = text;
    for (let schutz = 0; rest.length && schutz < 12; schutz++) {
      rest = rest.replace(/^\x1d+/, '');
      const ai = ['01', '17', '11', '15', '10', '21', '710', '711', '712', '714'].find((a) => rest.startsWith(a));
      if (!ai) break;
      rest = rest.slice(ai.length);
      if (GS1_FEST[ai]) { werte[ai] = rest.slice(0, GS1_FEST[ai]); rest = rest.slice(GS1_FEST[ai]); }
      else { const ende = rest.indexOf('\x1d'); werte[ai] = ende < 0 ? rest : rest.slice(0, ende); rest = ende < 0 ? '' : rest.slice(ende); }
    }
    // PZN aus der NTIN (04150 + PZN8 + Prüfziffer) – oder aus dem Feld 710 (nationale Nummer Deutschland)
    const gtin = werte['01'] ?? '';
    const ausNtin = gtin.startsWith('04150') ? gtin.slice(5, 13) : '';
    const aus710 = /^(?:-)?(\d{8})$/.exec(werte['710'] ?? '')?.[1] ?? '';
    const pzn = [ausNtin, aus710].find((p) => pznGueltig(p));
    if (pzn) {
      return { pzn, charge: werte['10'], seriennummer: werte['21'], ...(werte['17'] ? verfallAus(werte['17']) ?? {} : {}), format: 'gs1' };
    }
  }

  // 3) Alter Strichcode: nur Ziffern (ggf. mit „-“ oder „PZN“ davor), 8-stellig oder alte 7-stellige PZN
  const ziffern = /^(?:PZN)?\s*-?\s*(\d{7,8})$/i.exec(text.trim())?.[1];
  if (ziffern) {
    const pzn = ziffern.length === 7 ? '0' + ziffern : ziffern; // PZN7 → PZN8 (gleiche Prüfziffer)
    if (pznGueltig(pzn)) return { pzn, format: 'strichcode' };
  }
  return null;
}

/** Ist das Verfallsdatum überschritten? */
export function abgelaufen(c: { verfallIso?: string }, heute = new Date()): boolean {
  if (!c.verfallIso) return false;
  return c.verfallIso < heute.toISOString().slice(0, 10);
}
