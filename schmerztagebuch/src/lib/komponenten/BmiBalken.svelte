<!--
  BmiBalken.svelte – dünner Farbbalken rot – grün – rot mit Dreieck am eigenen BMI (22.11.2026).
  Ohne Erklärtext (Wunsch). Grün = Wohlfühlbereich passend zum Alter (daten/richtwerte.ts → bmiBalken).
  Genutzt unter „Dein BMI“ (Meine Person) und beim Gewicht auf der Seite „Werte“.
-->
<script lang="ts">
  import { bmiBalken } from '../daten/richtwerte';
  let { bmi }: { bmi: number } = $props();
  const balken = $derived(bmiBalken(bmi));
</script>

<div class="bmibalken" style:--verlauf={balken.verlauf} role="img" aria-label="BMI {String(bmi).replace('.', ',')} auf der Skala">
  <span class="dreieck" style:left="{balken.position}%"></span>
</div>

<style>
  .bmibalken { position: relative; width: min(100%, 280px); height: 12px; border-radius: 6px; background: var(--verlauf); margin: 18px auto 4px; }
  .dreieck { position: absolute; top: -15px; width: 0; height: 0; transform: translateX(-50%);
    border-left: 9px solid transparent; border-right: 9px solid transparent; border-top: 13px solid var(--text); transition: left 0.2s; }
</style>
