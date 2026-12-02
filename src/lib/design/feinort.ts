// feinort.ts – Wo liegt eine GENAUE Stelle (z. B. „Kopf: Wange rechts“) auf der ganzen Figur?
//
// Die genauen Stellen sind in den Detailansichten (anatomie.ts) gezeichnet, mit eigenen Maßen.
// Hier wird die Mitte dieser Stelle in der Detailansicht bestimmt und anteilig auf die
// Hauptzone der ganzen Figur übertragen. So kann die Figur NUR diese Stelle einfärben
// statt der ganzen Zone (z. B. nur die rechte Wange statt des ganzen Kopfes).
//   • Zeigt die Detailansicht vorn UND hinten, zählt nur die Hälfte, in der die Stelle liegt.
//     Stellen von hinten werden seitenrichtig auf die Vorderansicht gespiegelt.
//   • Gespiegelte Ansichten (linke/rechte Körperseite) werden berücksichtigt.
// Das Ergebnis wird zwischengespeichert (die Rechnung braucht den Browser: getBBox).

import { VORN, HINTEN, KOPF, OHREN, ansichtZu } from './koerper';
import { ANSICHTEN } from './anatomie';

export interface FeinLage { x: number; y: number; rx: number; ry: number; hinten: boolean }

const zwischenspeicher = new Map<string, FeinLage | null>();
let messflaeche: SVGSVGElement | null = null;

/** Begrenzungsrahmen eines SVG-Pfads (unsichtbar im Dokument gemessen) */
function rahmen(d: string): DOMRect {
  if (!messflaeche) {
    messflaeche = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    messflaeche.setAttribute('aria-hidden', 'true');
    messflaeche.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;visibility:hidden';
    document.body.appendChild(messflaeche);
  }
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  messflaeche.appendChild(p);
  const b = p.getBBox();
  p.remove();
  return b;
}

/** Lage einer genauen Stelle auf der ganzen Figur – oder null (dann die ganze Zone zeigen) */
export function feinLage(name: string): FeinLage | null {
  if (!name.includes(': ')) return null;
  if (zwischenspeicher.has(name)) return zwischenspeicher.get(name)!;
  let ergebnis: FeinLage | null = null;
  try {
    const haupt = name.slice(0, name.indexOf(': '));
    const teil = name.slice(name.indexOf(': ') + 2);
    const zone = [...VORN, ...HINTEN].find((z) => z.name === haupt || z.name === `${haupt} (hinten)`);
    const ebene = zone ? ansichtZu(zone) : null;
    const ansicht = ebene ? ANSICHTEN[ebene.id] : undefined;
    // Bei tieferen Ebenen („Schulter vorn – Oberarmkopf – …“) zählt der Bereich der ersten Ebene
    const az = ansicht?.zonen.find((z) => z.name === teil.split(' – ')[0]);
    if (zone && ebene && ansicht && az) {
      const zb = rahmen(az.d);
      const cx = zb.x + zb.width / 2, cy = zb.y + zb.height / 2;
      // Bei Ansichten mit „vorn“ und „hinten“ nur die passende Hälfte als Bezug nehmen
      const vornText = ansicht.texte?.find((t) => t.t === 'vorn');
      const hintenText = ansicht.texte?.find((t) => t.t === 'hinten');
      let teile = ansicht.zonen.map((z) => rahmen(z.d));
      let hinten = false;
      if (vornText && hintenText) {
        const grenze = (vornText.x + hintenText.x) / 2;
        const linksVorn = vornText.x < hintenText.x;
        hinten = (cx < grenze) !== linksVorn;
        teile = teile.filter((b) => (b.x + b.width / 2 < grenze) === (cx < grenze));
      }
      const x1 = Math.min(...teile.map((b) => b.x)), y1 = Math.min(...teile.map((b) => b.y));
      const x2 = Math.max(...teile.map((b) => b.x + b.width)), y2 = Math.max(...teile.map((b) => b.y + b.height));
      let nx = (cx - x1) / (x2 - x1 || 1);
      const ny = (cy - y1) / (y2 - y1 || 1);
      if (ebene.spiegeln) nx = 1 - nx;   // Ansicht ist für die andere Körperseite gespiegelt
      if (hinten) nx = 1 - nx;           // von hinten gesehen sind rechts und links vertauscht
      // Zielbereich auf der Figur: beim Kopf Kopf-Ellipse samt Ohren, sonst das Rechteck der Zone
      const ziel = zone.name === 'Kopf'
        ? { x: OHREN[0].cx - OHREN[0].rx, y: KOPF.cy - KOPF.ry, w: OHREN[1].cx + OHREN[1].rx - (OHREN[0].cx - OHREN[0].rx), h: 2 * KOPF.ry }
        : { x: zone.x, y: zone.y, w: zone.w, h: zone.h };
      ergebnis = {
        x: ziel.x + nx * ziel.w, y: ziel.y + ny * ziel.h,
        rx: Math.max(3, (zb.width / (x2 - x1 || 1)) * ziel.w / 2),
        ry: Math.max(3, (zb.height / (y2 - y1 || 1)) * ziel.h / 2),
        hinten,
      };
    }
  } catch { ergebnis = null; /* ohne Browser oder unbekannte Stelle: ganze Zone zeigen */ }
  zwischenspeicher.set(name, ergebnis);
  return ergebnis;
}
