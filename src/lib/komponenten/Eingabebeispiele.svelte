<!--
  Eingabebeispiele.svelte – zeigt alle drei Eingabearten zum Ausprobieren (Mein Bereich und Ersteinrichtung).
  Die Werte hier sind nur zum Testen und werden NICHT gespeichert.
  Antippen von „Diese nehmen“ übernimmt die Eingabeart für alle Skalen.
-->
<script lang="ts">
  import Regler from './Regler.svelte';
  import type { Eingabeart } from '../einstellungen.svelte';

  interface Props { gewaehlt: Eingabeart; waehlen: (a: Eingabeart) => void }
  let { gewaehlt, waehlen }: Props = $props();

  const ARTEN: [Eingabeart, string][] = [['reihe', 'Antipp-Reihe'], ['regler', 'Schieberegler'], ['scrollrad', 'Scrollrad'], ['knoepfe', 'Knöpfe']];
  // Nur zum Ausprobieren (je Art ein eigener Wert)
  let werte: Record<Eingabeart, number | null> = $state({ reihe: null, regler: null, scrollrad: null, knoepfe: null });
</script>

<div class="beispiele">
  {#each ARTEN as [art, name]}
    <div class="beispiel" class:aktiv={gewaehlt === art}>
      <div class="kopf">
        <strong>{name}</strong>
        {#if gewaehlt === art}<span class="marke">✓ gewählt</span>
        {:else}<button class="nehmen" onclick={() => waehlen(art)}>Diese nehmen</button>{/if}
      </div>
      <Regler art="schmerz" frage="Beispiel" eingabeart={art} bind:wert={werte[art]} smileyGroesse={44} />
    </div>
  {/each}
  <p class="leise hinweis">Zum Ausprobieren – diese Werte werden nicht gespeichert.</p>
</div>

<style>
  .beispiele { display: grid; gap: 10px; margin-top: 10px; grid-template-columns: minmax(0, 1fr); }
  /* vier Eingabearten → auf großen Bildschirmen 2 × 2 */
  @media (min-width: 1100px) { .beispiele { grid-template-columns: repeat(2, minmax(0, 1fr)); } .hinweis { grid-column: 1 / -1; } }
  .beispiel { min-width: 0; border-radius: 14px; padding: 10px 12px; border: 1.5px solid color-mix(in srgb, var(--leise) 30%, transparent); }
  .beispiel.aktiv { border-color: var(--akzent); }
  .kopf { display: flex; justify-content: center; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 4px; }
  .marke { color: var(--akzent); font-weight: 500; font-size: 0.9rem; }
  .nehmen { min-height: 40px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--blau); color: var(--blau); background: none; cursor: pointer; font: inherit; font-size: 0.85rem; }
  .hinweis { margin: 0; font-size: 0.85rem; }
</style>
