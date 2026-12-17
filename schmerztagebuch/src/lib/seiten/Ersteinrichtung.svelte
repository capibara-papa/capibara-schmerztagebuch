<!--
  Ersteinrichtung.svelte – erscheint einmalig beim ersten Start.
  Schritt 0: kleine Anamnese (alles freiwillig, überspringbar)
  Schritt 1: eines der 10 Farbdesigns
  Schritt 2: Reglerfarben sanft oder kräftig
  Schritt 3: wie man die Schmerzstärke am liebsten einstellt (Regler, Scrollrad, Knöpfe)
  Alles ist später in „Mein Bereich“ änderbar.
-->
<script lang="ts">
  import { fade } from 'svelte/transition';
  import { DESIGNS } from '../design/themes';
  import { einstellungen, speichern, farbenAnwenden, istDunkel, type Eingabeart } from '../einstellungen.svelte';
  import Regler from '../komponenten/Regler.svelte';
  import Anamnese from './Anamnese.svelte';
  import { umriss, haare, KOPF_FORM, OHREN, type Figurtyp } from '../design/koerper';

  // Auswahl der Körperfigur
  const FIGUREN: { id: Figurtyp; text: string }[] = [{ id: 'frau', text: 'Frau' }, { id: 'mann', text: 'Mann' }, { id: 'divers', text: 'Divers' }];

  let schritt = $state(0);
  // Probewerte, damit man die Auswahl direkt ausprobieren kann (werden nicht gespeichert)
  let probe1: number | null = $state(null);
  let probe2: number | null = $state(null);

  function design(id: string) { einstellungen.design = id; farbenAnwenden(); }

  function fertig() {
    einstellungen.eingerichtet = true;
    speichern();
  }

  const ARTEN: { id: Eingabeart; text: string }[] = [
    { id: 'reihe', text: 'Antipp-Reihe (schnell)' }, { id: 'regler', text: 'Schieberegler' }, { id: 'scrollrad', text: 'Scrollrad' }, { id: 'knoepfe', text: 'Knöpfe' },
  ];
</script>

