<!--
  Monatskalender.svelte – ein Monat als Raster (Montag zuerst), je Tag ein Kästchen in der Farbe
  des stärksten Schmerzwerts. Tage ohne Wert sind grau. Nur Anzeige – die Daten kommen aus monat.ts.
-->
<script lang="ts">
  import { farbe, FARBE_LEER } from '../design/skalen';
  import type { MonatsTag } from '../daten/monat';

  let { tage, titel, jahr, monat0 }: { tage: MonatsTag[]; titel: string; jahr: number; monat0: number } = $props();

  const WOCHENTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  // Leere Felder vor dem 1.: getDay() zählt ab Sonntag (0) → auf Montag = 0 umrechnen
  const versatz = $derived((new Date(jahr, monat0, 1).getDay() + 6) % 7);

  let hilfeOffen = $state(false);

  /** Vorlesetext je Tag (Farbe ist nie die einzige Information) */
  const beschreibung = (t: MonatsTag) => `${t.tag}.: ${t.max === null ? 'kein Schmerzwert' : `stärkster Schmerz ${t.max}`}`;
</script>

<section class="monat">
  <div class="titelzeile">
    <h3>{titel}</h3>
    <button class="frage" aria-expanded={hilfeOffen} aria-label="Was zeigt der Kalender?" onclick={() => (hilfeOffen = !hilfeOffen)}>?</button>
  </div>
  {#if hilfeOffen}
    <p class="erklaerung">
      Jedes Kästchen ist ein Tag. Die Farbe zeigt den stärksten Schmerzwert des Tages – je röter, desto stärker.
      Graue Kästchen: an diesem Tag wurde kein Schmerz eingetragen.
    </p>
  {/if}
  <div class="raster" role="grid" aria-label={titel}>
    {#each WOCHENTAGE as w (w)}<span class="kopf" aria-hidden="true">{w}</span>{/each}
    {#each Array(versatz) as _, i (i)}<span class="frei" aria-hidden="true"></span>{/each}
    {#each tage as t (t.tag)}
      <span class="tag" role="gridcell" style:background={t.max === null ? FARBE_LEER : farbe('schmerz', t.max, 'kraeftig')}
            title={beschreibung(t)} aria-label={beschreibung(t)}><small>{t.tag}</small></span>
    {/each}
  </div>
</section>

<style>
  /* Volle Spaltenbreite (höchstens 320 px), Inhalt oben – so sind Monate nebeneinander gleich groß und bündig */
  .monat { display: grid; justify-items: center; align-content: start; gap: 6px; margin: 0 auto; width: 100%; max-width: 320px; }
  .titelzeile { display: flex; align-items: center; justify-content: center; gap: 8px; }
  h3 { margin: 0; font-size: 1rem; }
  .frage {
    width: 28px; height: 28px; min-width: 28px; border-radius: 50%; padding: 0; cursor: pointer; font: inherit; font-weight: 700; font-size: 0.9rem;
    color: var(--blau); background: transparent; border: 1.5px solid var(--blau);
    position: relative; /* größere Trefferfläche als der sichtbare Kreis */
  }
  .frage::after { content: ''; position: absolute; inset: -8px; }
  .erklaerung { margin: 0; font-size: 0.88rem; line-height: 1.45; color: var(--text); background: color-mix(in srgb, var(--blau) 12%, transparent);
    padding: 8px 12px; border-radius: 12px; text-align: center; }
  .raster { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; width: 100%; }
  .kopf { font-size: 0.72rem; text-align: center; color: var(--leise); }
  .tag { aspect-ratio: 1; border-radius: 6px; display: flex; align-items: flex-start; justify-content: flex-start; padding: 2px 4px; }
  /* Zahl des Tages klein, mit hellem Schein, damit sie auf jeder Farbe lesbar bleibt */
  .tag small { font-size: 0.62rem; line-height: 1; color: #1f2320; text-shadow: 0 0 2px rgba(255, 255, 255, 0.8); }
</style>
