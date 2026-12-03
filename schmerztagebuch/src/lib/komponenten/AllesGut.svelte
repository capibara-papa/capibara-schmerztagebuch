<!--
  AllesGut.svelte – „Heute ist alles gut“: einen beschwerdefreien Tag mit wenigen Tipps festhalten.
  • Vor dem Speichern wird nachgefragt: Alle bisher eingetragenen Beschwerden stehen in einer Liste
    und sind angehakt. Was heute doch weh tut, tippt man ab – das trägt man danach einzeln ein.
  • Gespeichert wird: Befinden geistig 1/10 und körperlich 1/10 (beides „sehr gut“) und je angehakter
    Beschwerde ein Schmerzeintrag mit 1/10 („Keine Schmerzen“).
  • Es wird nichts gelöscht und nichts überschrieben – das sind ganz normale neue Einträge,
    die genauso im Verlauf, im Report und in der CSV auftauchen.
-->
<script lang="ts">
  import { fade } from 'svelte/transition';
  import { beschwerden } from '../daten/beispiel';
  import { neu, jetztIso } from '../daten/speicher.svelte';
  import { entwurf } from '../entwurf.svelte';

  interface Props {
    weiter: () => void;      // zur Dokumentation, für die abgetippten Stellen
    tagErledigt?: boolean;   // Tag schon eingetragen? Dann keinen neuen Anstoß mehr anbieten
  }
  let { weiter, tagErledigt = false }: Props = $props();

  let offen = $state(false);
  let fertig = $state(false);
  let frei: string[] = $state([]);         // Kennungen der Beschwerden, die heute beschwerdefrei sind

  // Was nicht angehakt ist, tut heute doch weh
  const offenGeblieben = $derived(beschwerden.filter((b) => !frei.includes(b.id)));

  function oeffnen() {
    frei = beschwerden.map((b) => b.id);   // erst einmal alles als beschwerdefrei vorschlagen
    fertig = false;
    offen = true;
  }

  function umschalten(id: string) {
    frei = frei.includes(id) ? frei.filter((x) => x !== id) : [...frei, id];
  }

  /** Tag als beschwerdefrei eintragen */
  function eintragen() {
    const ereignis = jetztIso();
    neu('befinden', { art: entwurf.art, geistig: 1, koerperlich: 1, allesGut: true }, { ereignis });
    for (const b of beschwerden.filter((x) => frei.includes(x.id))) {
      neu('schmerz', { beschwerde: b.id, stelle: b.stelle, genauer: [], staerke: 1, allesGut: true }, { ereignis });
    }
    // Angefangene Eingabe oben zurücksetzen, damit nichts doppelt stehen bleibt
    entwurf.geistig = null;
    entwurf.koerperlich = null;
    fertig = true;
  }
</script>

{#if !offen}
  {#if !tagErledigt}
    <button class="guter-tag" onclick={oeffnen}>🌤 Heute ist alles gut</button>
  {/if}
{:else if !fertig}
  <div class="karte ag-nachfrage" in:fade={{ duration: 200 }}>
    <strong>Schön! Stimmt das so?</strong>
    <p>Ich halte für heute fest: <strong>geistig 1/10</strong> und <strong>körperlich 1/10</strong> – beides „sehr gut“.</p>

    {#if beschwerden.length}
      <p class="leise klein">Und deine Beschwerden – was davon ist heute beschwerdefrei? Tippe ab, was doch weh tut.</p>
      <ul class="liste">
        {#each beschwerden as b (b.id)}
          <li><button class:an={frei.includes(b.id)} aria-pressed={frei.includes(b.id)} onclick={() => umschalten(b.id)}>
            <span class="haken" aria-hidden="true">{frei.includes(b.id) ? '✓' : '○'}</span>
            <span><strong>{b.bezeichnung}</strong><br /><small class="leise">{frei.includes(b.id) ? 'heute beschwerdefrei (1/10)' : 'tut heute doch weh'}</small></span>
          </button></li>
        {/each}
      </ul>
      {#if offenGeblieben.length}
        <p class="rest">{offenGeblieben.length === 1 ? 'Eine Stelle trägst du' : `${offenGeblieben.length} Stellen trägst du`} gleich noch einzeln ein.</p>
      {/if}
    {:else}
      <p class="leise klein">Du hast noch keine Beschwerden eingetragen – dann halte ich nur fest, dass es dir heute gut geht.</p>
    {/if}

    <div class="reihe">
      <button class="haupt" onclick={eintragen}>Das war's ✓</button>
      <button class="zweit" onclick={() => (offen = false)}>Abbrechen</button>
    </div>
  </div>
{:else}
  <div class="karte ag-erledigt" in:fade={{ duration: 200 }}>
    <strong>✓ Eingetragen – schön, dass es dir heute gut geht.</strong>
    <p class="leise klein">Das steht jetzt im Verlauf und im Report. Du kannst jederzeit noch etwas nachtragen.</p>
    <div class="reihe">
      {#if offenGeblieben.length}
        <button class="haupt" onclick={weiter}>Jetzt die {offenGeblieben.length === 1 ? 'offene Stelle' : 'offenen Stellen'} eintragen →</button>
      {/if}
      <button class="zweit" onclick={() => (offen = false)}>Fertig</button>
    </div>
  </div>
{/if}

<style>
  .guter-tag {
    width: 100%; min-height: 52px; padding: 0 22px; border-radius: 14px; cursor: pointer; font: inherit; font-size: 1rem; font-weight: 500;
    color: var(--text); background: color-mix(in srgb, var(--akzent) 26%, white); border: none;
  }
  .guter-tag:hover { background: color-mix(in srgb, var(--akzent) 38%, white); }
  .guter-tag:active { transform: scale(0.98); }
  .ag-nachfrage, .ag-erledigt { display: grid; gap: 10px; border: 2px solid color-mix(in srgb, var(--akzent) 60%, transparent); }
  .ag-nachfrage p, .ag-erledigt p { margin: 0; }
  .klein { font-size: 0.88rem; }
  .liste { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
  .liste button {
    width: 100%; display: flex; align-items: center; justify-content: center; gap: 10px; text-align: left; min-height: 56px; padding: 6px 12px;
    border-radius: 12px; cursor: pointer; font: inherit; color: var(--text); background: transparent;
    border: 1.5px solid color-mix(in srgb, var(--leise) 40%, transparent);
  }
  .liste button.an { background: color-mix(in srgb, var(--akzent) 20%, white); border-color: var(--akzent); }
  .haken { font-size: 1.3rem; width: 1.4em; flex-shrink: 0; }
  .rest { color: var(--blau); }
  .reihe { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }
</style>
