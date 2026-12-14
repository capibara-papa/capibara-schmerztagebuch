// kopf3d-bewegung.ts – Bewegung des 3D-Kopfes (aus Kopf3D.svelte ausgelagert, 14.12.2026; Verhalten gleich).
//   • Ziehen mit dem Finger/der Maus dreht; beim Loslassen rollt die Drehung sanft aus (Nachlauf).
//   • ansehen() fährt eine feste Blickrichtung in 450 ms an (bei „weniger Bewegung“ sofort).
//   • Läuft nur, solange sich etwas bewegt und die Seite sichtbar ist (spart Strom).
//   • testhakenSetzen(): Testhaken window.__kopf3d – nur in Test-Bauten (VITE_TEST=1).

import { szene, trifft, stellenName, bildpunkt, punkte3d, type Flaeche } from './kopf3d';
import type { Kopf3DSzene } from './kopf3d-szene';

/** Lage des Modells lesen und setzen (die Komponente hält sie als Svelte-Zustand) */
export interface Lage { lesen(): { drehung: number; neigung: number }; setzen(drehung: number, neigung: number): void }

const kippGrenze = (n: number) => Math.max(-1.3, Math.min(1.45, n)); // nicht überschlagen
const weich = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2); // easeInOutCubic
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Bewegungs-Steuerung für eine Komponente */
export function bewegung(lage: Lage) {
  let vD = 0, vN = 0, lauf = 0, fahrt: { d0: number; n0: number; d1: number; n1: number; t0: number } | null = null;
  let zeiger: number | null = null; // verfolgter Finger (pointerId) – weitere Finger werden ignoriert
  let zieht = false, startX = 0, startY = 0, startD = 0, startN = 0, bewegt = 0;
  let letzt = { t: 0, d: 0, n: 0 }; // letzte Ziehbewegung (für die Nachlauf-Geschwindigkeit)

  /** Ein Bewegungsschritt je Bildwechsel; hält an, wenn nichts mehr läuft oder die Seite verdeckt ist */
  function schritt(t: number) {
    lauf = 0;
    if (document.hidden || zieht) return; // beim Greifen nichts mehr nachlaufen lassen
    const { drehung, neigung } = lage.lesen();
    if (fahrt) {
      const k = Math.min(1, (t - (fahrt.t0 ||= t)) / 450), e = weich(k);
      lage.setzen(fahrt.d0 + (fahrt.d1 - fahrt.d0) * e, fahrt.n0 + (fahrt.n1 - fahrt.n0) * e);
      if (k >= 1) fahrt = null;
    } else {
      lage.setzen(drehung + vD, kippGrenze(neigung + vN));
      vD *= 0.92; vN *= 0.92;
      if (Math.hypot(vD, vN) < 1e-4) vD = vN = 0;
    }
    if (fahrt || vD || vN) lauf = requestAnimationFrame(schritt);
  }

  return {
    get zieht() { return zieht; },
    /** Gehört dieser Zeiger zum laufenden Ziehen? */
    istZeiger(id: number) { return zieht && id === zeiger; },
    /** Finger/Maus gedrückt: Bewegung und Nachlauf anhalten, Startlage merken; false = weiterer Finger (ignoriert) */
    runter(x: number, y: number, id = 0): boolean {
      if (zieht && id !== zeiger) return false;
      cancelAnimationFrame(lauf); lauf = 0; // laufenden Nachlauf abbrechen (sonst Zittern beim Greifen)
      const { drehung, neigung } = lage.lesen();
      zieht = true; zeiger = id; bewegt = 0; vD = vN = 0; fahrt = null;
      startX = x; startY = y; startD = drehung; startN = neigung;
      letzt = { t: performance.now(), d: drehung, n: neigung };
      return true;
    },
    /** Ziehen: drehen und Geschwindigkeit je Bild (≈ 16,7 ms) leicht geglättet mitschreiben */
    ziehen(x: number, y: number) {
      const dx = x - startX, dy = y - startY;
      bewegt = Math.max(bewegt, Math.hypot(dx, dy));
      const drehung = startD + dx / 110, neigung = kippGrenze(startN + dy / 150);
      lage.setzen(drehung, neigung);
      const t = performance.now(), dt = Math.max(1, t - letzt.t);
      vD = 0.5 * vD + 0.5 * ((drehung - letzt.d) / dt) * 16.7; vN = 0.5 * vN + 0.5 * ((neigung - letzt.n) / dt) * 16.7;
      letzt = { t, d: drehung, n: neigung };
    },
    /** Losgelassen: true = war ein Tipp (kaum bewegt), sonst Nachlauf starten */
    hoch(): boolean {
      zieht = false; zeiger = null;
      if (bewegt > 6) {
        // war ein Drehvorgang: ausrollen lassen (nicht bei „weniger Bewegung“ oder wenn der Finger stand)
        if (ruhig() || performance.now() - letzt.t > 80) vD = vN = 0;
        else lauf ||= requestAnimationFrame(schritt);
        if (fahrt) lauf ||= requestAnimationFrame(schritt); // während des Ziehens angeforderte Fahrt nachholen
        return false;
      }
      vD = vN = 0;
      if (fahrt) lauf ||= requestAnimationFrame(schritt); // während des Ziehens angeforderte Fahrt nachholen
      return true;
    },
    /** Abgebrochen (z. B. Systemgeste): Ziehen beenden, KEIN späterer Nachlauf */
    abbrechen(id?: number) {
      if (id !== undefined && id !== zeiger) return;
      zieht = false; zeiger = null; vD = vN = 0;
    },
    /** Blickrichtung anfahren (bei „weniger Bewegung“ springen); kürzester Weg rundherum */
    ansehen(d: number, n: number) {
      vD = vN = 0;
      const { drehung } = lage.lesen();
      const d1 = d + 2 * Math.PI * Math.round((drehung - d) / (2 * Math.PI));
      if (ruhig()) { fahrt = null; lage.setzen(d1, n); return; }
      fahrt = { d0: drehung, n0: lage.lesen().neigung, d1, n1: n, t0: 0 };
      lauf ||= requestAnimationFrame(schritt);
    },
    /** Sofort in eine Lage springen (ohne Fahrt, für Tests) */
    springen(d: number, n: number) { vD = vN = 0; fahrt = null; lage.setzen(d, n); },
    /** Seite wieder sichtbar: angehaltene Bewegung fortsetzen */
    wecken() { if (!document.hidden && (vD || vN || fahrt)) lauf ||= requestAnimationFrame(schritt); },
    /** Abbau: laufenden Bildwechsel abmelden */
    stopp() { cancelAnimationFrame(lauf); lauf = 0; },
  };
}

