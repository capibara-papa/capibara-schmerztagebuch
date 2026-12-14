<!--
  NichtUebertragbar.svelte – Hinweis auf Einträge, die der Heimserver dauerhaft ablehnt (14.12.2026).
  • Zeile „N Einträge konnten nicht übertragen werden“ + Knopf „Ansehen“.
  • Fenster mit Liste (Art, Datum, Grund auf Deutsch); je Eintrag „Erneut versuchen“ und „Löschen“ (mit Rückfrage).
  • Daten und Logik: daten/nicht-uebertragbar.ts und daten/speicher.svelte.ts – hier nur die Oberfläche.
  • Bewegung nur über Deckkraft/Skalierung; bei „reduzierte Bewegung“ sofort (app.css).
-->
<script lang="ts">
  import { fade, scale } from 'svelte/transition';
  import { sitzung } from '../api.svelte';
  import { speicherStand, erneutVersuchen, geparktLoeschen } from '../daten/speicher.svelte';
  import { geparkte, grundText, artText, type Geparkt } from '../daten/nicht-uebertragbar';
  import { datumText, uhrText } from '../daten/zeit';

  let offen = $state(false);
  let rueckfrage: string | null = $state(null); // Kennung, deren Löschen gerade bestätigt werden soll
  let liste: Geparkt[] = $state([]);

  // Liste frisch lesen, sobald sich die Anzahl ändert (oder das Fenster aufgeht); leer → Fenster zu
  $effect(() => {
    void speicherStand.nichtUebertragbar;
    if (!offen) return;
    const neu = geparkte(sitzung.benutzer?.id); // lokal lesen: „liste“ selbst nicht beobachten (sonst Endlosschleife)
    liste = neu;
    if (!neu.length) offen = false;
  });

  const zeitVon = (g: Geparkt) => g.eintrag.ereignis ?? g.eintrag.eingabe;
  function schliessen() { offen = false; rueckfrage = null; }
  function taste(e: KeyboardEvent) { if (offen && e.key === 'Escape') schliessen(); }
  function nochmal(id: string) { rueckfrage = null; erneutVersuchen(id); }
  function loeschen(id: string) { rueckfrage = null; geparktLoeschen(id); }

  // Fenster direkt an <body> hängen, damit die Leiste unten es nicht verdeckt (wie HilfeKnopf.svelte)
  function nachOben(knoten: HTMLElement) {
    document.body.appendChild(knoten);
    return { destroy() { knoten.remove(); } };
  }
</script>

<svelte:window onkeydown={taste} />

{#if speicherStand.nichtUebertragbar}
  <p class="hinweis" role="status">
    {speicherStand.nichtUebertragbar} {speicherStand.nichtUebertragbar === 1 ? 'Eintrag konnte' : 'Einträge konnten'} nicht übertragen werden.
    <button class="klein-knopf" onclick={() => (offen = true)}>Ansehen</button>
  </p>
{/if}

{#if offen}
  <div class="schleier" use:nachOben transition:fade={{ duration: 150 }} role="presentation"
       onclick={(e) => { if (e.target === e.currentTarget) schliessen(); }}>
    <div class="dialog karte" role="dialog" aria-modal="true" aria-labelledby="nu-titel" transition:scale={{ start: 0.96, duration: 180 }}>
      <h2 id="nu-titel">Nicht übertragen</h2>
      <details class="hilfe">
        <summary>Was heißt das?</summary>
        <p>Der Heimserver hat diese Einträge abgelehnt – ein neuer Versuch ändert daran meist nichts. Damit sie nicht
          ständig neu geschickt werden, liegen sie hier. Nichts ist verloren: „Erneut versuchen“ schickt den Eintrag noch
          einmal, „Löschen“ verwirft ihn endgültig.</p>
      </details>
      <ul>
        {#each liste as g (g.eintrag.id)}
          <li class="zeile-eintrag" transition:fade={{ duration: 150 }}>
            <strong>{artText(g.eintrag.art)}</strong>
            <span class="leise">{datumText(zeitVon(g))}, {uhrText(zeitVon(g))} Uhr</span>
            <span class="grund">{grundText(g.grund)}</span>
            {#if rueckfrage === g.eintrag.id}
              <p class="frage">Wirklich löschen? Der Eintrag ist danach endgültig weg.</p>
              <div class="knoepfe">
                <button class="zweit" onclick={() => (rueckfrage = null)}>Abbrechen</button>
                <button class="haupt warnung" onclick={() => loeschen(g.eintrag.id)}>Ja, löschen</button>
              </div>
            {:else}
              <div class="knoepfe">
                <button class="klein-knopf" onclick={() => nochmal(g.eintrag.id)}>Erneut versuchen</button>
                <button class="klein-knopf" onclick={() => (rueckfrage = g.eintrag.id)}>Löschen</button>
              </div>
            {/if}
          </li>
        {/each}
      </ul>
      <div class="knoepfe"><button class="zweit" onclick={schliessen}>Schließen</button></div>
    </div>
  </div>
{/if}

<style>
  /* Alles von der Mitte aus */
  .hinweis { margin: 8px 18px 0; font-size: 0.9rem; text-align: center; display: flex; flex-wrap: wrap; gap: 8px;
    align-items: center; justify-content: center; color: var(--leise); }
  .klein-knopf { min-height: 44px; padding: 0 14px; border-radius: 12px; border: 1px solid var(--blau); color: var(--blau);
    background: none; cursor: pointer; font: inherit; font-size: 0.9rem; }
  .schleier { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.4); display: flex; align-items: center;
    justify-content: center; padding: 16px; z-index: 60; }
  .dialog { max-width: 520px; width: 100%; max-height: 90vh; overflow: auto; display: grid; gap: 10px; text-align: center; }
  .dialog h2 { margin: 0; }
  .hilfe summary { cursor: pointer; color: var(--leise); min-height: 44px; display: grid; align-content: center; }
  .hilfe p { margin: 0; font-size: 0.9rem; }
  ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; }
  .zeile-eintrag { display: grid; gap: 4px; justify-items: center; padding: 10px; border-radius: 12px;
    background: color-mix(in srgb, var(--leise) 10%, transparent); }
  .grund { font-size: 0.9rem; }
  .frage { margin: 4px 0 0; font-weight: 500; }
  .knoepfe { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }
  .warnung { background: #B3261E; }
</style>
