<!--
  Smiley.svelte – Smiley im Stil „Weich“ (festgelegt 14.11.2026).
  Runder gefüllter Kreis, Wangen bei guter Stimmung, Augenbrauen,
  zusammengekniffene Augen bei sehr schlechter Stimmung.
  Der Smiley ist reine Dekoration (aria-hidden): Zahl und Bezeichnung
  stehen immer zusätzlich als Text daneben.
-->
<script lang="ts">
  interface Props {
    stimmung: number; // -1 (sehr schlecht) bis +1 (sehr gut)
    farbe: string;    // Füllfarbe aus skalen.ts
    groesse?: number; // Pixel
  }
  let { stimmung, farbe, groesse = 96 }: Props = $props();

  // Strichfarbe für Augen, Mund, Brauen – dunkel, damit sie auf allen Farben lesbar sind
  const STRICH = '#3B3A36';

  // Mundkurve: Kontrollpunkt unter (lächeln) oder über (traurig) der Mundlinie
  const mundY = $derived(68 + stimmung * 18);
  // Augenbrauen werden schräger, je schlechter die Stimmung
  const brauenNeigung = $derived(stimmung < -0.15 ? Math.min(8, -stimmung * 9) : -2);
  // Ab sehr schlechter Stimmung: Augen zusammengekniffen
  const kneifen = $derived(stimmung < -0.75);
  // Wangen nur bei guter Stimmung
  const wangen = $derived(stimmung > 0.3);
</script>

<svg viewBox="0 0 100 100" width={groesse} height={groesse} aria-hidden="true" class="smiley">
  <circle cx="50" cy="50" r="46" fill={farbe} class="kopf" />
  {#if wangen}
    <circle cx="27" cy="60" r="6" fill="#fff" opacity="0.35" />
    <circle cx="73" cy="60" r="6" fill="#fff" opacity="0.35" />
  {/if}
  <!-- Augenbrauen -->
  <path d="M28 {32 - brauenNeigung / 2} L43 {32 + brauenNeigung / 2} M72 {32 - brauenNeigung / 2} L57 {32 + brauenNeigung / 2}"
        stroke={STRICH} stroke-width="3.5" stroke-linecap="round" fill="none" />
  <!-- Augen -->
  {#if kneifen}
    <path d="M30 45 L42 47 M70 45 L58 47" stroke={STRICH} stroke-width="5" stroke-linecap="round" />
  {:else}
    <circle cx="36" cy="45" r="5" fill={STRICH} />
    <circle cx="64" cy="45" r="5" fill={STRICH} />
  {/if}
  <!-- Mund -->
  <path d="M30 68 Q50 {mundY + 2} 70 68" stroke={STRICH} stroke-width="5" fill="none" stroke-linecap="round" />
</svg>

<style>
  /* Sanfter Farbwechsel beim Verschieben (bei reduzierter Bewegung abgeschaltet, siehe app.css) */
  .kopf { transition: fill 0.25s ease; }
  .smiley { display: block; flex-shrink: 0; }
</style>
