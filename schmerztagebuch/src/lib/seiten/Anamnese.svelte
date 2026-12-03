<!--
  Anamnese.svelte – erster Schritt der Ersteinrichtung.
  Alle Angaben sind FREIWILLIG und können übersprungen werden.
  Vorerkrankungen und Diagnosen werden einzeln hinzugefügt.
  Die App wertet diese Angaben nicht aus (medizinische Neutralität).
-->
<script lang="ts">
  import BmiBalken from '../komponenten/BmiBalken.svelte';
  import { ALLEIN } from '../basis';
  import { anamnese, neueId, type Eintrag } from '../anamnese.svelte';
  import IcdSuche from '../komponenten/IcdSuche.svelte';

  interface Props {
    weiter: () => void;
    imBereich?: boolean; // true = Aufruf aus „Mein Bereich“ (ohne Überspringen)
  }
  let { weiter, imBereich = false }: Props = $props();

  // Eingabefelder für den nächsten Listeneintrag
  let neuVor = $state({ text: '', seit: '' });
  let neuDia = $state({ text: '', seit: '', von: '', icd: '' });

  function hinzu(liste: Eintrag[], neu: { text: string; seit: string; von?: string; icd?: string }) {
    if (!neu.text.trim()) return; // leere Einträge nicht übernehmen
    // ICD-Code wird nur übernommen, wie eingegeben (Großbuchstaben), nicht geprüft oder gedeutet
    liste.push({ id: neueId(), text: neu.text.trim(), seit: neu.seit.trim(), von: (neu.von ?? '').trim(),
                 icd: (neu.icd ?? '').trim().toUpperCase() });
    neu.text = ''; neu.seit = ''; if ('von' in neu) neu.von = ''; if ('icd' in neu) neu.icd = '';
  }

  // BMI nur auf Wunsch anzeigen („Möchtest du ihn wissen?“) – reine Zahl, keine Einstufung oder Bewertung
  let bmiZeigen = $state(false);
  const bmi = $derived(anamnese.groesseCm && anamnese.gewichtKg
    ? anamnese.gewichtKg / Math.pow(anamnese.groesseCm / 100, 2) : null);

  const GESCHLECHTER: [typeof anamnese.geschlecht, string][] = [
    ['weiblich', 'Weiblich'], ['maennlich', 'Männlich'], ['divers', 'Divers'], ['keine Angabe', 'Keine Angabe'],
  ];
</script>

