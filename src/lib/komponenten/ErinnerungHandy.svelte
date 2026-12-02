<!--
  ErinnerungHandy.svelte – tägliche Erinnerung in der eigenständigen Handy-App (22.11.2026).
  Statt ntfy über den Heimserver meldet sich das Handy selbst (allein/erinnerung.ts).
  Die Nachricht enthält keine Gesundheitsdaten.
-->
<script lang="ts">
  import { einstellungen, speichern } from '../einstellungen.svelte';
  import { erinnerungPlanen, erinnerungProbe } from '../allein/erinnerung';

  let meldung = $state('');

  async function anwenden() {
    speichern();
    meldung = (await erinnerungPlanen(einstellungen.erinnerung.aktiv, einstellungen.erinnerung.uhrzeit))
      ?? (einstellungen.erinnerung.aktiv ? `✓ Jeden Tag um ${einstellungen.erinnerung.uhrzeit} Uhr.` : '');
  }
  async function probe() {
    meldung = (await erinnerungProbe()) ?? '✓ In 5 Sekunden kommt eine Probe-Benachrichtigung.';
  }
</script>

<div class="karte block">
  <span class="titel">Tägliche Erinnerung</span>
  <div class="optionen">
    <button class:gewaehlt={einstellungen.erinnerung.aktiv} onclick={() => { einstellungen.erinnerung.aktiv = true; anwenden(); }}>An</button>
    <button class:gewaehlt={!einstellungen.erinnerung.aktiv} onclick={() => { einstellungen.erinnerung.aktiv = false; anwenden(); }}>Aus</button>
  </div>
  <p class="leise klein">Das Handy meldet sich jeden Tag zur gewählten Uhrzeit. Die Nachricht enthält keine Gesundheitsdaten.</p>
  {#if einstellungen.erinnerung.aktiv}
    <label>Uhrzeit <input type="time" bind:value={einstellungen.erinnerung.uhrzeit} onchange={anwenden} /></label>
    <button class="zweit" onclick={probe}>Probe</button>
  {/if}
  {#if meldung}<p role="status">{meldung}</p>{/if}
</div>

<style>
  .block { display: grid; gap: 10px; justify-items: center; }
  .titel { font-weight: 500; }
  p { margin: 0; }
  .klein { font-size: 0.9rem; }
  .optionen { display: flex; gap: 6px; justify-content: center; }
  .optionen button {
    min-height: 44px; padding: 0 18px; border-radius: 12px; cursor: pointer; font-size: 0.95rem; color: var(--text);
    border: 1.5px solid color-mix(in srgb, var(--leise) 40%, transparent); background: transparent;
  }
  .optionen button.gewaehlt { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); font-weight: 500; }
  label { display: grid; gap: 4px; justify-items: center; color: var(--leise); }
  input { min-height: 46px; border-radius: 12px; padding: 0 12px; font: inherit; font-size: 1.2rem; color: var(--text);
    background: var(--hintergrund); border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); }
</style>
