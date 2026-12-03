// android-icon.mjs – erzeugt alle Android-Symbole aus assets/icon-original.png (Bild vom 23.11.2026).
// Aufruf (im Projektordner): node werkzeuge/android-icon.mjs   – danach ./android-bauen.sh
//
// Android braucht drei Arten:
//  • ic_launcher.png          ältere Handys: das ganze Bild, Ecken außerhalb des abgerundeten Rahmens durchsichtig
//  • ic_launcher_round.png    Handys mit runden Symbolen: kreisförmiger Ausschnitt
//  • ic_launcher_foreground   neuere Handys („adaptives Symbol“): das Bild etwas verkleinert auf durchsichtiger Fläche;
//                             der Hersteller schneidet daraus Kreis, Quadrat oder Tropfen. Hintergrund = Dunkelblau des Bildes.
import sharp from 'sharp';
import fs from 'node:fs';

const QUELLE = 'assets/icon-original.png';
const RES = 'android/app/src/main/res';
const HINTERGRUND = '#000F33';                 // Dunkelblau aus dem Bild (Rand innen)
const GROESSEN = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };

const meta = await sharp(QUELLE).metadata();
const N = meta.width;
// Ecken außerhalb des leuchtenden Rahmens (schwarz) durchsichtig machen: abgerundetes Rechteck als Maske
const rahmenMaske = Buffer.from(`<svg width="${N}" height="${N}"><rect x="${N * 0.03}" y="${N * 0.03}" width="${N * 0.94}" height="${N * 0.94}" rx="${N * 0.15}" fill="#fff"/></svg>`);
const gerahmt = await sharp(QUELLE).composite([{ input: rahmenMaske, blend: 'dest-in' }]).png().toBuffer();

for (const [stufe, g] of Object.entries(GROESSEN)) {
  const ordner = `${RES}/mipmap-${stufe}`;
  fs.mkdirSync(ordner, { recursive: true });
  // 1) normales Symbol
  await sharp(gerahmt).resize(g, g).png().toFile(`${ordner}/ic_launcher.png`);
  // 2) rund: Kreis mit dunkelblauem Grund, Bild leicht vergrößert, damit der Rahmen außen wegfällt
  const kreis = Buffer.from(`<svg width="${g}" height="${g}"><circle cx="${g / 2}" cy="${g / 2}" r="${g / 2}" fill="#fff"/></svg>`);
  const innen = await sharp(QUELLE).extract({ left: Math.round(N * 0.06), top: Math.round(N * 0.06), width: Math.round(N * 0.88), height: Math.round(N * 0.88) }).resize(g, g).png().toBuffer();
  await sharp({ create: { width: g, height: g, channels: 4, background: HINTERGRUND } })
    .composite([{ input: innen }, { input: kreis, blend: 'dest-in' }]).png().toFile(`${ordner}/ic_launcher_round.png`);
  // 3) adaptiv: 108-dp-Fläche (= g × 2,25), sichtbar ist etwa die Mitte (72 dp); Bild auf 74 % der Fläche
  const f = Math.round(g * 2.25), b = Math.round(f * 0.74);
  const bild = await sharp(gerahmt).resize(b, b).png().toBuffer();
  await sharp({ create: { width: f, height: f, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: bild, gravity: 'center' }]).png().toFile(`${ordner}/ic_launcher_foreground.png`);
}
fs.writeFileSync(`${RES}/values/ic_launcher_background.xml`,
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${HINTERGRUND}</color>\n</resources>\n`);
// Startbildschirm (erscheint kurz beim Öffnen): Dunkelblau mit dem Symbol in der Mitte – ersetzt das Standard-Logo
for (const datei of fs.readdirSync(RES).filter((d) => d.startsWith('drawable')).map((d) => `${RES}/${d}/splash.png`).filter((f) => fs.existsSync(f))) {
  const { width: w, height: h } = await sharp(datei).metadata();
  const s = Math.round(Math.min(w, h) * 0.42);
  const symbol = await sharp(gerahmt).resize(s, s).png().toBuffer();
  const neu = await sharp({ create: { width: w, height: h, channels: 4, background: HINTERGRUND } }).composite([{ input: symbol, gravity: 'center' }]).png().toBuffer();
  fs.writeFileSync(datei, neu);
}
// Vorschau für die Prüfung (nicht Teil der App)
await sharp(gerahmt).resize(512, 512).png().toFile('assets/icon-vorschau-512.png');
console.log('Android-Symbole erzeugt.');
