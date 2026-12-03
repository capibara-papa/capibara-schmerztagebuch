<!--
  SchmerzArt.svelte – Wie fühlt sich der Schmerz an? (mehrere Antworten möglich)
  • Feste Auswahl der üblichen Beschreibungen (stechend, brennend, ziehend …).
  • „＋ Eigene Art“: Nennt man eine neue Art, wird sie gespeichert und steht ab dann
    bei jeder Stelle mit in der Liste (Teil der Einstellungen → auf allen Geräten gleich).
  • Freiwillig – ohne Auswahl wird nichts angenommen.
-->
<script lang="ts" module>
  /** Übliche Schmerzbeschreibungen (wie in Schmerzfragebögen) */
  export const SCHMERZARTEN = [
    'Stechend', 'Brennend', 'Ziehend', 'Dumpf', 'Drückend', 'Pochend / pulsierend', 'Krampfartig', 'Einschießend',
    'Elektrisierend', 'Kribbelnd', 'Taub', 'Bohrend', 'Schneidend', 'Spannend', 'Ausstrahlend',
  ];
</script>

<script lang="ts">
  import { einstellungen, speichern } from '../einstellungen.svelte';

  interface Props { gewaehlt?: string[] }
  let { gewaehlt = $bindable([]) }: Props = $props();

  let eingabeOffen = $state(false);
  let neu = $state('');
  let hinweis = $state('');

  // Feste Arten + selbst genannte (ohne Doppelte)
  const alle = $derived([...SCHMERZARTEN, ...(einstellungen.eigeneSchmerzarten ?? []).filter((a) => !SCHMERZARTEN.includes(a))]);

  function umschalten(a: string) {
    gewaehlt = gewaehlt.includes(a) ? gewaehlt.filter((x) => x !== a) : [...gewaehlt, a];
  }

  /** Neue Art aufnehmen: merken (für alle künftigen Einträge) und gleich auswählen */
  function hinzufuegen(ev: SubmitEvent) {
    ev.preventDefault();
    const roh = neu.trim().replace(/\s+/g, ' ');
    if (roh.length < 2 || roh.length > 40) { hinweis = 'Bitte 2 bis 40 Zeichen.'; return; }
    const art = roh[0].toUpperCase() + roh.slice(1);
    const vorhanden = alle.find((a) => a.toLowerCase() === art.toLowerCase());
    if (!vorhanden) {
      einstellungen.eigeneSchmerzarten = [...(einstellungen.eigeneSchmerzarten ?? []), art];
      speichern();
    }
    const name = vorhanden ?? art;
    if (!gewaehlt.includes(name)) gewaehlt = [...gewaehlt, name];
    neu = ''; hinweis = ''; eingabeOffen = false;
  }
</script>

<div class="schmerzart">
  <strong>Wie fühlt sich der Schmerz an?</strong>
  <span class="leise zusatz">freiwillig, mehrere möglich</span>
  <div class="chips" role="group" aria-label="Schmerzart">
    {#each alle as a (a)}
      <button type="button" class:gewaehlt={gewaehlt.includes(a)} aria-pressed={gewaehlt.includes(a)} onclick={() => umschalten(a)}>{a}</button>
    {/each}
    {#if !eingabeOffen}
      <button type="button" class="eigene" onclick={() => (eingabeOffen = true)}>＋ Eigene Art</button>
    {/if}
  </div>
  {#if eingabeOffen}
    <form class="neu" onsubmit={hinzufuegen}>
      <input type="text" bind:value={neu} maxlength="40" placeholder="z. B. wie ein Muskelkater" aria-label="Eigene Schmerzart" />
      <button type="button" class="zweit" onclick={() => { eingabeOffen = false; neu = ''; hinweis = ''; }}>Abbrechen</button>
      <button type="submit" class="haupt">Hinzufügen</button>
    </form>
    {#if hinweis}<p class="hinweis" role="alert">{hinweis}</p>{/if}
  {/if}
</div>

<style>
  .schmerzart { display: grid; gap: 8px; margin-top: 12px; }
  .chips { display: flex; justify-content: center; flex-wrap: wrap; gap: 6px; }
  .chips button {
    min-height: 44px; padding: 0 14px; border-radius: 999px; cursor: pointer; font: inherit; font-size: 0.9rem; color: var(--text);
    border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); background: var(--karte);
  }
  .chips button.gewaehlt { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); font-weight: 500; }
  .chips button.eigene { color: var(--blau); border-style: dashed; }
  .neu { display: flex; justify-content: center; gap: 6px; flex-wrap: wrap; }
  .neu input { flex: 1 1 180px; min-height: 44px; border-radius: 12px; padding: 0 10px; font: inherit; color: var(--text);
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); }
  .hinweis { margin: 0; color: #B3261E; font-size: 0.9rem; }
</style>
