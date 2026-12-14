// kopf3d-szene.ts – WebGL-Darstellung des Kopfmodells mit three.js (B1 Deckung, B2 Optik, 14.12.2026).
//
//   • Sichtbar: feines, glattes Gehirn (kopf3d-netz.ts) mit weichem „Samt“-Material und sanften Farben;
//     Kopfhülle als glatte, durchscheinende Hülle mit hellem Rand (kein Drahtgitter).
//   • Drehung: dieselbe wie drehen() (erst Hochachse, dann Neigung) → Euler-Reihenfolge 'XYZ'
//     (three rechnet dann Rx(neigung) · Ry(drehung) – das ist exakt drehen()).
//   • Kamera: rechtwinklige Projektion, so gewählt, dass ein Weltpunkt auf denselben Bildpunkt
//     fällt wie bei bildpunkt(): x = m + X·0,4g, y = 1,04m − Y·0,4g (m = g/2).
//   • Antippen: Strahl gegen das UNSICHTBARE Grobnetz; die Fläche wird wie bei trifft() gewählt
//     (gleiche Treffer wie der 2D-Maler, egal wie fein das sichtbare Netz ist).
// Wird nur über einen dynamischen Import geladen (eigener Programmteil), damit three.js die
// Startseite nicht schwerer macht. Wirft beim Erstellen, wenn kein WebGL2 da ist.
// Reine Zeichnung zum Zeigen einer Stelle – keine Diagnose.

import {
  BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, FrontSide, Group, HemisphereLight,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, NeutralToneMapping, OrthographicCamera, Raycaster, Scene,
  ShaderMaterial, SRGBColorSpace, Vector2, WebGLRenderer, type Intersection,
} from 'three';
import { grobModell, drehen, REGIONEN, type Flaeche, type V3 } from './kopf3d';
import { feinModell, BEREICHE, ANTEIL_VOLL, type Netzdaten } from './kopf3d-netz';

/** Schnittstelle der Szene (Vertrag mit Kopf3D.svelte) */
export interface Kopf3DSzene {
  zeichnen(drehung: number, neigung: number, schwebt: string): void;
  groesse(px: number): void;
  treffer(x: number, y: number): Flaeche | null;
  thema(t: { dunkel: boolean; kontrast: boolean }): void;
  /** Kopfhülle zeigen/verbergen (für den Deckungs-Test) */
  huelle(sichtbar: boolean): void;
  freigeben(): void;
  /** Nur für Tests: Speicher- und Zeichenzahlen von three.js, Erstellzeit der Feinnetze */
  info(): { geometrien: number; texturen: number; aufrufe: number; netzMs: number };
}

// Wie viele Szenen gerade leben (für den Test „kein wachsender Grafikspeicher“)
let lebend = 0;
export const lebendeSzenen = () => lebend;

// Überfahrener Bereich: sanft aufgehellt mit einem Hauch Blau
const SCHWEBE = new Color('#eaf2fb'), SCHWEBE_A = 0.42;

const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const kreuz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punkt = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Grobnetz für die Treffer: Vierecke als Dreiecke (je Viereck 2 Dreiecke, Dreieck k gehört zu Fläche k/2).
 * Die Umlaufrichtung wird so gewählt, dass die Vorderseite nach außen zeigt (wie f.n).
 */
function grobDreiecke(flaechen: Flaeche[]): BufferGeometry {
  const pos = new Float32Array(flaechen.length * 18);
  flaechen.forEach((f, i) => {
    const p = f.p;
    const aussen = punkt(kreuz(minus(p[2], p[0]), minus(p[3], p[1])), f.n) >= 0;
    (aussen ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).forEach((k, j) => pos.set(p[k], i * 18 + j * 3));
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  return g;
}

/** Feines Netz als BufferGeometry (teilt die zwischengespeicherten Zahlenfelder) */
function feinGeometrie(n: Netzdaten): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(n.position, 3));
  g.setAttribute('normal', new BufferAttribute(n.normal, 3));
  g.setIndex(new BufferAttribute(n.index, 1));
  return g;
}

