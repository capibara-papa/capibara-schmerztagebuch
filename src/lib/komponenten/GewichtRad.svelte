<!--
  GewichtRad.svelte – Gewicht per Scrollrad wählen (kg und Nachkommastelle).
  • Das Rad beginnt beim zuletzt eingetragenen Gewicht (tägliche Eingabe oder Anamnese).
  • Übernommen wird erst, wenn der Benutzer das Rad bewegt oder „Gleich wie zuletzt“ tippt –
    ohne Berührung bleibt der Wert leer (keine Vorauswahl, nichts wird angenommen).
-->
<script lang="ts">
  // untrack: Startwert bewusst nur einmal übernehmen (spätere Änderungen von außen ignorieren)
  import { untrack } from 'svelte';
  interface Props {
    wert: number | null;       // gebunden: gewähltes Gewicht in kg oder null
    zuletzt: number | null;    // letzter bekannter Wert als Startpunkt
  }
  let { wert = $bindable(null), zuletzt }: Props = $props();

  const KG = Array.from({ length: 221 }, (_, i) => 30 + i); // 30 … 250 kg
  const KOMMA = Array.from({ length: 10 }, (_, i) => i);    // ,0 … ,9
  const HOEHE = 44;                                           // Höhe eines Eintrags in px

  // Startwert: letzter Eintrag oder 75,0 als neutrale Mitte
  const start = untrack(() => zuletzt) ?? 75;
  let kg = $state(Math.floor(start));
  let komma = $state(Math.round((start - Math.floor(start)) * 10) % 10);
  let beruehrt = false;

  let radKg: HTMLDivElement | undefined = $state();
  let radKomma: HTMLDivElement | undefined = $state();

  // Beim Anzeigen auf den Startwert drehen (ohne Auswahl)
  $effect(() => {
    if (radKg) radKg.scrollTop = (kg - 30) * HOEHE;
    if (radKomma) radKomma.scrollTop = komma * HOEHE;
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  function gedreht() {
    if (!beruehrt) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (radKg) kg = 30 + Math.round(radKg.scrollTop / HOEHE);
      if (radKomma) komma = Math.round(radKomma.scrollTop / HOEHE);
      wert = Math.round((kg + komma / 10) * 10) / 10;
    }, 90);
  }
  const anfassen = () => (beruehrt = true);
  const anzeigen = (v: number) => v.toFixed(1).replace('.', ',');
</script>

<div class="gewicht">
  <div class="kopf">
    <span>Gewicht heute (freiwillig)</span>
    {#if zuletzt !== null}<span class="leise">zuletzt {anzeigen(zuletzt)} kg</span>{/if}
  </div>
  <div class="raeder" aria-label="Gewicht in Kilogramm">
    <div class="rad" bind:this={radKg} onscroll={gedreht} onpointerdown={anfassen} ontouchstart={anfassen}
         onwheel={anfassen} onkeydown={anfassen} tabindex="0" role="listbox" aria-label="Kilogramm">
      <div class="luft"></div>
      {#each KG as k}<div class="eintrag" class:mitte={k === kg} role="option" aria-selected={k === kg}>{k}</div>{/each}
      <div class="luft"></div>
    </div>
    <span class="komma">,</span>
    <div class="rad schmal" bind:this={radKomma} onscroll={gedreht} onpointerdown={anfassen} ontouchstart={anfassen}
         onwheel={anfassen} onkeydown={anfassen} tabindex="0" role="listbox" aria-label="Nachkommastelle">
      <div class="luft"></div>
      {#each KOMMA as k}<div class="eintrag" class:mitte={k === komma} role="option" aria-selected={k === komma}>{k}</div>{/each}
      <div class="luft"></div>
    </div>
    <span class="einheit">kg</span>
    <div class="rahmen" aria-hidden="true"></div>
  </div>
  <p class="stand" aria-live="polite">
    {#if wert !== null}✓ {anzeigen(wert)} kg übernommen
      <button class="textknopf" onclick={() => (wert = null)}>Leeren</button>
    {:else}Nicht eingetragen – zum Eintragen am Rad drehen
      {#if zuletzt !== null}<button class="textknopf" onclick={() => (wert = zuletzt)}>Gleich wie zuletzt</button>{/if}
    {/if}
  </p>
</div>

<style>
  .gewicht { display: grid; gap: 8px; }
  .kopf { display: flex; justify-content: center; flex-wrap: wrap; gap: 10px; flex-wrap: wrap; color: var(--leise); }
  .raeder { position: relative; display: flex; align-items: center; justify-content: center; gap: 6px; }
  .rad {
    height: 132px; width: 84px; overflow-y: auto; scroll-snap-type: y mandatory; scrollbar-width: none;
    border-radius: 14px; background: color-mix(in srgb, var(--leise) 10%, transparent);
  }
  .rad.schmal { width: 56px; }
  .rad::-webkit-scrollbar { display: none; }
  .luft { height: 44px; }
  .eintrag { height: 44px; display: flex; align-items: center; justify-content: center; scroll-snap-align: center;
    font-size: 1.3rem; color: var(--leise); }
  .eintrag.mitte { color: var(--text); font-weight: 500; font-size: 1.6rem; }
  .komma, .einheit { font-size: 1.4rem; }
  .rahmen { position: absolute; left: 50%; top: 44px; height: 44px; width: 200px; transform: translateX(-50%);
    border-top: 1.5px solid var(--akzent); border-bottom: 1.5px solid var(--akzent); pointer-events: none; }
  .rad:focus-visible { outline: 3px solid var(--blau); }
  .stand { margin: 0; text-align: center; color: var(--leise); font-size: 0.9rem; }
  .textknopf { min-height: 44px; border: none; background: none; color: var(--blau); cursor: pointer; font-size: 0.9rem; }
</style>
