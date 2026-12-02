<!--
  PinSperre.svelte – Entsperren der eigenständigen Handy-App mit großem Zahlenfeld (22.11.2026).
  Erscheint nur, wenn die PIN-Sperre selbst eingeschaltet wurde (Mein Bereich → Konto).
  Nach 5 falschen Versuchen wartet die App eine Weile (allein/lokalerServer.ts).
-->
<script lang="ts">
  import { anmelden, sitzung } from '../api.svelte';

  let pin = $state('');
  let fehler = $state('');
  let laeuft = $state(false);

  function tippen(z: string) { if (pin.length < 8) { pin += z; fehler = ''; } }
  function loeschen() { pin = pin.slice(0, -1); }

  async function pruefen() {
    if (pin.length < 4 || laeuft) return;
    laeuft = true;
    try { await anmelden('', pin); }
    catch (e) { fehler = (e as Error).message; pin = ''; }
    laeuft = false;
  }

  // Tastatur (z. B. Tablet mit Tastatur): Ziffern, Rücktaste, Enter
  function taste(e: KeyboardEvent) {
    if (/^\d$/.test(e.key)) tippen(e.key);
    else if (e.key === 'Backspace') loeschen();
    else if (e.key === 'Enter') pruefen();
  }
</script>

<svelte:window onkeydown={taste} />

<main class="sperre">
  <h1>🔒 Schmerztagebuch</h1>
  {#if sitzung.hinweis}<p class="leise">{sitzung.hinweis}</p>{/if}
  <p>Bitte PIN eingeben</p>
  <div class="punkte" aria-label="{pin.length} Ziffern eingegeben">
    {#each Array(Math.max(4, pin.length)) as _, i}<span class:voll={i < pin.length}></span>{/each}
  </div>
  {#if fehler}<p class="fehler" role="alert">{fehler}</p>{/if}
  <div class="feld">
    {#each ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as z}
      <button onclick={() => tippen(z)} aria-label={z}>{z}</button>
    {/each}
    <button class="leer" onclick={loeschen} aria-label="Letzte Ziffer löschen">⌫</button>
    <button onclick={() => tippen('0')} aria-label="0">0</button>
    <button class="ok" onclick={pruefen} disabled={pin.length < 4 || laeuft} aria-label="Entsperren">✓</button>
  </div>
</main>

<style>
  .sperre { min-height: 100dvh; display: grid; align-content: center; justify-items: center; gap: 14px; padding: 20px; box-sizing: border-box; }
  h1 { margin: 0; font-size: 1.5rem; }
  p { margin: 0; }
  .punkte { display: flex; gap: 14px; min-height: 18px; }
  .punkte span { width: 16px; height: 16px; border-radius: 50%; border: 2px solid var(--text); }
  .punkte span.voll { background: var(--text); }
  .feld { display: grid; grid-template-columns: repeat(3, 76px); gap: 14px; margin-top: 6px; }
  .feld button {
    height: 76px; border-radius: 50%; border: none; font-size: 1.7rem; font-weight: 500; color: var(--text); cursor: pointer;
    background: var(--karte); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
  }
  .feld button:active { transform: scale(0.95); }
  .feld .ok { background: var(--akzent); color: var(--auf-akzent); }
  .feld .ok:disabled { opacity: 0.4; }
  .feld .leer { background: transparent; box-shadow: none; }
  .fehler { color: #B3261E; font-weight: 500; }
  :global([data-dunkel='ja']) .fehler { color: #F2B8B5; }
</style>