/** Randlicht-Hülle: fast durchsichtig in der Mitte, zum Rand hin deutlicher (wie Glas im Gegenlicht) */
function huellenMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { farbe: { value: new Color('#9fb0c4') }, staerke: { value: 0.5 }, grund: { value: 0.03 } },
    vertexShader: `
      varying float vBlick;
      void main() {
        vec3 n = normalize(normalMatrix * normal);
        vBlick = abs(n.z); // Kamera schaut entlang −z (rechtwinklig): |n·v| = |n.z|
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 farbe; uniform float staerke; uniform float grund;
      varying float vBlick;
      void main() {
        float a = grund + staerke * pow(1.0 - clamp(vBlick, 0.0, 1.0), 2.5);
        gl_FragColor = vec4(farbe, a);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, depthTest: false, side: FrontSide,
  });
}

/** Szene auf der Zeichenfläche erstellen; wirft, wenn WebGL2 fehlt */
export function erstellen(canvas: HTMLCanvasElement): Kopf3DSzene {
  // Vorab prüfen, ob WebGL2 überhaupt geht (sonst gleich Rückfall auf den 2D-Maler)
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) throw new Error('kein WebGL2');
  let r: WebGLRenderer | undefined, modell: ReturnType<typeof grobModell>, fein: ReturnType<typeof feinModell>;
  try {
    r = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true, powerPreference: 'low-power' });
    modell = grobModell();
    fein = feinModell(); // einmal berechnet, danach aus dem Zwischenspeicher
  } catch (e) {
    // Fehlschlag: Grafikkontext sofort zurückgeben (Browser erlauben nur wenige), dann weiterwerfen → 2D
    if (r) { r.dispose(); r.forceContextLoss(); } else gl.getExtension('WEBGL_lose_context')?.loseContext();
    throw e;
  }
  const renderer = r;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0); // durchsichtig: der Hintergrund kommt aus dem CSS (wie bisher)
  renderer.autoClear = false;           // zwei Durchgänge: erst Kopfhülle, dann Gehirn
  renderer.toneMapping = NeutralToneMapping;  // helle Pastelltöne ohne Ausbrennen
  renderer.outputColorSpace = SRGBColorSpace;

  // Kamera: Weltbereich x −1,25…1,25 und y −1,2…1,3 füllt das Bild → identisch zu bildpunkt()
  //   NDC_x = 0,8·X  ⇔  x = m + X·0,4g;   NDC_y = 0,8·Y − 0,04  ⇔  y = 1,04m − Y·0,4g
  const kamera = new OrthographicCamera(-1.25, 1.25, 1.3, -1.2, 0.1, 20);
  kamera.position.set(0, 0, 10); // schaut entlang −z, also wie im Modell von vorn (+z = zum Betrachter)
  kamera.updateProjectionMatrix();

  // ---------- Kopfhülle (eigener Durchgang, liegt wie im 2D-Bild immer HINTER dem Gehirn) ----------
  const huelleSzene = new Scene();
  const huelleGruppe = new Group();
  const huelleGeo = feinGeometrie(fein.kopf), huelleMat = huellenMaterial();
  const huelleNetz = new Mesh(huelleGeo, huelleMat);
  huelleGruppe.add(huelleNetz);
  huelleSzene.add(huelleGruppe);

  // ---------- Gehirn: feines Netz sichtbar, Grobnetz unsichtbar für die Treffer ----------
  const hirnSzene = new Scene();
  const hirnGruppe = new Group();
  const hirnGeo = feinGeometrie(fein.hirn);
  const anz = fein.hirn.hohl.length;
  const farben = new Float32Array(anz * 3);
  hirnGeo.setAttribute('color', new BufferAttribute(farben, 3));
  const hirnMat = new MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.62, metalness: 0, sheen: 0.35, sheenRoughness: 0.8,
    sheenColor: new Color('#fff3ec'), clearcoat: 0.06, clearcoatRoughness: 0.5, side: FrontSide,
  });
  hirnGruppe.add(new Mesh(hirnGeo, hirnMat));
  const tippGeo = grobDreiecke(modell.hirn);
  const tippMat = new MeshBasicMaterial({ visible: false, side: DoubleSide });
  const tippNetz = new Mesh(tippGeo, tippMat);
  hirnGruppe.add(tippNetz);
  hirnSzene.add(hirnGruppe);
  // Licht (fest zum Betrachter): weiches Himmel-/Bodenlicht, Hauptlicht oben rechts vorn, Gegenlicht links hinten
  hirnSzene.add(new HemisphereLight('#ffffff', '#dccfc0', 2.3));
  const sonne = new DirectionalLight('#fffaf4', 1.7);
  sonne.position.set(2, 3, 4);
  const gegen = new DirectionalLight('#eef3ff', 0.7);
  gegen.position.set(-3, 1, -2);
  hirnSzene.add(sonne, gegen);

  // Grundfarben der Bereiche (three rechnet sie aus sRGB in lineare Werte um)
  const bereichFarben = BEREICHE.map((b) => new Color(REGIONEN[b]));
  let farbSchluessel: string | null = null; // für welchen Zustand die Farben gerade gelten
  let kontrastAn = false;

  /** Eckfarben setzen: Bereichsanteile mischen, Furchen abdunkeln, überfahrenen Bereich aufhellen */
  function faerben(schwebt: string) {
    const schluessel = `${schwebt}|${kontrastAn}`;
    if (schluessel === farbSchluessel) return;
    farbSchluessel = schluessel;
    const nr = BEREICHE.length, s = BEREICHE.indexOf(schwebt);
    // Kontrast: Farben kräftiger (weiter weg vom Grau) und Furchen tiefer
    const satt = kontrastAn ? 1.9 : 1, tief = kontrastAn ? 1.5 : 1;
    const basis = bereichFarben.map((c) => {
      const grau = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      return [c.r, c.g, c.b].map((x) => Math.max(0, Math.min(1, grau + (x - grau) * satt)));
    });
    const { anteil, hohl } = fein.hirn;
    for (let v = 0; v < anz; v++) {
      let r = 0, g = 0, b = 0;
      for (let k = 0; k < nr; k++) {
        const a = anteil[v * nr + k];
        if (a) { r += a * basis[k][0]; g += a * basis[k][1]; b += a * basis[k][2]; }
      }
      const h = 1 - (1 - hohl[v]) * tief;
      r *= h / ANTEIL_VOLL; g *= h / ANTEIL_VOLL; b *= h / ANTEIL_VOLL;
      if (s >= 0 && anteil[v * nr + s]) {
        const w = (SCHWEBE_A * anteil[v * nr + s]) / ANTEIL_VOLL;
        r += (SCHWEBE.r - r) * w; g += (SCHWEBE.g - g) * w; b += (SCHWEBE.b - b) * w;
      }
      farben[v * 3] = r; farben[v * 3 + 1] = g; farben[v * 3 + 2] = b;
    }
    (hirnGeo.getAttribute('color') as BufferAttribute).needsUpdate = true;
  }

  let d = 0, n = 0, frei = false;
  const strahl = new Raycaster(), ndc = new Vector2();
  let px = 360;

  lebend++; // ab hier lebt die Szene (freigeben() zählt wieder herunter)
  return {
    zeichnen(drehung, neigung, schwebt) {
      if (frei) return;
      d = drehung; n = neigung;
      // Objekt drehen (nicht die Kamera): Rx(neigung) · Ry(drehung) = drehen()
      huelleGruppe.rotation.set(neigung, drehung, 0, 'XYZ');
      hirnGruppe.rotation.set(neigung, drehung, 0, 'XYZ');
      faerben(schwebt);
      renderer.clear();
      if (huelleNetz.visible) renderer.render(huelleSzene, kamera);
      renderer.clearDepth();
      renderer.render(hirnSzene, kamera);
    },
    groesse(neu) {
      if (frei) return;
      px = neu;
      renderer.setSize(neu, neu, false); // CSS-Größe setzt die Komponente selbst
    },
    treffer(x, y) {
      if (frei) return null;
      // Bildpunkt → NDC (Umkehrung von bildpunkt(); Kamera bildet den Rest exakt ab)
      ndc.set((2 * x) / px - 1, 1 - (2 * y) / px);
      hirnGruppe.updateMatrixWorld(true);
      strahl.setFromCamera(ndc, kamera);
      const hits: Intersection[] = strahl.intersectObject(tippNetz, false);
      // Wie trifft(): nur Flächen mit Vorderseite zum Betrachter, davon die mit der vordersten Mitte
      let beste: Flaeche | null = null, bestZ = -Infinity;
      for (const h of hits) {
        const f = modell.hirn[Math.floor((h.faceIndex ?? 0) / 2)];
        if (!f || drehen(f.n, d, n)[2] <= 0) continue;
        const z = drehen(f.mitte, d, n)[2];
        if (z > bestZ) { bestZ = z; beste = f; }
      }
      return beste;
    },
    thema({ dunkel, kontrast }) {
      // Hülle: hell zartes Grau-Blau, dunkel helles Silber, Kontrast deutliche Kontur
      const u = huelleMat.uniforms;
      (u.farbe.value as Color).set(kontrast ? (dunkel ? '#f2f5f8' : '#4f5d6e') : dunkel ? '#d9dee6' : '#9fb0c4');
      u.staerke.value = kontrast ? 0.95 : dunkel ? 0.42 : 0.5;
      u.grund.value = kontrast ? 0.05 : 0.03;
      kontrastAn = kontrast;
    },
    huelle(sichtbar) { huelleNetz.visible = sichtbar; },
    info() {
      const i = renderer.info;
      return { geometrien: i.memory.geometries, texturen: i.memory.textures, aufrufe: i.render.calls, netzMs: fein.ms };
    },
    freigeben() {
      if (frei) return;
      frei = true; lebend--;
      for (const g of [huelleGeo, hirnGeo, tippGeo]) g.dispose();
      for (const m of [huelleMat, hirnMat, tippMat]) m.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // Grafikkontext sofort zurückgeben (Browser erlauben nur wenige)
    },
  };
}
