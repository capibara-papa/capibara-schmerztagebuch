// codes.mjs – erzeugt Test-Codes wie auf echten Medikamentenpackungen (nur für Tests, bwip-js, MIT-Lizenz).
// Ausgabe: test/codes/*.png
import bwipjs from 'bwip-js';
import fs from 'node:fs';

fs.mkdirSync('codes', { recursive: true });

/** PPN = „11“ + PZN + 2 Prüfziffern (ASCII-Werte gewichtet ab 2, Summe mod 97) */
function ppn(pzn) {
  const kern = '11' + pzn;
  let s = 0;
  for (let i = 0; i < kern.length; i++) s += kern.charCodeAt(i) * (i + 2);
  return kern + String(s % 97).padStart(2, '0');
}
/** NTIN (GTIN-14) aus der PZN: 0 + 4150 + PZN + Prüfziffer */
function ntin(pzn) {
  const k = '4150' + pzn;
  let s = 0;
  [...k].reverse().forEach((z, i) => (s += Number(z) * (i % 2 === 0 ? 3 : 1)));
  return '0' + k + ((10 - (s % 10)) % 10);
}

const GS = '^029', RS = '^030', EOT = '^004';
const codes = {
  // securPharm im IFA-Format: Ibuflam akut 400, Charge, verwendbar bis 31.12.2027
  'ifa-ibuflam': { bcid: 'datamatrix', text: `[)>${RS}06${GS}9N${ppn('04100218')}${GS}1TCH4711A${GS}D271231${GS}SSERIE0001${RS}${EOT}`, parse: true },
  // securPharm im GS1-Format: Ibuflam (gleiche PZN, über die NTIN)
  'gs1-ibuflam': { bcid: 'gs1datamatrix', text: `(01)${ntin('04100218')}(17)280630(10)B2(21)SN99` },
  // alter Strichcode: Paracetamol-ratiopharm 500
  'strich-paracetamol': { bcid: 'code39', text: '-01126111', includetext: true },
  // gültige, aber unbekannte PZN
  'strich-unbekannt': { bcid: 'code39', text: '-12345678', includetext: true },
  // abgelaufen (Jan. 2024)
  'ifa-abgelaufen': { bcid: 'datamatrix', text: `[)>${RS}06${GS}9N${ppn('01126111')}${GS}1TALT1${GS}D240100${GS}SX1${RS}${EOT}`, parse: true },
  // kein Medikament
  'kein-medikament': { bcid: 'code39', text: 'HALLO', includetext: true },
};
for (const [name, o] of Object.entries(codes)) {
  const png = await bwipjs.toBuffer({ scale: 6, paddingwidth: 12, paddingheight: 12, backgroundcolor: 'FFFFFF', ...(o.bcid === 'code39' ? { height: 14 } : {}), ...o });
  fs.writeFileSync(`codes/${name}.png`, png);
}
console.log('Codes erzeugt:', Object.keys(codes).join(', '));
