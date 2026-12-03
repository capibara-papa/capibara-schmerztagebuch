// ansichten-bilder.mjs – Bilder aller 48 Detailansichten für den Vorher/Nachher-Vergleich (Umbau Körperfigur, 02.12.2026).
//   node ansichten-bilder.mjs vorher   → test/rundum/ansichten/vorher/<id>.png + uebersicht.png
//   node ansichten-bilder.mjs nachher  → test/rundum/ansichten/nachher/…
// Die Übersicht (Kontaktbogen) bekommt der Prüfer-Agent zur Kontrolle.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const stand = process.argv[2] ?? 'nachher';
const tmp = path.resolve('rundum/namen');
fs.mkdirSync(tmp, { recursive: true });
execFileSync(process.execPath, ['../node_modules/rolldown/bin/cli.mjs', 'ansichten-eintrag.ts', '--platform', 'node', '--format', 'esm',
  '-d', tmp, '--entry-file-names', 'ansichten.mjs'], { stdio: 'pipe' });
const svgs = JSON.parse(execFileSync(process.execPath, [path.join(tmp, 'ansichten.mjs')], { encoding: 'utf-8', maxBuffer: 1 << 27 }));

const ziel = path.resolve(`rundum/ansichten/${stand}`);
fs.mkdirSync(ziel, { recursive: true });
const kacheln = [];
const K = 260; // Kachelgröße im Kontaktbogen
for (const [id, svg] of Object.entries(svgs)) {
  const bild = await sharp(Buffer.from(svg)).resize(K, K - 20, { fit: 'contain', background: '#ffffff' }).png().toBuffer();
  fs.writeFileSync(path.join(ziel, `${id}.png`), await sharp(Buffer.from(svg)).png().toBuffer());
  const titel = Buffer.from(`<svg width="${K}" height="20"><rect width="${K}" height="20" fill="#f3f3f0"/><text x="${K / 2}" y="14" font-size="12" font-family="sans-serif" text-anchor="middle">${id}</text></svg>`);
  kacheln.push(await sharp({ create: { width: K, height: K, channels: 3, background: '#ffffff' } })
    .composite([{ input: titel, top: 0, left: 0 }, { input: bild, top: 20, left: 0 }]).png().toBuffer());
}
const spalten = 8, zeilen = Math.ceil(kacheln.length / spalten);
await sharp({ create: { width: spalten * K, height: zeilen * K, channels: 3, background: '#dddddd' } })
  .composite(kacheln.map((k, i) => ({ input: k, left: (i % spalten) * K, top: Math.floor(i / spalten) * K })))
  .png().toFile(path.join(ziel, 'uebersicht.png'));
console.log(`${kacheln.length} Ansichten gezeichnet → ${path.relative(process.cwd(), ziel)}`);
