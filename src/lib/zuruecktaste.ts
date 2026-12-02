// zuruecktaste.ts – die Android-Zurück-Taste in der App (22.11.2026)
//
// Ohne diese Regel schließt die Zurück-Taste sofort die ganze App – auch mitten im Eintragen.
// Reihenfolge, wie man es vom Handy kennt:
//   1. Ein offenes Fenster (Hilfe, Fotovergleich, Rückfrage, Scanner …) schließen – wie mit der Esc-Taste.
//   2. Ein offener Report wird geschlossen.
//   3. Auf der Seite gibt es einen sichtbaren „← Zurück“-Knopf? Dann genau diesen drücken
//      (z. B. in der Doku einen Schritt zurück – Eingaben bleiben erhalten).
//   4. Auf einer anderen Seite als „Hallo“ → zur Seite „Hallo“.
//   5. Auf „Hallo“ → App in den Hintergrund legen (nicht beenden; Daten bleiben).
// Im Browser (nicht in der App) tut diese Datei nichts.
import { App } from '@capacitor/app';
import { IST_APP } from './basis';

interface Hilfen {
  /** Ist gerade ein Report offen? Dann schließen und true zurückgeben. */
  berichtSchliessen: () => boolean;
  /** Steht man auf einer anderen Seite als „Hallo“? Dann dorthin wechseln und true zurückgeben. */
  zurStartseite: () => boolean;
}

/** Sichtbar = hat eine Größe und liegt nicht in einem verborgenen Bereich */
const sichtbar = (el: Element) => (el as HTMLElement).offsetParent !== null || (el as HTMLElement).getClientRects().length > 0;

export function zuruecktasteEinrichten(h: Hilfen): void {
  if (!IST_APP) return;
  void App.addListener('backButton', () => {
    // 1. offenes Fenster → wie Esc (jedes Fenster der App schließt sich mit Esc)
    const fenster = document.querySelector('.hilfe-seite, .vergleich, .schleier');
    if (fenster) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return;
    }
    // 2. Report
    if (h.berichtSchliessen()) return;
    // 3. sichtbarer „←“-Knopf der Seite
    const knopf = [...document.querySelectorAll('main button, .rahmen button, body > * button')]
      .find((b) => (b.textContent ?? '').trim().startsWith('←') && sichtbar(b) && !(b as HTMLButtonElement).disabled);
    if (knopf) { (knopf as HTMLButtonElement).click(); return; }
    // 4./5.
    if (h.zurStartseite()) return;
    void App.minimizeApp();
  });
}

/**
 * PIN-Sperre (nur wenn selbst eingeschaltet): War die App länger als 1 Minute im Hintergrund,
 * fragt sie beim Zurückkommen wieder nach der PIN.
 */
export function hintergrundSperreEinrichten(sperreAn: () => boolean, sperren: () => void): void {
  if (!IST_APP) return;
  let weg = 0;
  void App.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) { weg = Date.now(); return; }
    if (weg && Date.now() - weg > 60_000 && sperreAn()) sperren();
    weg = 0;
  });
}