/** Was der Testhaken von der Komponente braucht */
interface Testteile {
  modus(): string; groesse(): number; lage: Lage; springen(d: number, n: number): void;
  szene(): Kopf3DSzene | null; glFlaeche(): HTMLCanvasElement | undefined; lebend(): number; rueckfall(): void;
}

/** Testhaken window.__kopf3d (nur VITE_TEST=1 – im normalen Bau entfernt Vite ihn ganz) */
export function testhakenSetzen(t: Testteile) {
  if (import.meta.env.VITE_TEST !== '1') return;
  const name2d = (x: number, y: number): Flaeche | null => {
    const { drehung, neigung } = t.lage.lesen(), b = szene(drehung, neigung, t.groesse());
    for (let i = b.length - 1; i >= 0; i--) if (b[i].quelle && trifft(b[i], x, y)) return b[i].quelle!;
    return null;
  };
  const aus = (f: Flaeche | null | undefined) => (f ? { name: stellenName(f), mitte: f.mitte } : null);
  (window as any).__kopf3d = {
    modus: t.modus, groesse: t.groesse,
    lage: () => t.lage.lesen(),
    ansicht: (d: number, n: number) => t.springen(d, n),
    treffer: (x: number, y: number) => aus(t.szene()?.treffer(x, y)),
    treffer2d: (x: number, y: number) => aus(name2d(x, y)),
    bildpunktVon: (name: string) => {
      const { drehung, neigung } = t.lage.lesen();
      return punkte3d[name] ? bildpunkt(punkte3d[name], drehung, neigung, t.groesse()) : null;
    },
    punkt: (name: string) => punkte3d[name] ?? null,
    info: () => t.szene()?.info() ?? null,
    lebend: t.lebend,
    rueckfall: t.rueckfall,
    /** Kopfhülle an/aus und sofort neu zeichnen (Deckungs-Test vergleicht nur das Gehirn) */
    huelle: (an: boolean) => {
      const s = t.szene(), { drehung, neigung } = t.lage.lesen();
      s?.huelle(an); s?.zeichnen(drehung, neigung, '');
    },
    /** Zeichenzeit je Bild in ms (n Bilder, am Ende auf die Grafikkarte warten) */
    zeichenzeit: (anzahl: number) => {
      const s = t.szene(), gl = t.glFlaeche()?.getContext('webgl2');
      if (!s || !gl) return null;
      const { drehung, neigung } = t.lage.lesen(), px = new Uint8Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t0 = performance.now();
      for (let i = 0; i < anzahl; i++) { s.zeichnen(drehung + i * 0.02, neigung, ''); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
      const ms = (performance.now() - t0) / anzahl;
      s.zeichnen(drehung, neigung, ''); // wieder die echte Lage (Treffer rechnen mit der zuletzt gezeichneten)
      return ms;
    },
  };
}
