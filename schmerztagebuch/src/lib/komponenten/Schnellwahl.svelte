<!--
  Schnellwahl.svelte – kompakte Reihe 1 … 10 zum Antippen (ein Tipp = gewählt).
  Für die schnelle Eingabe unterwegs (Bus, Warteschlange): kein Schieben, kein Weiter-Knopf.
  Regeln wie beim großen Regler:
    • Keine Vorauswahl (null = nichts gewählt).
    • Links gut (grün), rechts schlecht (rot).
    • Farbe ist nie die einzige Information: Zahl auf dem Knopf, Klartext darunter.
-->
<script lang="ts">
  import { farbe, bezeichnung, type SkalenArt } from '../design/skalen';
  import { einstellungen } from '../einstellungen.svelte';

  interface Props {
    art: SkalenArt;
    titel?: string;                       // z. B. „Seele“ – steht über der Reihe
    wert: number | null;                  // bind:wert
    gewaehlt?: (w: number) => void;       // wird nach jedem Tipp aufgerufen
  }
  let { art, titel = '', wert = $bindable(null), gewaehlt }: Props = $props();
  const id = 'sw-' + Math.random().toString(36).slice(2, 8);

  function tippen(w: number) {
    wert = w;
    gewaehlt?.(w);
  }
</script>

<div class="schnellwahl" role="radiogroup" aria-labelledby={titel ? id : undefined} aria-label={titel ? undefined : 'Wert 1 bis 10'}>
  {#if titel}<span class="titel" id={id}>{titel}</span>{/if}
  <div class="reihe">
    {#each Array.from({ length: 10 }, (_, i) => i + 1) as w}
      <button role="radio" aria-checked={wert === w} aria-label="{w} – {bezeichnung(art, w)}"
              class:an={wert === w} class:aus={wert !== null && wert !== w}
              style="--f:{farbe(art, w, einstellungen.farbstaerke)}"
              onclick={() => tippen(w)}>{w}</button>
    {/each}
  </div>
  <span class="text" aria-live="polite">{wert === null ? '1 = sehr gut · 10 = sehr schlecht' : `${wert} · ${bezeichnung(art, wert)}`}</span>
</div>

<style>
  .schnellwahl { display: grid; gap: 4px; justify-items: center; width: 100%; }
  .titel { font-weight: 600; font-size: 0.95rem; }
  .reihe { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: 4px; width: 100%; max-width: 460px; }
  button {
    min-height: 44px; padding: 0; border-radius: 10px; cursor: pointer;
    font: inherit; font-weight: 600; font-size: 0.95rem; color: #1d2418;
    background: color-mix(in srgb, var(--f) 55%, var(--karte)); border: 2px solid transparent;
    transition: transform 0.08s ease, opacity 0.15s ease;
  }
  button.an { background: var(--f); border-color: var(--text); transform: scale(1.08); }
  button.aus { opacity: 0.45; }
  button:active { transform: scale(0.94); }
  .text { font-size: 0.82rem; color: var(--leise); min-height: 1.2em; text-align: center; }
  @media (prefers-reduced-motion: reduce) { button { transition: none; } button.an { transform: none; } }
</style>
