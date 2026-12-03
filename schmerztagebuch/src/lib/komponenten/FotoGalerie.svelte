<!--
  FotoGalerie.svelte – alle Fotos (neueste zuerst), Vergleich von zwei Fotos nebeneinander.
  • Angezeigt wird der Ausschnitt (falls vorhanden); „Original zeigen“ schaltet auf das unveränderte Original.
  • Zwei Fotos antippen → „Vergleichen“ zeigt sie nebeneinander mit Datum (z. B. vorher/nachher).
  • Ausblenden = als irrtümlich markieren (mit Grund) – gelöscht wird nichts.
-->
<script lang="ts">
  import { fade } from 'svelte/transition';
  import { alleEintraege, beschwerden, alsIrrtuemlichMarkieren, vorNeubeginn, aktuellerNeubeginn, type Roh } from '../daten/speicher.svelte';
  import { fotoUrl } from '../daten/fotos';
  import { datumText, uhrText } from '../daten/zeit';
  import FotoAufnahme from './FotoAufnahme.svelte';

  const markiert = $derived(new Set(alleEintraege.filter((e) => e.art === 'markierung' && e.inhalt?.irrtuemlich).map((e) => e.inhalt.ziel)));
  const neubeginnSeit = $derived(aktuellerNeubeginn()?.eingabe);
  const fotos = $derived(alleEintraege
    .filter((e) => e.art === 'foto' && !markiert.has(e.id) && !vorNeubeginn(e, neubeginnSeit))
    .sort((a, b) => (b.ereignis ?? b.eingabe).localeCompare(a.ereignis ?? a.eingabe)));

  // Filter nach Stelle
  const stellen = $derived([...new Set(fotos.map((f) => f.inhalt.stelle).filter(Boolean))] as string[]);
  let filter = $state('');
  const gezeigt = $derived(filter ? fotos.filter((f) => f.inhalt.stelle === filter) : fotos);

  let gewaehlt: string[] = $state([]);
  let vergleich = $state(false);
  let originale = $state(false);
  let neuOffen = $state(false);
  let neueStelle = $state('');

  function antippen(id: string) {
    gewaehlt = gewaehlt.includes(id) ? gewaehlt.filter((x) => x !== id) : [...gewaehlt.slice(-1), id]; // höchstens 2
  }
  const bildVon = (f: Roh) => fotoUrl(originale || !f.inhalt.ausschnitt ? f.inhalt.original : f.inhalt.ausschnitt);
  const zeit = (f: Roh) => `${datumText(f.ereignis ?? f.eingabe)}, ${uhrText(f.ereignis ?? f.eingabe)} Uhr`;
  const paar = $derived(gewaehlt.map((id) => fotos.find((f) => f.id === id)).filter(Boolean) as Roh[]);

  function ausblenden(f: Roh) {
    const grund = window.prompt('Foto ausblenden (es wird nicht gelöscht). Grund:');
    if (grund && grund.trim().length >= 3) {
      alsIrrtuemlichMarkieren(f.id, grund.trim());
      gewaehlt = gewaehlt.filter((x) => x !== f.id);
    }
  }
</script>

<!-- Esc schließt den Foto-Vergleich -->
<svelte:window onkeydown={(e) => { if (e.key === 'Escape' && vergleich) vergleich = false; }} />

