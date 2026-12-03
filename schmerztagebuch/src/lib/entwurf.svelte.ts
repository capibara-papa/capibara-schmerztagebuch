// entwurf.svelte.ts – Zwischenspeicher für angefangene Eingaben und den heutigen Stand.
// Wechselt man den Bereich oder geht versehentlich zurück, bleiben die Werte erhalten.
// Später wird das zusätzlich im Gerät gesichert (offline, mit Abgleich zum Pi).

export const entwurf = $state({
  art: 'tag' as 'tag' | 'jetzt',  // Tagesabfrage oder „gerade jetzt“
  geistig: null as number | null,  // null = noch nicht gewählt (nie 0!)
  koerperlich: null as number | null,
  tagErledigt: false,              // Tagesabfrage heute schon beantwortet?
});

/**
 * Stand von heute für die Tagesfigur.
 * Wird aus den echten Einträgen von heute berechnet (speicher.svelte.ts):
 * letzte Befindlichkeit und letzte Stärke je Stelle. Die Einträge selbst bleiben im Verlauf erhalten.
 */
/**
 * Sprung von der Startseite in die Dokumentation (18.11.2026):
 * modus „neu“ = gleich zur Körperfigur, beschwerde = diese bekannte Beschwerde genauer beschreiben.
 * Die Dokumentation liest das einmal beim Öffnen und leert es danach.
 */
/** Sprungziel auf der Seite „Werte“ (22.11.2026: Knöpfe auf „Hallo“ direkt zu Blutdruck / Insulin) */
export const werteZiel = $state({ teil: null as null | 'zucker' | 'druck' | 'insulin' | 'notfall' });
export const dokuStart = $state({ modus: null as null | 'neu' | 'verlauf' | 'kopf', beschwerde: null as string | null });

export const heute = $state({
  geistig: null as number | null,
  koerperlich: null as number | null,
  schmerzen: {} as Record<string, number>,
});
