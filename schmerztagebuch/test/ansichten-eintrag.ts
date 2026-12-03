// ansichten-eintrag.ts – wird von test/ansichten-bilder.mjs gebündelt und in Node ausgeführt.
// Zeichnet jede Detailansicht (ANSICHTEN) als einfaches SVG in neutralen Farben: Umriss, Bild-Strukturen,
// antippbare Stellen, feine Linien. So lassen sich Vorher/Nachher-Stände der Zeichnungen vergleichen,
// ohne Browser. (Die echten Farben/Effekte kommen in der App aus Ansicht.svelte und stil.ts.)
import { ANSICHTEN } from '../src/lib/design/anatomie';

const aus: Record<string, string> = {};
for (const [id, a] of Object.entries(ANSICHTEN)) {
  const [x, y, w, h] = a.box;
  const teile: string[] = [];
  for (const d of a.umriss) teile.push(`<path d="${d}" fill="#E9ECE6" stroke="#8B9484" stroke-width="1.5"/>`);
  for (const b of a.bild ?? []) teile.push(`<path d="${b.d}" fill="#D8DDD4" stroke="#9AA293" stroke-width="1"/>`);
  for (const z of a.zonen) teile.push(`<path d="${z.d}" fill="rgba(120,130,112,0.18)" stroke="#6F7868" stroke-width="1.2"/>`);
  for (const d of a.linien ?? []) teile.push(`<path d="${d}" fill="none" stroke="#8B9484" stroke-width="1"/>`);
  for (const t of a.texte ?? []) teile.push(`<text x="${t.x}" y="${t.y}" font-size="11" text-anchor="middle" fill="#555">${t.t}</text>`);
  aus[id] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}">`
    + `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>${teile.join('')}</svg>`;
}
console.log(JSON.stringify(aus));