<section class="galerie">
  <div class="kopf">
    <h2>Fotos</h2>
    <button class="zweit" onclick={() => (neuOffen = !neuOffen)}>{neuOffen ? 'Schließen' : '＋ Foto hinzufügen'}</button>
  </div>

  {#if neuOffen}
    <div class="karte neu" in:fade>
      <label class="feld">Zu welcher Stelle? (freiwillig)
        <select bind:value={neueStelle}>
          <option value="">– keine Angabe –</option>
          {#each beschwerden as b}<option value={b.stelle}>{b.stelle}</option>{/each}
        </select>
      </label>
      <FotoAufnahme stelle={neueStelle} beschwerde={beschwerden.find((b) => b.stelle === neueStelle)?.id ?? ''} gespeichert={() => (neuOffen = false)} />
    </div>
  {/if}

  {#if fotos.length}
    <div class="leiste">
      {#if stellen.length > 1}
        <select bind:value={filter} aria-label="Nach Stelle filtern">
          <option value="">Alle Stellen</option>
          {#each stellen as s}<option value={s}>{s}</option>{/each}
        </select>
      {/if}
      <label class="schalter"><input type="checkbox" bind:checked={originale} /> Originale zeigen</label>
      <button class="haupt" disabled={paar.length !== 2} onclick={() => (vergleich = true)}>Vergleichen ({paar.length}/2)</button>
    </div>
    <ul class="raster">
      {#each gezeigt as f (f.id)}
        <li>
          <button class="bild" class:gewaehlt={gewaehlt.includes(f.id)} aria-pressed={gewaehlt.includes(f.id)} onclick={() => antippen(f.id)}>
            <img src={bildVon(f)} alt="Foto {f.inhalt.stelle ?? ''} vom {zeit(f)}" loading="lazy" />
            {#if gewaehlt.includes(f.id)}<span class="marke">{gewaehlt.indexOf(f.id) + 1}</span>{/if}
          </button>
          <small>{datumText(f.ereignis ?? f.eingabe)}{f.inhalt.stelle ? ` · ${f.inhalt.stelle}` : ''}</small>
          {#if f.inhalt.beschreibung}<small class="leise">„{f.inhalt.beschreibung}“</small>{/if}
          <button class="leise-knopf" onclick={() => ausblenden(f)}>Ausblenden</button>
        </li>
      {/each}
    </ul>
    <p class="leise klein">Zum Vergleichen zwei Fotos antippen. Originale bleiben immer unverändert gespeichert.</p>
  {:else}
    <p class="leise">Noch keine Fotos. Fotos helfen, Veränderungen (z. B. Schwellungen oder Hautstellen) über die Zeit zu vergleichen.</p>
  {/if}
</section>

{#if vergleich && paar.length === 2}
  <div class="vergleich" role="dialog" aria-modal="true" aria-label="Fotos vergleichen" transition:fade={{ duration: 150 }}>
    <div class="innen">
      <div class="kopf"><h2>Vergleich</h2><button class="zweit" onclick={() => (vergleich = false)}>Schließen</button></div>
      <label class="schalter"><input type="checkbox" bind:checked={originale} /> Originale zeigen</label>
      <div class="nebeneinander">
        {#each [...paar].sort((a, b) => (a.ereignis ?? a.eingabe).localeCompare(b.ereignis ?? b.eingabe)) as f, i (f.id)}
          <figure>
            <img src={bildVon(f)} alt="Foto {i + 1}" />
            <figcaption><strong>{i === 0 ? 'Früher' : 'Später'}</strong> · {zeit(f)}{f.inhalt.stelle ? ` · ${f.inhalt.stelle}` : ''}
              {#if f.inhalt.beschreibung}<br />„{f.inhalt.beschreibung}“{/if}</figcaption>
          </figure>
        {/each}
      </div>
    </div>
  </div>
{/if}

<style>
  .galerie { display: grid; gap: 10px; }
  .kopf { display: flex; justify-content: center; flex-wrap: wrap; align-items: center; gap: 10px; flex-wrap: wrap; }
  .kopf h2 { margin: 0; }
  .neu { display: grid; gap: 10px; }
  .feld { display: grid; gap: 4px; color: var(--leise); font-size: 0.9rem; }
  select { min-height: 44px; border-radius: 12px; padding: 0 10px; font: inherit; color: var(--text); background: var(--karte);
    border: 1px solid color-mix(in srgb, var(--leise) 40%, transparent); }
  .leiste { display: flex; justify-content: center; gap: 10px; align-items: center; flex-wrap: wrap; }
  .schalter { display: flex; justify-content: center; align-items: center; gap: 8px; min-height: 44px; color: var(--leise); font-size: 0.9rem; }
  .schalter input { width: 22px; height: 22px; }
  .raster { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; }
  .raster li { display: grid; gap: 4px; }
  .bild { position: relative; padding: 0; border: 3px solid transparent; border-radius: 12px; overflow: hidden; cursor: pointer; background: var(--karte); aspect-ratio: 1; }
  .bild.gewaehlt { border-color: var(--akzent); }
  .bild img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .marke { position: absolute; top: 6px; left: 6px; width: 28px; height: 28px; border-radius: 50%; background: var(--akzent);
    color: var(--auf-akzent); font-weight: 700; display: grid; place-items: center; }
  small { font-size: 0.8rem; }
  .klein { font-size: 0.85rem; margin: 0; }
  .leise-knopf { justify-self: start; min-height: 36px; padding: 0 8px; border: none; background: none; color: var(--leise); cursor: pointer; font: inherit; font-size: 0.8rem; text-decoration: underline; }
  .vergleich { position: fixed; inset: 0; z-index: 40; background: var(--hintergrund); overflow: auto; padding-top: env(safe-area-inset-top); }
  .innen { max-width: 1100px; margin: 0 auto; padding: 16px; display: grid; gap: 10px; }
  .nebeneinander { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  figure { margin: 0; display: grid; gap: 6px; }
  figure img { width: 100%; height: auto; border-radius: 10px; }
  figcaption { font-size: 0.85rem; }
</style>
