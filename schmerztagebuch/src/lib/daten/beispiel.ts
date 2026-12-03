// beispiel.ts – früher Beispieldaten für den Prototyp.
// Seit Stufe 3 kommen alle Daten echt vom Pi (siehe speicher.svelte.ts).
// Diese Datei reicht die echten Listen nur weiter, damit bestehende Importe funktionieren.
export { befindlichkeiten, beschwerden, schmerzEintraege } from './speicher.svelte';
export type { Befindlichkeit, Beschwerde, SchmerzEintrag } from './speicher.svelte';
