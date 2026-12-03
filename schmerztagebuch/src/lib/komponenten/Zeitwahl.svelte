<!--
  Zeitwahl.svelte – „Wann war das?“ für Nachträge mit genauer oder ungefährer Zeit.
  Auswahl: Jetzt · Zeitpunkt · Zeitraum · Tageszeit · Ganzer Tag.
  • „Jetzt“ liefert null – die Zeit wird erst beim Speichern genommen.
  • Einträge in der Zukunft sind nicht möglich; beim Zeitraum muss das Ende nach dem Anfang liegen.
  • Probleme stehen in „fehler“ (dann ist wert = null und die Seite speichert nicht).
-->
<script lang="ts">
  import type { Zeitangabe } from '../daten/speicher.svelte';
  import { TAGESZEITEN, lokalDatum, lokalUhr, lokalNachIso, type ZeitWert, type Tageszeit } from '../daten/zeit';

  interface Props { wert?: ZeitWert | null; fehler?: string }
  let { wert = $bindable(null), fehler = $bindable('') }: Props = $props();

  type Art = 'jetzt' | Zeitangabe['art'];
  const ARTEN: [Art, string][] = [
    ['jetzt', 'Jetzt'], ['zeitpunkt', 'Zeitpunkt'], ['zeitraum', 'Zeitraum'], ['tageszeit', 'Tageszeit'], ['ganzertag', 'Ganzer Tag'],
  ];
  let art: Art = $state('jetzt');
  const heute = lokalDatum();
  let datum = $state(heute);
  let uhr = $state(lokalUhr());
  let bisDatum = $state(heute);
  let bisUhr = $state(lokalUhr());
  let tageszeit: Tageszeit = $state('morgens');

  // Bei jeder Änderung Ergebnis und Prüfung neu berechnen
  $effect(() => {
    const ungueltig = (t: string) => { fehler = t; wert = null; };
    if (art === 'jetzt') { fehler = ''; wert = null; return; }
    if (!datum) return ungueltig('Bitte ein Datum wählen.');
    if ((art === 'zeitpunkt' || art === 'zeitraum') && !uhr) return ungueltig('Bitte eine Uhrzeit wählen.');
    const ereignis = lokalNachIso(datum, art === 'tageszeit' ? TAGESZEITEN[tageszeit] : art === 'ganzertag' ? '12:00' : uhr);
    const zeit: Zeitangabe = { art };
    // Zukunft ausschließen (bei Tageszeit und ganzem Tag zählt nur das Datum)
    const zukunft = art === 'tageszeit' || art === 'ganzertag' ? datum > lokalDatum() : Date.parse(ereignis) > Date.now() + 60_000;
    if (zukunft) return ungueltig('Einträge in der Zukunft sind nicht möglich.');
    if (art === 'zeitraum') {
      if (!bisDatum || !bisUhr) return ungueltig('Bitte das Ende des Zeitraums angeben.');
      const bis = lokalNachIso(bisDatum, bisUhr);
      if (bis <= ereignis) return ungueltig('Das Ende muss nach dem Anfang liegen.');
      if (Date.parse(bis) > Date.now() + 60_000) return ungueltig('Das Ende darf nicht in der Zukunft liegen.');
      zeit.bis = bis;
    }
    if (art === 'tageszeit') zeit.tageszeit = tageszeit;
    fehler = '';
    wert = { ereignis, zeit };
  });
</script>

<div class="zeitwahl">
  <div class="arten" role="radiogroup" aria-label="Wann war das?">
    {#each ARTEN as [a, text]}
      <button type="button" role="radio" aria-checked={art === a} class:gewaehlt={art === a} onclick={() => (art = a)}>{text}</button>
    {/each}
  </div>

  {#if art !== 'jetzt'}
    <div class="felder">
      <label>{art === 'zeitraum' ? 'Von (Datum)' : 'Datum'}<input type="date" bind:value={datum} max={heute} /></label>
      {#if art === 'zeitpunkt' || art === 'zeitraum'}
        <label>Uhrzeit<input type="time" bind:value={uhr} /></label>
      {/if}
      {#if art === 'zeitraum'}
        <label>Bis (Datum)<input type="date" bind:value={bisDatum} max={heute} /></label>
        <label>Uhrzeit<input type="time" bind:value={bisUhr} /></label>
      {/if}
    </div>
    {#if art === 'tageszeit'}
      <div class="arten" role="radiogroup" aria-label="Tageszeit">
        {#each Object.keys(TAGESZEITEN) as t}
          <button type="button" role="radio" aria-checked={tageszeit === t} class:gewaehlt={tageszeit === t}
                  onclick={() => (tageszeit = t as Tageszeit)}>{t[0].toUpperCase() + t.slice(1)}</button>
        {/each}
      </div>
    {/if}
  {/if}
  {#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}
</div>

<style>
  .zeitwahl { display: grid; gap: 10px; margin-top: 8px; }
  .arten { display: flex; justify-content: center; flex-wrap: wrap; gap: 6px; }
  .arten button {
    min-height: 44px; padding: 0 14px; border-radius: 999px; cursor: pointer; font: inherit; font-size: 0.9rem; color: var(--text);
    border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); background: var(--karte);
  }
  .arten button.gewaehlt { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); font-weight: 500; }
  .felder { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; }
  label { display: grid; gap: 4px; font-size: 0.85rem; color: var(--leise); }
  input {
    min-height: 44px; border-radius: 12px; padding: 0 10px; font: inherit; color: var(--text);
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent);
  }
  .fehler { margin: 0; color: #B3261E; font-weight: 500; }
  :global([data-dunkel='ja']) .fehler { color: #F2B8B5; }
</style>