<section class="anamnese">
  {#if !imBereich}
    <h1>Erzähl uns etwas über dich</h1>
    <p class="leise">Alle Angaben sind freiwillig. Du kannst jedes Feld leer lassen und alles später unter „Mein Bereich → Meine Person“ ergänzen.</p>
  {/if}

  <!-- Datenschutzhinweis -->
  <div class="karte hinweis">
    <strong>Datenschutz</strong>
    <p>{ALLEIN ? 'Deine Angaben bleiben nur auf diesem Handy.' : 'Deine Angaben bleiben auf deinem eigenen Heimserver im Heimnetz.'} Sie werden nicht an fremde Dienste,
       Werbung oder Auswertungen weitergegeben. Die App stellt keine Diagnosen und zieht keine Schlüsse aus deinen Angaben.
       Änderungen werden mit Datum festgehalten, damit nachvollziehbar bleibt, was wann eingetragen wurde.</p>
    <label class="haken"><input type="checkbox" bind:checked={anamnese.datenschutzGelesen} /> Gelesen</label>
  </div>

  <div class="karte felder">
    <div class="zwei">
      <label>Vorname<input bind:value={anamnese.vorname} autocomplete="given-name" /></label>
      <label>Nachname<input bind:value={anamnese.nachname} autocomplete="family-name" /></label>
    </div>
    <p class="leise klein">Angesprochen wirst du nur mit dem Vornamen. Der Nachname erscheint nur in Berichten, die du selbst erstellst.</p>
    <label>Geburtsdatum<input type="date" bind:value={anamnese.geburtsdatum} autocomplete="bday" /></label>
    <div class="feld">
      <span>Geschlecht</span>
      <div class="wahl" role="radiogroup" aria-label="Geschlecht">
        {#each GESCHLECHTER as [w, t]}
          <button class:gewaehlt={anamnese.geschlecht === w} role="radio" aria-checked={anamnese.geschlecht === w}
                  onclick={() => (anamnese.geschlecht = anamnese.geschlecht === w ? '' : w)}>{t}</button>
        {/each}
      </div>
    </div>
    <div class="zwei">
      <label>Größe (cm)<input type="number" inputmode="numeric" min="50" max="250" bind:value={anamnese.groesseCm} /></label>
      <label>Gewicht (kg)<input type="number" inputmode="decimal" min="20" max="400" step="0.1" bind:value={anamnese.gewichtKg} /></label>
    </div>
    <p class="leise klein">Das Gewicht kannst du auch täglich unter „Werte“ eintragen.</p>
    {#if bmi}
      {#if bmiZeigen}
        <p class="bmi" aria-live="polite">Dein BMI: <strong>{bmi.toFixed(1).replace('.', ',')}</strong>
          <button class="textknopf" onclick={() => (bmiZeigen = false)}>Ausblenden</button></p>
        <BmiBalken bmi={Math.round(bmi * 10) / 10} />
      {:else}
        <button class="textknopf" onclick={() => (bmiZeigen = true)}>Möchtest du deinen BMI wissen?</button>
      {/if}
    {/if}
  </div>

  <!-- Vorerkrankungen: einzeln hinzufügen -->
  <div class="karte liste">
    <strong>Vorerkrankungen</strong>
    {#each anamnese.vorerkrankungen as v (v.id)}
      <div class="zeile"><span>{v.text}{v.seit ? ` · seit ${v.seit}` : ''}</span>
        <button class="klein" aria-label="{v.text} entfernen" onclick={() => (anamnese.vorerkrankungen = anamnese.vorerkrankungen.filter((x) => x.id !== v.id))}>✕</button></div>
    {/each}
    <div class="neu raster4">
      <label class="ganz">Vorerkrankung<input bind:value={neuVor.text} placeholder="z. B. Bluthochdruck" /></label>
      <label class="ganz">Seit wann (freiwillig)<input bind:value={neuVor.seit} placeholder="z. B. 2019" /></label>
      <button class="zweit ganz" onclick={() => hinzu(anamnese.vorerkrankungen, neuVor)}>＋ Vorerkrankung hinzufügen</button>
    </div>
  </div>

  <!-- Diagnosen: einzeln hinzufügen -->
  <div class="karte liste">
    <strong>Diagnosen</strong>
    {#each anamnese.diagnosen as d (d.id)}
      <div class="zeile"><span>{d.text}{d.icd ? ` (${d.icd})` : ''}{d.seit ? ` · ${d.seit}` : ''}{d.von ? ` · ${d.von}` : ''}</span>
        <button class="klein" aria-label="{d.text} entfernen" onclick={() => (anamnese.diagnosen = anamnese.diagnosen.filter((x) => x.id !== d.id))}>✕</button></div>
    {/each}
    <div class="neu raster4">
      <label class="ganz">Diagnose, wie vom Arzt genannt<input bind:value={neuDia.text} /></label>
      <div class="ganz"><IcdSuche bind:code={neuDia.icd}
        gewaehlt={(_c, t) => { if (!neuDia.text.trim()) neuDia.text = t; }} /></div>
      <label>Datum (freiwillig)<input bind:value={neuDia.seit} placeholder="z. B. 03/2024" /></label>
      <label class="ganz">Von wem (freiwillig)<input bind:value={neuDia.von} placeholder="z. B. Orthopädie" /></label>
      <button class="zweit ganz" onclick={() => hinzu(anamnese.diagnosen, neuDia)}>＋ Diagnose hinzufügen</button>
    </div>
  </div>

  <div class="unten">
    {#if imBereich}
      <button class="haupt" onclick={weiter}>Fertig</button>
    {:else}
      <button class="zweit" onclick={weiter}>Überspringen</button>
      <button class="haupt" onclick={weiter}>Weiter →</button>
    {/if}
  </div>
</section>

<style>
  .anamnese { display: flex; flex-direction: column; gap: 14px; }
  h1 { font-size: 1.6rem; font-weight: 500; margin: 6px 0 0; }
  .hinweis p { margin: 6px 0 8px; font-size: 0.95rem; }
  .haken { display: flex; justify-content: center; align-items: center; gap: 8px; min-height: 44px; cursor: pointer; }
  .haken input { width: 22px; height: 22px; }
  .felder, .liste { display: grid; gap: 12px; }
  label, .feld { display: grid; gap: 4px; font-size: 0.95rem; color: var(--leise); }
  input:not([type='checkbox']) {
    min-height: 48px; border-radius: 12px; padding: 0 12px; font: inherit; color: var(--text);
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); width: 100%; box-sizing: border-box;
  }
  .zwei { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .klein { font-size: 0.85rem; margin: 0; }
  .bmi { margin: 0; display: flex; justify-content: center; align-items: center; gap: 10px; flex-wrap: wrap; }
  .textknopf { min-height: 44px; border: none; background: none; color: var(--blau); cursor: pointer; font-size: 0.95rem; padding: 0 4px; text-align: left; }
  .wahl { display: flex; justify-content: center; gap: 6px; flex-wrap: wrap; }
  .wahl button {
    min-height: 44px; padding: 0 14px; border-radius: 12px; cursor: pointer; font-size: 0.95rem; color: var(--text);
    border: 1.5px solid color-mix(in srgb, var(--leise) 40%, transparent); background: transparent;
  }
  .wahl button.gewaehlt { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); }
  .zeile { display: flex; justify-content: center; flex-wrap: wrap; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 10px; background: var(--hintergrund); }
  button.klein { min-width: 44px; min-height: 44px; border: none; background: none; color: var(--leise); cursor: pointer; font-size: 1rem; }
  /* Eingaben untereinander bzw. zu zweit nebeneinander – nichts wird abgeschnitten */
  .raster4 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .raster4 .ganz { grid-column: 1 / -1; }
  @media (max-width: 480px) { .raster4 { grid-template-columns: 1fr; } }
  .unten { display: flex; gap: 10px; justify-content: center; /* mittig wie alles (Wunsch 20.11.) */ }
</style>
