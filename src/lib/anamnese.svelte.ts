// anamnese.svelte.ts – persönliche Angaben aus der Anamnese (alles freiwillig).
// PROTOTYP: Die Angaben liegen nur im Arbeitsspeicher der Seite und gehen beim
// Neuladen verloren. Später werden sie verschlüsselt auf dem Pi gespeichert,
// jede Änderung mit Zeitpunkt protokolliert (nichts wird stillschweigend überschrieben).

export interface Eintrag {
  id: string;
  text: string;   // z. B. „Bandscheibenvorfall L4/L5“ – genau so, wie eingegeben
  seit: string;   // freiwillig, z. B. „2019“ oder „03/2024“
  von: string;    // freiwillig, z. B. „Orthopädie Dr. …“ (nur bei Diagnosen)
  icd: string;    // freiwillig, ICD-10-Code wie auf dem Befund, z. B. „M54.5“ (nur bei Diagnosen)
}

export const anamnese = $state({
  vorname: '',               // nur der Vorname wird zur Ansprache benutzt
  nachname: '',              // nur für Berichte (z. B. Arzt-PDF)
  geburtsdatum: '',          // JJJJ-MM-TT
  geschlecht: '' as '' | 'weiblich' | 'maennlich' | 'divers' | 'keine Angabe',
  groesseCm: null as number | null,
  gewichtKg: null as number | null,
  vorerkrankungen: [] as Eintrag[],
  diagnosen: [] as Eintrag[],
  datenschutzGelesen: false,
});

/** Tägliche Gewichtsangaben (freiwillig, bei der Tagesabfrage) */
export const gewichte: { datum: string; kg: number }[] = $state([]);

/** Neue, eindeutige Kennung für einen Listeneintrag */
export const neueId = () => Math.random().toString(36).slice(2, 10);
