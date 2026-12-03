<!--
  ZahlRad.svelte – Zahl per Stellrad einstellen (22.11.2026, Bereich „Werte“).
  Große Zahl oben, darunter das Stellrad zum Wischen, links/rechts − und + für einzelne Schritte.
  Nichts tippen: der Startwert ist der zuletzt gemessene Wert (oder ein üblicher Wert).
-->
<script lang="ts">
  import Stellrad from './Stellrad.svelte';

  interface Props { wert: number; min: number; max: number; schritt?: number; einheit: string; label: string; ohneTitel?: boolean }
  let { wert = $bindable(), min, max, schritt = 1, einheit, label, ohneTitel = false }: Props = $props();

  const werte = $derived(Array.from({ length: Math.floor((max - min) / schritt) + 1 }, (_, i) => {
    const w = Math.round((min + i * schritt) * 10) / 10;
    return { wert: w, text: String(w).replace('.', ',') };
  }));
  const setzen = (w: number) => (wert = Math.min(max, Math.max(min, Math.round(w * 10) / 10)));
</script>

<!-- Raster: [−] [Rad] [+]; darüber nur die Bezeichnung, mittig (Wunsch 22.11.2026: Wert steht schon im Rad) -->
<div class="zahlrad">
  {#if !ohneTitel}<p class="kopfzeile">{label}</p>{/if}
  <!-- für Bildschirmleser: aktueller Wert mit Einheit -->
  <span class="unsichtbar" aria-live="polite">{label}: {String(wert).replace('.', ',')} {einheit}</span>
  <button type="button" class="pm minus" aria-label="{label}: weniger" onclick={() => setzen(wert - schritt)}>−</button>
  <Stellrad {werte} bind:wert {label} schmal />
  <button type="button" class="pm plus" aria-label="{label}: mehr" onclick={() => setzen(wert + schritt)}>+</button>
</div>

<style>
  .zahlrad { display: grid; grid-template-columns: 48px minmax(0, 1fr) 48px; column-gap: 6px; row-gap: 2px; align-items: center;
    width: 100%; max-width: 440px; min-width: 0; }
  /* Kopfzeile über dem Rad: beginnt genau am linken Rand des Rads (Spalte 2) – Ausnahme von „alles mittig“ */
  .kopfzeile { grid-column: 1 / 4; grid-row: 1; margin: 0; font-weight: 600; }
  .unsichtbar { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .zahlrad :global(.rad) { grid-column: 2; grid-row: 2; width: 100%; min-width: 0; margin: 0; }
  .pm.minus { grid-column: 1; grid-row: 2; }
  .pm.plus { grid-column: 3; grid-row: 2; }
  .pm { width: 48px; height: 48px; border-radius: 50%; border: 2px solid var(--akzent); background: var(--karte); color: var(--text);
    font-size: 1.6rem; line-height: 1; cursor: pointer; }
  .pm:active { transform: scale(0.94); }
</style>
