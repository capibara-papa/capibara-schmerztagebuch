// themes.ts – die 10 Farbdesigns des SchmerzTageBuchs.
// Jedes Design hat eine helle und eine dunkle Fassung.
// Die Werte werden als CSS-Variablen auf <html> gesetzt (siehe einstellungen.svelte.ts),
// damit alle Komponenten dieselben Farben verwenden.

/** Farbsatz für eine Fassung (hell oder dunkel) */
export interface Farbsatz {
  hintergrund: string; // Seitenhintergrund
  karte: string;       // Fläche von Karten
  text: string;        // normale Schrift
  leise: string;       // Nebentext, Beschriftungen
  akzent: string;      // Hauptknopf „Weiter“, Auswahl
  aufAkzent: string;   // Schrift auf dem Akzent (Kontrast beachten!)
  blau: string;        // dezentes Blau für Zweitknöpfe
}

export interface Design {
  id: string;
  name: string;
  hell: Farbsatz;
  dunkel: Farbsatz;
}

// Hilfsfunktion, damit die Liste unten kurz und lesbar bleibt
const f = (hintergrund: string, karte: string, text: string, leise: string,
           akzent: string, aufAkzent: string, blau: string): Farbsatz =>
  ({ hintergrund, karte, text, leise, akzent, aufAkzent, blau });

// Reihenfolge = Reihenfolge in der Ersteinrichtung
export const DESIGNS: Design[] = [
  { id: 'A', name: 'Warm, gedecktes Blau',
    hell: f('#F7F4EF', '#FFFFFF', '#2B2A28', '#6F6B64', '#3D6A9E', '#FFFFFF', '#3D6A9E'),
    dunkel: f('#1C1B19', '#2A2826', '#EEEAE3', '#A8A39A', '#7FA6D6', '#1C1B19', '#7FA6D6') },
  { id: 'B', name: 'Ruhig, Salbeigrün',
    hell: f('#F3F4EF', '#FFFFFF', '#2A2E2A', '#686F67', '#5E8466', '#FFFFFF', '#6F9CC4'),
    dunkel: f('#191C19', '#262A26', '#E8ECE6', '#9EA79C', '#94BB9B', '#191C19', '#9CC0E0') },
  { id: 'C', name: 'Klar, Petrol',
    hell: f('#EEF1F3', '#FFFFFF', '#1E2930', '#5F6C74', '#1F6F78', '#FFFFFF', '#1F6F78'),
    dunkel: f('#141A1E', '#212A30', '#E4EBEF', '#97A6AE', '#5FB3BC', '#141A1E', '#5FB3BC') },
  { id: 'D', name: 'Lavendel-Nebel',
    hell: f('#F3F1F7', '#FBFAFD', '#3A3646', '#76718A', '#7A71AA', '#FFFFFF', '#7A71AA'),
    dunkel: f('#1C1A22', '#27242F', '#ECE9F3', '#A6A0B7', '#B3ABDB', '#1C1A22', '#B3ABDB') },
  { id: 'E', name: 'Salbei-Morgen',
    hell: f('#F1F4F0', '#FAFBF9', '#334036', '#6E7C71', '#6B8F75', '#FFFFFF', '#6F95B8'),
    dunkel: f('#191D1A', '#232925', '#E7EDE8', '#9CAA9F', '#A6C6AE', '#191D1A', '#9CC0E0') },
  { id: 'F', name: 'Meeresstille',
    hell: f('#EEF3F5', '#F9FBFC', '#2F3E46', '#6B7D86', '#5B8DA2', '#FFFFFF', '#5B8DA2'),
    dunkel: f('#161C1F', '#20292D', '#E4ECEF', '#98A9B1', '#9CC4D4', '#161C1F', '#9CC4D4') },
  { id: 'G', name: 'Frühlingswiese',
    hell: f('#EEF6EA', '#FBFDF9', '#2F3F2C', '#6C7D67', '#7DB534', '#22301F', '#5F8FBA'),
    dunkel: f('#171D15', '#222A1F', '#E7EFE3', '#9DAE97', '#A6D96A', '#171D15', '#9CC0E0') },
  { id: 'H', name: 'Limettenhauch',
    hell: f('#F5FAEB', '#FFFFFF', '#33402A', '#717D66', '#9BCF3F', '#2E3A23', '#6B97BE'),
    dunkel: f('#1A1E14', '#252B1D', '#EDF2E4', '#A3AE96', '#B9E56A', '#1A1E14', '#A6C6E4') },
  { id: 'I', name: 'Minze und Himmel',
    hell: f('#ECF6F2', '#FAFDFC', '#29403A', '#687E78', '#86C24A', '#22362F', '#5F93BF'),
    dunkel: f('#141C1A', '#1F2A27', '#E3EFEB', '#97ABA5', '#ADDB78', '#141C1A', '#93BBDD') },
  // Apple-Stil (17.12.2026): deckende, ruhige Flächen und Systemblau; Karten ohne Schatten (siehe app.css)
  { id: 'APPLE', name: '🍎 Apple',
    hell: f('#F2F2F7', '#FFFFFF', '#1C1C1E', '#6E6E73', '#0066CC', '#FFFFFF', '#0066CC'),
    dunkel: f('#000000', '#1C1C1E', '#F5F5F7', '#98989F', '#0A84FF', '#000000', '#64D2FF') },
];

/** Design anhand der Kennung finden, sonst das erste */
export function designFinden(id: string): Design {
  return DESIGNS.find((d) => d.id === id) ?? DESIGNS[0];
}
