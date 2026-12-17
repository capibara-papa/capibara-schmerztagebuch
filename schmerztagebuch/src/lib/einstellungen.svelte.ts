// einstellungen.svelte.ts – persönliche Einstellungen des Benutzers.
// Im Prototyp werden sie nur im Browser gespeichert (localStorage).
// Später kommen sie vom Pi, damit sie auf allen Geräten gleich sind.

import { designFinden } from './design/themes';
import type { Farbstaerke } from './design/skalen';
import type { Figurtyp } from './design/koerper';

export type Eingabeart = 'reihe' | 'regler' | 'scrollrad' | 'knoepfe';
export type Modus = 'system' | 'hell' | 'dunkel';

export interface Einstellungen {
  eingerichtet: boolean;      // Ersteinrichtung abgeschlossen?
  design: string;             // Kennung A–I oder APPLE
  modus: Modus;               // Hell-/Dunkelmodus
  farbstaerke: Farbstaerke;   // Reglerfarben sanft oder kräftig
  eingabeart: Eingabeart;     // Wie die Schmerzstärke eingestellt wird (Standard seit 18.11.2026: Antipp-Reihe)
  reiheEingefuehrt?: boolean; // einmalige Umstellung auf die Antipp-Reihe schon erfolgt?
  durchschnitt: boolean;      // Durchschnittswerte im Verlauf zeigen (Standard: an)
  diagramm: 'linie' | 'punkte'; // Diagrammart (Standard: Linie)
  vorlesen: boolean;          // Körperbereich beim Antippen vorlesen
  figur: Figurtyp;            // Körperfigur: Frau, Mann oder Divers
  schrift: 'normal' | 'gross' | 'sehrgross'; // Schriftgröße der ganzen App
  kontrast: boolean;          // hoher Kontrast (dunklere Texte, deutliche Ränder)
  erinnerung: { aktiv: boolean; uhrzeit: string; server: string; kanal: string }; // tägliche Erinnerung per ntfy
  eigeneSchmerzarten: string[]; // selbst genannte Schmerzarten (erscheinen danach immer in der Auswahl)
  eigeneBegleitung: string[];   // selbst genannte Beeinträchtigungen (Sehen, Sprechen, Kraft …)
  tagebuchPin: { salz: string; hash: string } | null; // PIN-Schutz fürs Tagebuch: nur Prüfwert, nie die PIN selbst
  medikamentNotizen?: Record<string, string>; // eigenes „Wofür nehme ich es?“ je Medikament (Schlüssel: Name klein)
  werteBereich?: boolean; // Bereich „Werte“ (Diabetes & Blutdruck) in der Leiste (Standard: an)
  befundeBereich?: boolean; // Bereich „Befunde“ (Dokumente scannen) in der Leiste (Standard: an, seit 23.11.2026)
  schmerzAusgeblendet?: Record<string, string>; // Beschwerde-ID → Zeitpunkt: Kachel auf der Startseite nicht mehr zeigen (bis zum nächsten Eintrag)
}

const SCHLUESSEL = 'stb-einstellungen';

const STANDARD: Einstellungen = {
  eingerichtet: false, design: 'H', modus: 'system', farbstaerke: 'sanft',
  eingabeart: 'reihe', reiheEingefuehrt: true, durchschnitt: true, diagramm: 'linie', vorlesen: false, figur: 'mann',
  schrift: 'normal', kontrast: false,
  erinnerung: { aktiv: false, uhrzeit: '19:00', server: 'https://ntfy.sh', kanal: '' },
  eigeneSchmerzarten: [],
  eigeneBegleitung: [],
  tagebuchPin: null,
  medikamentNotizen: {},
  schmerzAusgeblendet: {},
};
/** Frische Kopie der Standardwerte (verschachtelte Teile nicht gemeinsam benutzen) */
const standard = (): Einstellungen => ({ ...STANDARD, erinnerung: { ...STANDARD.erinnerung }, eigeneSchmerzarten: [], eigeneBegleitung: [], medikamentNotizen: {}, schmerzAusgeblendet: {} });

/** Gespeicherte Einstellungen laden; bei Fehlern die Standardwerte nehmen */
function laden(): Einstellungen {
  try {
    const roh = localStorage.getItem(SCHLUESSEL);
    return roh ? { ...standard(), ...JSON.parse(roh) } : standard();
  } catch {
    return standard();
  }
}

// Ein einziges reaktives Objekt für die ganze App (Svelte-5-„Rune“ $state)
export const einstellungen: Einstellungen = $state(laden());

/** Einstellungen dauerhaft im Browser ablegen */
export function speichern(): void {
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify(einstellungen)); } catch { /* privat-Modus: egal */ }
}

/** Alles zurück auf Anfang – zeigt die Ersteinrichtung erneut */
export function zuruecksetzen(): void {
  Object.assign(einstellungen, standard());
  speichern();
}

/** Ist gerade dunkel? Berücksichtigt die Systemeinstellung bei „system“ */
export function istDunkel(): boolean {
  if (einstellungen.modus === 'dunkel') return true;
  if (einstellungen.modus === 'hell') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Farben des gewählten Designs als CSS-Variablen auf <html> setzen */
export function farbenAnwenden(): void {
  const d = designFinden(einstellungen.design);
  const satz = istDunkel() ? d.dunkel : d.hell;
  const wurzel = document.documentElement.style;
  wurzel.setProperty('--hintergrund', satz.hintergrund);
  wurzel.setProperty('--karte', satz.karte);
  wurzel.setProperty('--text', satz.text);
  wurzel.setProperty('--leise', satz.leise);
  wurzel.setProperty('--akzent', satz.akzent);
  wurzel.setProperty('--auf-akzent', satz.aufAkzent);
  wurzel.setProperty('--blau', satz.blau);
  document.documentElement.dataset.dunkel = istDunkel() ? 'ja' : 'nein';
  // Kennung des Designs an <html>, damit app.css Formen je Design anpassen kann (z. B. Apple ohne Schatten)
  document.documentElement.dataset.design = d.id;
  // Farbe der Browserleiste am Handy anpassen
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', satz.hintergrund);
  // Schriftgröße (alle Größen in rem wachsen mit) und hoher Kontrast
  document.documentElement.style.fontSize = ({ normal: '100%', gross: '112.5%', sehrgross: '125%' } as Record<string, string>)[einstellungen.schrift] ?? '100%';
  document.documentElement.dataset.kontrast = einstellungen.kontrast ? 'ja' : 'nein';
}