<main class="einrichtung">
  <p class="leise">Einrichtung · Schritt {schritt + 1} von 5</p>

  {#key schritt}
    <section in:fade={{ duration: 220 }}>
      {#if schritt === 0}
        <Anamnese weiter={() => schritt++} />
      {:else if schritt === 1}
        <h1>Welche Farben gefallen dir?</h1>
        <p class="leise">Du kannst das jederzeit in „Mein Bereich“ ändern.</p>
        <div class="designs">
          {#each DESIGNS as d}
            {@const s = istDunkel() ? d.dunkel : d.hell}
            <button class="design" class:gewaehlt={einstellungen.design === d.id} aria-pressed={einstellungen.design === d.id}
                    style="background:{s.hintergrund};color:{s.text}" onclick={() => design(d.id)}>
              <span class="punkte" aria-hidden="true">
                <i style="background:{s.karte}"></i><i style="background:{s.akzent}"></i><i style="background:{s.blau}"></i>
              </span>
              <span>{d.id.length === 1 ? `${d.id} · ${d.name}` : d.name}</span><!-- Buchstaben-Designs mit Kennung, Apple nur mit Namen -->
            </button>
          {/each}
        </div>
      {:else if schritt === 2}
        <!-- Welche Figur zeigt die Körpergrafik? (jederzeit in „Mein Bereich“ änderbar) -->
        <h1>Welche Figur passt zu dir?</h1>
        <p class="leise">Die Figur wird überall in der App gezeigt. Du kannst sie jederzeit in „Mein Bereich“ ändern.</p>
        <div class="figuren">
          {#each FIGUREN as f}
            <button class="figurwahl" class:gewaehlt={einstellungen.figur === f.id} aria-pressed={einstellungen.figur === f.id}
                    onclick={() => (einstellungen.figur = f.id)}>
              <svg viewBox="0 0 200 440" aria-hidden="true">{#if haare(f.id)}<path d={haare(f.id)?.hinter} class="haar" />{/if}{#each OHREN as o}<ellipse cx={o.cx} cy={o.cy} rx={o.rx} ry={o.ry} />{/each}<path d={umriss(f.id)} /><path d={KOPF_FORM} /></svg>
              <span>{f.text}</span>
            </button>
          {/each}
        </div>
      {:else if schritt === 3}
        <!-- Zuerst die Eingabeart: sie gilt danach für ALLE Skalen (Schmerz und Befinden) -->
        <h1>Wie stellst du Werte am liebsten ein?</h1>
        <p class="hinweis">Gilt überall in der App – für die Schmerzstärke und für dein Befinden.</p>
        <div class="wahl">
          {#each ARTEN as a}
            <button class:gewaehlt={einstellungen.eingabeart === a.id} onclick={() => (einstellungen.eingabeart = a.id)}>{a.text}</button>
          {/each}
        </div>
        <div class="karte"><Regler art="schmerz" frage="Probier es aus" bind:wert={probe2} /></div>
      {:else}
        <h1>Wie kräftig sollen die Reglerfarben sein?</h1>
        <div class="wahl">
          <button class:gewaehlt={einstellungen.farbstaerke === 'sanft'} onclick={() => (einstellungen.farbstaerke = 'sanft')}>Sanft</button>
          <button class:gewaehlt={einstellungen.farbstaerke === 'kraeftig'} onclick={() => (einstellungen.farbstaerke = 'kraeftig')}>Kräftig</button>
        </div>
        <!-- Probe in der eben gewählten Eingabeart -->
        <div class="karte"><Regler art="befinden" frage="Probier es aus" bind:wert={probe1} /></div>
      {/if}
    </section>
  {/key}

  {#if schritt > 0}
  <div class="unten">
    {#if schritt > 0}<button class="zweit" onclick={() => schritt--}>← Zurück</button>{/if}
    {#if schritt < 4}
      <button class="haupt" onclick={() => schritt++}>Weiter →</button>
    {:else}
      <button class="haupt" onclick={fertig}>Los geht's →</button>
    {/if}
  </div>
  {/if}
</main>

<style>
  /* Auswahl der Körperfigur */
  .figuren { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; max-width: 360px; }
  .figurwahl { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px; cursor: pointer;
               border-radius: 16px; border: 2px solid transparent; background: var(--karte); color: var(--text); font-size: 1rem; }
  .figurwahl svg { width: 90px; height: auto; }
  .figurwahl path, .figurwahl ellipse { fill: color-mix(in srgb, var(--leise) 14%, var(--karte)); stroke: color-mix(in srgb, var(--leise) 75%, transparent); stroke-width: 2; }
  .figurwahl path.haar { fill: color-mix(in srgb, var(--leise) 40%, var(--karte)); }
  .figurwahl.gewaehlt { border-color: var(--akzent); font-weight: 500; }
  .einrichtung { max-width: 720px; margin: 0 auto; padding: 24px 18px 40px; display: flex; flex-direction: column; gap: 14px; }
  h1 { font-size: 1.6rem; font-weight: 500; margin: 6px 0; }
  .designs { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px; margin-top: 10px; }
  .design {
    display: flex; justify-content: center; align-items: center; gap: 12px; min-height: 64px; padding: 10px 14px; border-radius: 16px; cursor: pointer;
    border: 2px solid transparent; text-align: left; font-size: 0.95rem; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  }
  .design.gewaehlt { border-color: currentColor; font-weight: 500; }
  .punkte { display: flex; justify-content: center; gap: 4px; }
  .punkte i { width: 16px; height: 16px; border-radius: 50%; border: 1px solid rgba(0, 0, 0, 0.12); }
  .wahl { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }
  .wahl button {
    min-height: 48px; padding: 0 20px; border-radius: 14px; cursor: pointer; font-size: 1rem;
    border: 1.5px solid color-mix(in srgb, var(--leise) 45%, transparent); background: var(--karte); color: var(--text);
  }
  .wahl button.gewaehlt { background: var(--akzent); color: var(--auf-akzent); border-color: var(--akzent); font-weight: 500; }
  .unten { display: flex; gap: 10px; justify-content: center; margin-top: 10px; }
</style>
